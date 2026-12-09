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

// Convida a pessoa de uma ficha que já existe. Esta função nunca cria fichas:
// nome e e-mail vêm do cadastro, não do navegador.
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
    const patientId = typeof body.clinic_patient_id === 'string' ? body.clinic_patient_id : ''
    if (!clinicId || !patientId) return response(request, { error: 'invalid_invitation_fields' }, 400)

    const { data: membership } = await admin.from('clinic_members').select('role').eq('clinic_id', clinicId).eq('user_id', user.id).eq('status', 'active').maybeSingle()
    if (!membership || !['owner', 'nutritionist'].includes(membership.role)) return response(request, { error: 'clinic_access_denied' }, 403)
    const { data: patient } = await admin.from('clinic_patients').select('id,display_name,email,status,patient_user_id').eq('clinic_id', clinicId).eq('id', patientId).maybeSingle()
    if (!patient) return response(request, { error: 'clinic_access_denied' }, 403)
    if (patient.patient_user_id) return response(request, { error: 'patient_already_linked' }, 409)
    if (patient.status === 'archived') return response(request, { error: 'patient_archived' }, 409)
    const email = (patient.email ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response(request, { error: 'patient_email_missing' }, 400)

    const { data: recent } = await admin.from('patient_invitations').select('id').eq('clinic_patient_id', patient.id).eq('status', 'pending').gt('created_at', new Date(Date.now() - 60_000).toISOString()).limit(1)
    if (recent?.length) return response(request, { error: 'invitation_sent_recently' }, 429)

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const { data: invitation, error: invitationError } = await admin.from('patient_invitations').insert({ clinic_id: clinicId, clinic_patient_id: patient.id, email, invited_by: user.id, expires_at: expiresAt }).select('id').single()
    if (invitationError) return response(request, { error: 'invitation_creation_failed' }, 500)

    const redirect = new URL(redirectBase)
    redirect.searchParams.set('invite_id', invitation.id)
    // Gera o link sem mandar e-mail: a nutricionista envia pelo canal que quiser
    // (WhatsApp, por exemplo). Evita também o limite de envio de e-mail do plano grátis.
    let { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: 'invite',
      email,
      options: { redirectTo: redirect.toString(), data: { display_name: patient.display_name } },
    })
    if (linkError?.code === 'email_exists' || linkError?.code === 'user_already_exists') {
      // A pessoa já tem conta: gera um link de entrada (não revela ao front que já existia).
      ;({ data: linkData, error: linkError } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email,
        options: { redirectTo: redirect.toString() },
      }))
    }
    const inviteLink = linkData?.properties?.action_link
    if (linkError || !inviteLink) {
      await admin.from('patient_invitations').delete().eq('id', invitation.id)
      return response(request, { error: 'link_creation_failed' }, 502)
    }
    // Só o convite mais novo continua valendo.
    await admin.from('patient_invitations').update({ status: 'revoked' }).eq('clinic_patient_id', patient.id).eq('status', 'pending').neq('id', invitation.id)
    await admin.from('patient_events').insert({ clinic_id: clinicId, patient_id: patient.id, actor_id: user.id, type: 'invited' })
    return response(request, { ok: true, expires_at: expiresAt, invite_link: inviteLink })
  } catch {
    return response(request, { error: 'invalid_request' }, 400)
  }
})
