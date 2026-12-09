import { useState, type FormEvent } from 'react'
import { emptyPatient, localToday } from '../storage'
import type { Patient } from '../types'
import { changedColumns, fieldGroups, patientFields, type PatientField } from './model'

export function PatientForm({ patient, onSave, onCancel }: { patient?: Patient; onSave: (patient: Patient) => Promise<void>; onCancel: () => void }) {
  const [initial] = useState<Patient>(() => patient ?? emptyPatient())
  const [form, setForm] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) { setError('Preencha o nome completo.'); return }
    setBusy(true); setError('')
    try { await onSave(form) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.'); setBusy(false) }
  }
  function cancel() {
    if (changedColumns(initial, form).length && !window.confirm('Sair sem salvar o que você preencheu?')) return
    onCancel()
  }

  return <form className="patient-form stack" onSubmit={submit}>
    <div className="file-section-heading"><h2>{patient ? `Editar ${patient.name}` : 'Novo paciente'}</h2><p>Só o nome é obrigatório. Peça apenas o que for usar no atendimento.</p></div>
    {fieldGroups.map((group) => <fieldset className="panel" key={group.id}><legend>{group.label}</legend><div>
      {patientFields.filter((field) => field.group === group.id).map((field) => <label key={field.key} className={field.key === 'name' || group.id === 'notes' ? 'wide-field' : ''}>{field.label}<Control field={field} value={form[field.key]} onChange={(value) => setForm((current) => ({ ...current, [field.key]: value }))} />{field.hint && <small>{field.hint}</small>}</label>)}
    </div></fieldset>)}
    <div className="form-bar">{error && <p role="alert">{error}</p>}<button type="button" className="button button-secondary" onClick={cancel}>Cancelar</button><button className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar ficha'}</button></div>
  </form>
}

function Control({ field, value, onChange }: { field: PatientField; value: string; onChange: (value: string) => void }) {
  if (field.input === 'long') return <textarea rows={field.group === 'notes' ? 4 : 2} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
  if (field.input === 'sex') return <select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Não informado</option><option value="female">Feminino</option><option value="male">Masculino</option></select>
  return <input type={field.input ?? 'text'} required={field.key === 'name'} autoFocus={field.key === 'name'} maxLength={field.key === 'name' ? 120 : field.key === 'phone' ? 40 : 160} min={field.input === 'date' ? '1900-01-01' : undefined} max={field.input === 'date' ? localToday() : undefined} autoComplete="off" value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
}
