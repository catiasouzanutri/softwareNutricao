import type { Dispatch, SetStateAction } from 'react'
import { latestVersions, makeId } from '../storage'
import type { AppData, Patient, PatientEvent } from '../types'
import { deleteFile, getFile, putFile } from './fileStore'
import { changedColumns, type EntryKind, type EntryTypes, type PatientActions, type PatientFile } from './model'

const collections = { measurements: 'measurements', consultations: 'consultations', diary: 'diaryEntries', goals: 'goals', documents: 'documents' } as const
const tables = { measurements: 'patient_measurements', consultations: 'patient_consultations', diary: 'patient_diary_entries', goals: 'patient_goals', documents: 'patient_documents' } as const
const withEvent = (data: AppData, patientId: string, type: string, detail = ''): AppData => {
  const event: PatientEvent = { id: makeId(), patientId, at: new Date().toISOString(), type, detail }
  return { ...data, patientEvents: [...data.patientEvents, event] }
}

export function localFile(data: AppData, id: string | null): PatientFile | null {
  const patient = data.patients.find((item) => item.id === id)
  if (!patient) return null
  const own = <T extends { patientId: string; date: string }>(items: T[]) => items.filter((item) => item.patientId === id).sort((a, b) => b.date.localeCompare(a.date))
  return {
    patient, measurements: own(data.measurements), plans: latestVersions(data.versions, patient.id), consultations: own(data.consultations), diary: own(data.diaryEntries),
    goals: own(data.goals), documents: own(data.documents), privacy: own(data.privacyRecords), events: data.patientEvents.filter((item) => item.patientId === id), access: { state: 'local' },
  }
}

export function localActions(data: AppData, setData: Dispatch<SetStateAction<AppData>>): PatientActions {
  return {
    async save(patient: Patient, isNew) {
      const email = patient.email.trim().toLowerCase()
      const duplicate = email && data.patients.find((item) => item.id !== patient.id && item.email.toLowerCase() === email)
      if (duplicate) throw new Error(`Este e-mail já está na ficha de ${duplicate.name}${duplicate.archivedAt ? ', que está arquivada' : ''}.`)
      const next = { ...patient, name: patient.name.trim(), email }
      setData((current) => {
        const before = current.patients.find((item) => item.id === next.id)
        if (isNew || !before) return withEvent({ ...current, patients: [...current.patients, next] }, next.id, 'created')
        const changed = changedColumns(before, next)
        const updated = { ...current, patients: current.patients.map((item) => item.id === next.id ? next : item) }
        return changed.length ? withEvent(updated, next.id, 'updated', changed.join(',')) : updated
      })
      return next.id
    },
    async setArchived(id, archived) {
      setData((current) => withEvent({ ...current, patients: current.patients.map((item) => item.id === id ? { ...item, archivedAt: archived ? new Date().toISOString() : '' } : item) }, id, archived ? 'archived' : 'reactivated'))
    },
    async addEntry<K extends EntryKind>(kind: K, entry: EntryTypes[K]) {
      const key = collections[kind]
      setData((current) => ({ ...current, [key]: [...current[key], entry] }))
    },
    async removeEntry(kind, id, patientId) {
      const key = collections[kind]
      const date = data[key].find((item) => item.id === id)?.date ?? ''
      if (kind === 'documents') await deleteFile(id)
      setData((current) => withEvent({ ...current, [key]: (current[key] as { id: string }[]).filter((item) => item.id !== id) }, patientId, 'entry_removed', `${tables[kind]} ${date}`))
    },
    async closeGoal(goal) { setData((current) => ({ ...current, goals: current.goals.map((item) => item.id === goal.id ? goal : item) })) },
    async addDocument(document, file) {
      try { await putFile(document.id, file) } catch { throw new Error('O navegador não conseguiu guardar o arquivo. Libere espaço e tente de novo.') }
      setData((current) => ({ ...current, documents: [...current.documents, document] }))
    },
    async openDocument(document) {
      const file = await getFile(document.id)
      if (!file) throw new Error('O arquivo não está neste navegador. Importe um backup que o contenha.')
      return file
    },
    async addPrivacy(record) { setData((current) => ({ ...current, privacyRecords: [...current.privacyRecords, record] })) },
    async revokePrivacy(record, reason) { setData((current) => ({ ...current, privacyRecords: current.privacyRecords.map((item) => item.id === record.id ? { ...item, revokedAt: new Date().toISOString(), revokedReason: reason } : item) })) },
    async logExport(id) { setData((current) => withEvent(current, id, 'exported')) },
  }
}
