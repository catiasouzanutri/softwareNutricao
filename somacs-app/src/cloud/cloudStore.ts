import { supabase } from '../lib/supabase'
import type { AppData } from '../types'
import type { SharePayload } from './sharePayload'

const client = () => { if (!supabase) throw new Error('Nuvem não configurada.'); return supabase }

export async function loadRemote() {
  const { data, error } = await client().from('app_data').select('data,version').maybeSingle()
  if (error) throw error
  return data as { data: AppData; version: number } | null
}

/** Grava só se ninguém gravou depois da versão que este aparelho conhece. Devolve a nova versão ou null. */
export async function saveRemote(data: AppData, known: number | null) {
  const table = client().from('app_data')
  const next = (known ?? 0) + 1
  const query = known === null
    ? table.insert({ data, version: next })
    : table.update({ data, version: next, updated_at: new Date().toISOString() }).eq('version', known)
  const { data: rows, error } = await query.select('version')
  if (error) throw error
  return rows?.length ? next : null
}

export async function listShared() {
  const { data, error } = await client().from('patient_shares').select('patient_id')
  if (error) throw error
  return (data ?? []).map((row) => row.patient_id as string)
}

export async function saveShare(payload: SharePayload) {
  const { data, error } = await client().from('patient_shares')
    .upsert({ patient_id: payload.patient.id, payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id,patient_id' })
    .select('token').single()
  if (error) throw error
  return data.token as string
}

export async function removeShare(patientId: string) {
  const { error } = await client().from('patient_shares').delete().eq('patient_id', patientId)
  if (error) throw error
}

export async function readShare(token: string) {
  const { data, error } = await client().rpc('get_patient_share', { p_token: token })
  if (error) throw error
  return data as SharePayload | null
}
