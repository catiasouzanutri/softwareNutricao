import { metricsFor, withUnit } from '../anthropometry/metrics'
import { localToday } from '../storage'
import type { Consultation, DiaryEntry, LegalBasis, MeasurementEntry, Patient, PatientDocument, PatientEvent, PatientGoal, PatientTextField, PlanVersion, PrivacyRecord } from '../types'

export interface PatientField { key: PatientTextField; column: string; label: string; group: 'identity' | 'routine' | 'health' | 'food' | 'notes'; input?: 'date' | 'tel' | 'email' | 'sex' | 'long'; placeholder?: string; hint?: string }

/** Uma lista só para formulário, ficha, exportação, trilha e banco. */
export const patientFields: PatientField[] = [
  { key: 'name', column: 'display_name', label: 'Nome completo', group: 'identity' },
  { key: 'birthDate', column: 'birth_date', label: 'Data de nascimento', group: 'identity', input: 'date' },
  { key: 'phone', column: 'phone', label: 'Telefone', group: 'identity', input: 'tel', placeholder: '(13) 90000-0000' },
  { key: 'email', column: 'email', label: 'E-mail', group: 'identity', input: 'email', hint: 'É o endereço que recebe o convite do app.' },
  { key: 'occupation', column: 'occupation', label: 'Profissão', group: 'identity' },
  { key: 'sex', column: 'sex', label: 'Sexo', group: 'identity', input: 'sex', hint: 'Preencha só se for usar em cálculos, como o gasto energético.' },
  { key: 'goal', column: 'goal', label: 'Objetivo nutricional', group: 'routine', input: 'long', placeholder: 'Ex.: ganhar massa magra' },
  { key: 'activityRoutine', column: 'activity_routine', label: 'Rotina de atividades físicas', group: 'routine', input: 'long', placeholder: 'Ex.: musculação 3 vezes por semana' },
  { key: 'healthHistory', column: 'health_history', label: 'Histórico de saúde relevante', group: 'health', input: 'long' },
  { key: 'medications', column: 'medications', label: 'Medicamentos', group: 'health', input: 'long', placeholder: 'Nome, dose e horário' },
  { key: 'supplements', column: 'supplements', label: 'Suplementos', group: 'health', input: 'long' },
  { key: 'allergies', column: 'allergies', label: 'Alergias', group: 'health', input: 'long', placeholder: 'Ex.: camarão' },
  { key: 'intolerances', column: 'intolerances', label: 'Intolerâncias', group: 'health', input: 'long', placeholder: 'Ex.: lactose' },
  { key: 'foodPreferences', column: 'food_preferences', label: 'Preferências alimentares', group: 'food', input: 'long', placeholder: 'O que gosta e o que evita' },
  { key: 'restrictions', column: 'restrictions', label: 'Restrições', group: 'food', input: 'long', placeholder: 'Ex.: não come carne vermelha' },
  { key: 'clinicalNotes', column: 'clinical_notes', label: 'Observações clínicas', group: 'notes', input: 'long', hint: 'Uso do consultório. Não aparece na área do paciente.' },
]
export const fieldGroups: { id: PatientField['group']; label: string }[] = [
  { id: 'identity', label: 'Dados cadastrais' }, { id: 'routine', label: 'Objetivo e rotina' }, { id: 'health', label: 'Saúde' }, { id: 'food', label: 'Alimentação' }, { id: 'notes', label: 'Observações' },
]

export const legalBases: Record<LegalBasis, { label: string; article: string; hint: string; condition?: string }> = {
  consent: { label: 'Consentimento', article: 'LGPD, art. 7º, I e art. 11, I', hint: 'A pessoa autorizou esta finalidade específica e pode revogar quando quiser. Guarde a prova.' },
  health_care: { label: 'Tutela da saúde', article: 'LGPD, art. 7º, VIII e art. 11, II, f', hint: 'Só vale para procedimento feito por profissional ou serviço de saúde. Estudante: confirme com quem supervisiona.', condition: 'Condição legal (art. 11, § 4º): o dado fica em sigilo, salvo o que for compartilhado com o próprio paciente ou necessário para a assistência à saúde. Compartilhar para outro fim (pesquisa, divulgação, terceiro sem relação com o atendimento) exige outra base, normalmente consentimento.' },
  legal_obligation: { label: 'Obrigação legal ou regulatória', article: 'LGPD, art. 7º, II e art. 11, II, a', hint: 'Quando uma lei ou norma obriga a guardar ou informar o dado.' },
  contract_rights: { label: 'Contrato e exercício de direitos', article: 'LGPD, art. 7º, V e art. 11, II, d', hint: 'Dados necessários para cumprir o que foi contratado com a pessoa.' },
  vital_interest: { label: 'Proteção da vida', article: 'LGPD, art. 7º, VII e art. 11, II, e', hint: 'Situação de risco à vida ou à integridade física.' },
}
/** Sugestões de ponto de partida. A base final é escolha do consultório. */
export const privacyPurposes: { label: string; basis: LegalBasis }[] = [
  { label: 'Atendimento nutricional e prontuário', basis: 'health_care' },
  { label: 'Avaliação antropométrica e exames', basis: 'health_care' },
  { label: 'Prescrição e ajuste do plano alimentar', basis: 'health_care' },
  { label: 'Encaminhamento ou troca de informação com outro profissional do caso', basis: 'health_care' },
  { label: 'Acesso do paciente ao aplicativo', basis: 'contract_rights' },
  { label: 'Fotos de evolução', basis: 'consent' },
  { label: 'Lembretes por mensagem ou e-mail', basis: 'consent' },
  { label: 'Divulgação de imagem ou resultado', basis: 'consent' },
]

