import { emptyPatient, latestVersions } from '../storage'
import type { AppData, MeasurementEntry, Patient, PlanVersion } from '../types'

/** Só o que o paciente pode ver: sem prontuário, sem observações do consultório. */
export interface SharePayload { patient: Patient; measurements: MeasurementEntry[]; versions: PlanVersion[] }

export function sharePayload(data: AppData, patientId: string): SharePayload | null {
  const patient = data.patients.find((item) => item.id === patientId)
  if (!patient) return null
  return {
    patient: { ...emptyPatient(patient.name), id: patient.id, sex: patient.sex, birthDate: patient.birthDate },
    measurements: data.measurements.filter((item) => item.patientId === patientId).map((item) => ({ ...item, notes: '' })),
    versions: latestVersions(data.versions, patientId).slice(0, 1),
  }
}
