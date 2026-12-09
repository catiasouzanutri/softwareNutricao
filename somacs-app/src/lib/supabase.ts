import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY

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
