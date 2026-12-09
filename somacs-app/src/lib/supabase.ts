import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// O link do convite chega com a sessão no endereço (#access_token), formato que o
// fluxo PKCE do cliente recusa. Lemos só em links com invite_id e limpamos o endereço.
const callback = new URLSearchParams(window.location.hash.slice(1))
const isInviteLink = new URLSearchParams(window.location.search).has('invite_id')
const inviteTokens = isInviteLink && callback.get('access_token') && callback.get('refresh_token')
  ? { access_token: callback.get('access_token')!, refresh_token: callback.get('refresh_token')! }
  : null
export const inviteCreatedAccount = Boolean(inviteTokens) && callback.get('type') === 'invite'
export const inviteLinkFailed = isInviteLink && callback.has('error')
if (isInviteLink && callback.size) window.history.replaceState(null, '', window.location.pathname + window.location.search)

export const supabase = url && publicKey
  ? createClient(url, publicKey, {
      auth: { flowType: 'pkce', autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    })
  : null

export type UserProfile = {
  id: string
  display_name: string
  phone: string | null
  created_at: string
}

export type ClinicMembership = {
  clinic_id: string
  role: 'owner' | 'nutritionist' | 'assistant'
  clinics: { name: string }
}

export type PatientGrant = {
  clinic_id: string
  clinic_patient_id: string
  status: 'active' | 'revoked'
}

let inviteSession: Promise<boolean> | null = null
/** Abre a sessão do convite uma única vez. Devolve false se o link não vale mais. */
export function openInviteSession() {
  inviteSession ??= supabase && inviteTokens
    ? supabase.auth.setSession(inviteTokens).then(({ error }) => !error, () => false)
    : Promise.resolve(!inviteLinkFailed)
  return inviteSession
}
