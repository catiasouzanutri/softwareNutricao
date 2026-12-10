import { bmi, heightInCm, parseNumber } from '../anthropometry/calculations'
import { localToday } from '../storage'
import type { AppData, Patient } from '../types'

export type Status = 'Em dia' | 'Retorno pendente' | 'Novo'

/** Retorno pendente: a data combinada na última consulta já passou. */
export function statusOf(data: AppData, patientId: string): Status {
  const last = data.consultations.filter((item) => item.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!last) return 'Novo'
  return last.nextDate && last.nextDate < localToday() ? 'Retorno pendente' : 'Em dia'
}

/** IMC da avaliação mais recente que tenha peso, usando a última altura registrada. */
export function bmiOf(data: AppData, patientId: string) {
  const entries = data.measurements.filter((item) => item.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date))
  const weight = entries.map((item) => parseNumber(item.weight)).find((value) => value !== null) ?? null
  const height = entries.map((item) => heightInCm(item.assessment?.height ?? '')).find((value) => value !== null) ?? null
  return bmi(weight, height)
}

function birthdayThisWeek(patient: Patient) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(patient.birthDate)) return false
  const now = new Date()
  const [, month, day] = patient.birthDate.split('-').map(Number)
  return Array.from({ length: 7 }, (_, offset) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset))
    .some((date) => date.getMonth() === month - 1 && date.getDate() === day)
}

export function remindersFor(data: AppData, patients: Patient[]) {
  return [
    ...patients.filter(birthdayThisWeek).map((patient) => ({ id: `b-${patient.id}`, patientId: patient.id, icon: '🎂', text: `Aniversário de ${patient.name} esta semana` })),
    ...patients.filter((patient) => statusOf(data, patient.id) === 'Retorno pendente').map((patient) => ({ id: `r-${patient.id}`, patientId: patient.id, icon: '🔁', text: `Marcar retorno de ${patient.name}` })),
    ...patients.filter((patient) => !data.versions.some((version) => version.patientId === patient.id)).map((patient) => ({ id: `p-${patient.id}`, patientId: patient.id, icon: '📋', text: `Enviar plano alimentar para ${patient.name}` })),
  ]
}
