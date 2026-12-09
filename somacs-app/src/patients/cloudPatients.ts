import type { SupabaseClient } from '@supabase/supabase-js'
import { emptyPatient } from '../storage'
import type { Assessment, Patient } from '../types'
import { orNull, patientFields, type EntryKind, type EntryTypes, type PatientActions, type PatientFile } from './model'

type Row = Record<string, unknown>
const text = (value: unknown) => value === null || value === undefined ? '' : String(value)
const tables = { measurements: 'patient_measurements', consultations: 'patient_consultations', diary: 'patient_diary_entries', goals: 'patient_goals', documents: 'patient_documents' } as const
const identityColumns = 'id,display_name,birth_date,phone,email,sex,occupation,archived_at,patient_user_id'

function toPatient(row: Row): Patient {
  const embedded = row.patient_clinical_records
  const clinical = (Array.isArray(embedded) ? embedded[0] : embedded) as Row | null | undefined
  const patient = { ...emptyPatient(), id: text(row.id), archivedAt: text(row.archived_at) }
  patientFields.forEach((field) => { patient[field.key] = text(row[field.column] ?? clinical?.[field.column]) })
  return patient
}

function check(error: { message: string; code?: string } | null, fallback: string) {
  if (!error) return
  if (/clinic_patients_clinic_email_key/.test(error.message)) throw new Error('Já existe uma ficha com este e-mail neste consultório. Procure também nas arquivadas.')
  if (error.code === 'PGRST204' && /details/.test(error.message)) throw new Error('O banco de dados ainda não tem a atualização da avaliação antropométrica. Aplique a migração mais recente no Supabase.')
  if (error.code === '42501') throw new Error('Sua conta não tem permissão para fazer isso.')
  throw new Error(fallback)
}

