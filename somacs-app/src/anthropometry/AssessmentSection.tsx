import { useState } from 'react'
import { Plus } from 'lucide-react'
import { dayLabel, measureText } from '../patients/model'
import type { MeasurementEntry, Patient } from '../types'
import { AssessmentForm } from './AssessmentForm'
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
      : <div className="panel file-list">{entries.map((item) => <article className="record-row" key={item.id}><div>
          <strong>{dayLabel(item.date)}</strong><span>{measureText(item)}</span>
          {item.assessment && <small>{[item.assessment.professional, item.assessment.composition?.protocolName, item.assessment.equipment].filter(Boolean).join(' · ')}</small>}
          {item.notes && <small>{item.notes}</small>}
        </div>{!readOnly && <button className="text-action" onClick={() => onRemove(item)}>Remover</button>}</article>)}</div>}
  </section>
}
