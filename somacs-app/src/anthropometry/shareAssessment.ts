import { download } from '../patients/exportPatient'
import type { MeasurementEntry, Patient } from '../types'
import { makeAssessmentPdf } from './assessmentPdf'
import { byDate } from './metrics'

/** Gera o PDF de uma avaliação e abre o compartilhamento do aparelho (ou baixa o arquivo). */
export async function shareAssessment(patient: Patient, entries: MeasurementEntry[], entry: MeasurementEntry) {
  // As observações são anotações do consultório: não vão para o paciente.
  const range = byDate(entries).map((item) => ({ ...item, notes: '' }))
  const index = range.findIndex((item) => item.id === entry.id)
  const file = makeAssessmentPdf(patient, { first: range[0], previous: range[index - 1], current: range[index], range: range.slice(0, index + 1) })
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Avaliação física' }); return }
    catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return }
  }
  download(file, file.name)
}
