import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const allowedOrigins = (Deno.env.get('APP_ALLOWED_ORIGINS') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const appUrl = Deno.env.get('APP_REDIRECT_URL')!
let redirectBase: URL | null = null
try { redirectBase = new URL(appUrl) } catch { /* Validated below before accepting requests. */ }

function response(request: Request, body: unknown, status = 200) {
  const origin = request.headers.get('origin') ?? ''
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': allowedOrigins.includes(origin) ? origin : 'null',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin',
    },
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return response(request, {})
  if (request.method !== 'POST') return response(request, { error: 'method_not_allowed' }, 405)
  const origin = request.headers.get('origin') ?? ''
  if (!allowedOrigins.includes(origin)) return response(request, { error: 'origin_not_allowed' }, 403)
  if (!redirectBase || !allowedOrigins.includes(redirectBase.origin)) return response(request, { error: 'invite_redirect_not_configured' }, 503)
  const authorization = request.headers.get('authorization')
  if (!authorization) return response(request, { error: 'authentication_required' }, 401)

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } })
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: { user }, error: userError } = await userClient.auth.getUser()
  if (userError || !user?.email_confirmed_at) return response(request, { error: 'confirmed_session_required' }, 401)

  try {
    const body = await request.json()
    const clinicId = typeof body.clinic_id === 'string' ? body.clinic_id : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : ''
    if (!clinicId || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || displayName.length < 1 || displayName.length > 120) {
      return response(request, { error: 'invalid_invitation_fields' }, 400)
    }

    const { data: membership } = await admin.from('clinic_members').select('role').eq('clinic_id', clinicId).eq('user_id', user.id).eq('status', 'active').maybeSingle()
    if (!membership || !['owner', 'nutritionist'].includes(membership.role)) return response(request, { error: 'clinic_access_denied' }, 403)

    // Supabase Auth's admin invite reports existing accounts. Do not expose account
    // existence in a response; the invite endpoint itself remains clinic-scoped.
    const { data: oldInvites } = await admin.from('patient_invitations').select('id').eq('clinic_id', clinicId).eq('email', email).eq('status', 'pending').gt('expires_at', new Date().toISOString()).limit(1)
    if (oldInvites?.length) return response(request, { error: 'active_invitation_exists' }, 409)
    const { data: patient, error: patientError } = await admin.from('clinic_patients').insert({ clinic_id: clinicId, display_name: displayName, status: 'invited' }).select('id').single()
    if (patientError) return response(request, { error: 'patient_record_creation_failed' }, 500)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const { data: invitation, error: invitationError } = await admin.from('patient_invitations').insert({ clinic_id: clinicId, clinic_patient_id: patient.id, email, invited_by: user.id, expires_at: expiresAt }).select('id').single()
    if (invitationError) {
      await admin.from('clinic_patients').delete().eq('id', patient.id)
      return response(request, { error: 'invitation_creation_failed' }, 500)
    }

    const redirect = new URL(redirectBase)
    redirect.searchParams.set('invite_id', invitation.id)
    const { error: emailError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirect.toString(),
      data: { display_name: displayName },
    })
    if (emailError) {
      await admin.from('patient_invitations').delete().eq('id', invitation.id)
      await admin.from('clinic_patients').delete().eq('id', patient.id)
      return response(request, { error: 'email_delivery_failed' }, 502)
    }
    return response(request, { ok: true, expires_at: expiresAt })
  } catch {
    return response(request, { error: 'invalid_request' }, 400)
  }
})