/** Link do WhatsApp com a mensagem pronta. Sem telefone, o WhatsApp pergunta para quem enviar. */
export function whatsappMessageLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, '')
  const number = digits && digits.length <= 11 ? `55${digits}` : digits
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

/** Limpa o telefone e monta o link do WhatsApp com a mensagem pronta. */
export function whatsappInviteLink(phone: string, patientName: string, link: string) {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.length <= 11 ? `55${digits}` : digits
  const text = `Olá, ${patientName}! Aqui está o link para você acessar o BozzFit e acompanhar seu atendimento: ${link}\n\nEle vale por 1 hora.`
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`
}

export interface PatientAccess { state: 'local' | 'none' | 'pending' | 'linked'; expiresAt?: string }
export interface PatientFile {
  patient: Patient
  measurements: MeasurementEntry[]
  /** null quando os planos ainda não existem neste ambiente. */
  plans: PlanVersion[] | null
  consultations: Consultation[]
  diary: DiaryEntry[]
  goals: PatientGoal[]
  documents: PatientDocument[]
  privacy: PrivacyRecord[]
  events: PatientEvent[]
  access: PatientAccess
}
export interface EntryTypes { measurements: MeasurementEntry; consultations: Consultation; diary: DiaryEntry; goals: PatientGoal }
export type EntryKind = keyof EntryTypes
/** O mesmo módulo roda no modo local e no Supabase. Falhas chegam como Error com texto para a pessoa. */
export interface PatientActions {
  save: (patient: Patient, isNew: boolean) => Promise<string>
  setArchived: (id: string, archived: boolean) => Promise<void>
  addEntry: <K extends EntryKind>(kind: K, entry: EntryTypes[K]) => Promise<void>
  removeEntry: (kind: EntryKind | 'documents', id: string, patientId: string) => Promise<void>
  closeGoal: (goal: PatientGoal) => Promise<void>
  addDocument: (document: PatientDocument, file: File) => Promise<void>
  openDocument: (document: PatientDocument) => Promise<Blob>
  addPrivacy: (record: PrivacyRecord) => Promise<void>
  revokePrivacy: (record: PrivacyRecord, reason: string) => Promise<void>
  logExport: (id: string) => Promise<void>
  invite?: (patient: Patient) => Promise<{ message: string; link: string }>
}

export function dayLabel(date: string) {
  const value = new Date(date.length > 10 ? date : `${date}T12:00:00`)
  return Number.isNaN(value.valueOf()) ? 'Sem data' : value.toLocaleDateString('pt-BR')
}

export function ageOf(birthDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null
  const today = localToday()
  const age = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0)
  return age >= 0 ? age : null
}

export const sexLabel = (value: string) => value === 'female' ? 'Feminino' : value === 'male' ? 'Masculino' : ''
export function fieldValue(patient: Patient, field: PatientField) {
  const value = patient[field.key]
  return field.key === 'birthDate' && value ? `${dayLabel(value)} (${ageOf(value) ?? '—'} anos)` : field.key === 'sex' ? sexLabel(value) : value
}
export const changedColumns = (before: Patient, after: Patient) => patientFields.filter((field) => before[field.key] !== after[field.key]).map((field) => field.column)

const searchable = (value: string) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')
export function matchesSearch(patient: Patient, query: string) {
  const text = searchable(query.trim())
  const digits = query.replace(/\D/g, '')
  return !text || searchable(`${patient.name} ${patient.email}`).includes(text) || (digits.length >= 3 && patient.phone.replace(/\D/g, '').includes(digits))
}

export const measureLabels: [keyof Pick<MeasurementEntry, 'weight' | 'waist' | 'hip' | 'chest' | 'arm' | 'thigh'>, string, string][] = [
  ['weight', 'Peso', 'kg'], ['waist', 'Cintura', 'cm'], ['hip', 'Quadril', 'cm'], ['chest', 'Tórax', 'cm'], ['arm', 'Braço', 'cm'], ['thigh', 'Coxa', 'cm'],
]
export function measureText(item: MeasurementEntry) {
  const data = item.assessment
  if (!data) return measureLabels.filter(([key]) => item[key]).map(([key, label, unit]) => `${label} ${item[key].replace('.', ',')} ${unit}`).join(', ') || 'Sem medidas preenchidas'
  return metricsFor([item]).flatMap((metric) => { const value = metric.get(item); return value === null ? [] : [`${metric.label} ${withUnit(value, metric.unit)}`] }).join(', ') || 'Sem medidas preenchidas'
}

export type TimelineKind = 'consultation' | 'measurement' | 'plan' | 'goal' | 'diary' | 'document' | 'privacy' | 'record'
export const timelineKinds: Record<TimelineKind, string> = { consultation: 'Consultas', measurement: 'Avaliações', plan: 'Planos', goal: 'Metas', diary: 'Diário', document: 'Documentos', privacy: 'Privacidade', record: 'Ficha e acesso' }
export interface TimelineItem { id: string; at: string; kind: TimelineKind; title: string; text: string }

const eventTitles: Record<string, string> = { created: 'Ficha criada', updated: 'Cadastro atualizado', archived: 'Ficha arquivada', reactivated: 'Ficha reativada', exported: 'Dados exportados', invited: 'Convite do app enviado', invite_accepted: 'Conta do paciente vinculada à ficha', entry_removed: 'Registro removido' }
const removedNames: Record<string, string> = { patient_measurements: 'Avaliação', patient_consultations: 'Consulta', patient_diary_entries: 'Registro do diário', patient_goals: 'Meta', patient_documents: 'Documento' }
function eventText(event: PatientEvent) {
  if (event.type === 'updated') return event.detail.split(',').map((column) => patientFields.find((field) => field.column === column)?.label ?? column).join(', ')
  if (event.type === 'entry_removed') { const [table, date] = event.detail.split(' '); return `${removedNames[table] ?? 'Registro'} de ${dayLabel(date ?? '')}` }
  return event.detail
}

export function buildTimeline(file: PatientFile): TimelineItem[] {
  const day = (date: string) => new Date(`${date}T12:00:00`).toISOString()
  const items: TimelineItem[] = [
    ...file.consultations.map((item) => ({ id: item.id, at: day(item.date), kind: 'consultation' as const, title: item.kind, text: item.conduct || item.notes })),
    ...file.measurements.map((item) => ({ id: item.id, at: day(item.date), kind: 'measurement' as const, title: 'Avaliação antropométrica', text: measureText(item) })),
    ...(file.plans ?? []).map((item) => ({ id: item.id, at: item.savedAt, kind: 'plan' as const, title: `Plano salvo: ${item.name}`, text: `Versão ${item.versionNumber}` })),
    ...file.goals.flatMap((item) => [
      { id: item.id, at: day(item.date), kind: 'goal' as const, title: `Meta combinada: ${item.title}`, text: item.dueDate && `Prazo: ${dayLabel(item.dueDate)}` },
      ...(item.status !== 'open' && item.closedOn ? [{ id: `${item.id}-closed`, at: day(item.closedOn), kind: 'goal' as const, title: `${item.status === 'done' ? 'Meta alcançada' : 'Meta encerrada'}: ${item.title}`, text: '' }] : []),
    ]),
    ...file.diary.map((item) => ({ id: item.id, at: new Date(`${item.date}T${(item.time || '12:00').slice(0, 5)}:00`).toISOString(), kind: 'diary' as const, title: item.meal || 'Diário alimentar', text: item.description })),
    ...file.documents.map((item) => ({ id: item.id, at: day(item.date), kind: 'document' as const, title: item.title, text: item.kind })),
    ...file.privacy.flatMap((item) => [
      { id: item.id, at: day(item.date), kind: 'privacy' as const, title: `${legalBases[item.legalBasis].label}: ${item.purpose}`, text: `${item.grantedBy}, ${item.channel.toLocaleLowerCase('pt-BR')}` },
      ...(item.revokedAt ? [{ id: `${item.id}-revoked`, at: item.revokedAt, kind: 'privacy' as const, title: `${item.legalBasis === 'consent' ? 'Consentimento revogado' : 'Registro encerrado'}: ${item.purpose}`, text: item.revokedReason }] : []),
    ]),
    ...file.events.map((item) => ({ id: item.id, at: item.at, kind: 'record' as const, title: eventTitles[item.type] ?? item.type, text: eventText(item) })),
  ]
  return items.sort((a, b) => b.at.localeCompare(a.at))
}

/** Valores no formato do banco, vazios como null. */
export const orNull = (value: string) => value.trim() || null
