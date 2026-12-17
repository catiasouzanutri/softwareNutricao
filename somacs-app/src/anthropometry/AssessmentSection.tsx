import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { MeasurementEntry, Patient } from '../types'
import { AssessmentCard } from './AssessmentCard'
import { AssessmentForm } from './AssessmentForm'
import { shareAssessment } from './shareAssessment'
import { AssessmentOverview } from './AssessmentOverview'
import { byDate } from './metrics'
import './assessment.css'

interface Props {
  patient: Patient
  entries: MeasurementEntry[]
  readOnly: boolean
  onSave: (entry: MeasurementEntry) => Promise<boolean>
  onRemove: (entry: MeasurementEntry) => void
}

export function AssessmentSection({ patient, entries, readOnly, onSave, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  return <section className="stack">
    <div className="file-section-heading"><h3>Avaliações antropométricas</h3>{!readOnly && !open && <button className="button button-primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden="true" />Nova avaliação</button>}</div>
    {open && <AssessmentForm patient={patient} previous={entries} onSave={onSave} onCancel={() => setOpen(false)} />}
    {entries.length === 0 ? !open && <div className="empty-panel"><p>Registre peso, circunferências e dobras para acompanhar a evolução.</p></div>
      : <>
        <AssessmentOverview entries={entries} />
        <h3>Avaliações feitas</h3>
        {[...byDate(entries)].reverse().map((item) => <AssessmentCard key={item.id} entry={item} patient={patient} onShare={() => void shareAssessment(patient, entries, item)} onRemove={readOnly ? undefined : () => onRemove(item)} />)}
      </>}
  </section>
}