function number(value: string) {
  if (!value.trim()) return null
  const parsed = Number(value.replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error('Use apenas números maiores que zero nas medidas.')
  return parsed
}

function entryRow<K extends EntryKind>(kind: K, entry: EntryTypes[K]): Row {
  if (kind === 'measurements') { const item = entry as EntryTypes['measurements']; return { date: item.date, weight: number(item.weight), waist: number(item.waist), hip: number(item.hip), chest: number(item.chest), arm: number(item.arm), thigh: number(item.thigh), notes: item.notes, ...(item.assessment && { details: item.assessment }) } }
  if (kind === 'consultations') { const item = entry as EntryTypes['consultations']; return { date: item.date, kind: item.kind, notes: item.notes, conduct: item.conduct, next_date: orNull(item.nextDate) } }
  if (kind === 'diary') { const item = entry as EntryTypes['diary']; return { date: item.date, time: orNull(item.time), meal: item.meal, description: item.description, notes: item.notes } }
  const item = entry as EntryTypes['goals']
  return { date: item.date, title: item.title, details: item.details, due_date: orNull(item.dueDate) }
}

/** A lista traz só o necessário para reconhecer a pessoa e ver alertas. */
export async function listPatients(client: SupabaseClient, clinicId: string) {
  const { data, error } = await client.from('clinic_patients').select(`${identityColumns},patient_clinical_records(goal,allergies)`).eq('clinic_id', clinicId).order('display_name')
  check(error, 'Não foi possível carregar os pacientes. Confira a conexão e tente de novo.')
  return ((data ?? []) as unknown as Row[]).map(toPatient)
}

export async function loadPatientFile(client: SupabaseClient, clinicId: string, id: string): Promise<PatientFile> {
  const records = (table: string) => client.from(table).select('*').eq('clinic_id', clinicId).eq('patient_id', id)
  const [patient, measurements, consultations, diary, goals, documents, privacy, events, invites] = await Promise.all([
    client.from('clinic_patients').select(`${identityColumns},patient_clinical_records(*)`).eq('clinic_id', clinicId).eq('id', id).single(),
    ...(['measurements', 'consultations', 'diary', 'goals', 'documents'] as const).map((kind) => records(tables[kind]).is('removed_at', null).order('date', { ascending: false })),
    records('patient_privacy_records').order('date', { ascending: false }),
    records('patient_events').order('at', { ascending: false }),
    client.from('patient_invitations').select('expires_at').eq('clinic_patient_id', id).eq('status', 'pending').gt('expires_at', new Date().toISOString()).order('expires_at', { ascending: false }).limit(1),
  ])
  for (const result of [patient, measurements, consultations, diary, goals, documents, privacy, events, invites]) check(result.error, 'Não foi possível abrir a ficha. Confira a conexão e tente de novo.')
  const rows = (result: { data: unknown }) => (result.data ?? []) as Row[]
  const base = (row: Row) => ({ id: text(row.id), patientId: id, date: text(row.date) })
  const pending = rows(invites)[0]
  return {
    patient: toPatient(patient.data as unknown as Row), plans: null,
    measurements: rows(measurements).map((row) => ({ ...base(row), weight: text(row.weight), waist: text(row.waist), hip: text(row.hip), chest: text(row.chest), arm: text(row.arm), thigh: text(row.thigh), notes: text(row.notes), ...(row.details ? { assessment: row.details as Assessment } : {}) })),
    consultations: rows(consultations).map((row) => ({ ...base(row), kind: text(row.kind), notes: text(row.notes), conduct: text(row.conduct), nextDate: text(row.next_date) })),
    diary: rows(diary).map((row) => ({ ...base(row), time: text(row.time).slice(0, 5), meal: text(row.meal), description: text(row.description), notes: text(row.notes) })),
    goals: rows(goals).map((row) => ({ ...base(row), title: text(row.title), details: text(row.details), dueDate: text(row.due_date), status: row.status as 'open', closedOn: text(row.closed_on) })),
    documents: rows(documents).map((row) => ({ ...base(row), title: text(row.title), kind: text(row.kind), fileName: text(row.file_name), mimeType: text(row.mime_type), size: Number(row.size_bytes) })),
    privacy: rows(privacy).map((row) => ({ ...base(row), purpose: text(row.purpose), legalBasis: row.legal_basis as 'consent', grantedBy: text(row.granted_by), channel: text(row.channel), noticeVersion: text(row.notice_version), notes: text(row.notes), revokedAt: text(row.revoked_at), revokedReason: text(row.revoked_reason) })),
    events: rows(events).map((row) => ({ id: text(row.id), patientId: id, at: text(row.at), type: text(row.type), detail: text(row.detail) })),
    access: (patient.data as unknown as Row).patient_user_id ? { state: 'linked' } : pending ? { state: 'pending', expiresAt: text(pending.expires_at) } : { state: 'none' },
  }
}

const inviteErrors: Record<string, string> = {
  patient_email_missing: 'Preencha o e-mail no cadastro antes de convidar.',
  patient_already_linked: 'Esta ficha já tem uma conta vinculada.',
  patient_archived: 'Reative a ficha antes de convidar.',
  invitation_sent_recently: 'Um link acabou de ser gerado. Aguarde um minuto para gerar outro.',
  clinic_access_denied: 'Sua conta não tem permissão para convidar pacientes.',
  link_creation_failed: 'Não foi possível gerar o link agora. Tente de novo.',
}

export function cloudActions(client: SupabaseClient, clinicId: string): PatientActions {
  const insert = async (table: string, patientId: string, row: Row) => {
    const { error } = await client.from(table).insert({ clinic_id: clinicId, patient_id: patientId, ...row })
    check(error, 'Não foi possível salvar o registro. Confira os campos e tente de novo.')
  }
  const path = (patientId: string, id: string) => `${clinicId}/${patientId}/${id}`
  return {
    async save(patient, isNew) {
      const values = Object.fromEntries(patientFields.map((field) => [field.column, patient[field.key]]))
      const { data, error } = await client.rpc('save_patient', { p_clinic_id: clinicId, p_patient_id: isNew ? null : patient.id, p_data: values })
      check(error, 'Não foi possível salvar a ficha. Confira os campos e tente de novo.')
      return String(data)
    },
    async setArchived(id, archived) {
      const { error } = await client.rpc('set_patient_archived', { p_patient_id: id, p_archived: archived })
      check(error, 'Não foi possível mudar a situação da ficha.')
    },
    async addEntry(kind, entry) { await insert(tables[kind], entry.patientId, entryRow(kind, entry)) },
    async removeEntry(kind, id) {
      const { error } = await client.from(tables[kind]).update({ removed_at: new Date().toISOString() }).eq('id', id)
      check(error, 'Não foi possível remover o registro.')
    },
    async closeGoal(goal) {
      const { error } = await client.from('patient_goals').update({ status: goal.status, closed_on: orNull(goal.closedOn) }).eq('id', goal.id)
      check(error, 'Não foi possível atualizar a meta.')
    },
    async addDocument(document, file) {
      const { error } = await client.storage.from('patient-documents').upload(path(document.patientId, document.id), file, { contentType: document.mimeType, cacheControl: '0' })
      if (error) throw new Error('Não foi possível enviar o arquivo. Confira a conexão e tente de novo.')
      await insert('patient_documents', document.patientId, { id: document.id, date: document.date, title: document.title, kind: document.kind, file_name: document.fileName, mime_type: document.mimeType, size_bytes: document.size })
    },
    async openDocument(document) {
      const { data, error } = await client.storage.from('patient-documents').download(path(document.patientId, document.id))
      if (error || !data) throw new Error('Não foi possível abrir o arquivo.')
      return data
    },
    async addPrivacy(record) { await insert('patient_privacy_records', record.patientId, { date: record.date, purpose: record.purpose, legal_basis: record.legalBasis, granted_by: record.grantedBy, channel: record.channel, notice_version: record.noticeVersion, notes: record.notes }) },
    async revokePrivacy(record, reason) {
      const { error } = await client.from('patient_privacy_records').update({ revoked_at: new Date().toISOString(), revoked_reason: reason }).eq('id', record.id)
      check(error, 'Não foi possível registrar a revogação.')
    },
    async logExport(id) {
      const { error } = await client.rpc('log_patient_export', { p_patient_id: id })
      check(error, 'A exportação não foi registrada, então o arquivo não foi gerado. Tente de novo.')
    },
    async invite(patient) {
      const { data, error } = await client.functions.invoke('create-patient-invite', { body: { clinic_id: clinicId, clinic_patient_id: patient.id } })
      if (error) {
        const response = (error as { context?: unknown }).context
        const code = response instanceof Response ? ((await response.json().catch(() => ({}))) as { error?: string }).error ?? '' : ''
        throw new Error(inviteErrors[code] ?? 'O link não foi gerado. Tente de novo.')
      }
      const link = (data as { invite_link?: string } | null)?.invite_link ?? ''
      if (!link) throw new Error('O link não foi gerado. Tente de novo.')
      return { message: 'Link gerado. Copie ou envie pelo WhatsApp.', link }
    },
  }
}
