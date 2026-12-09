import { useState, type FormEvent } from 'react'
import { makeId } from '../storage'
import type { Patient } from '../types'

interface Props {
  patients: Patient[]
  selectedPatientId: string
  onSelect: (id: string) => void
  onSave: (patient: Patient) => void
  onStartPlan: (patientId: string) => void
}

const blankPatient = (): Patient => ({ id: makeId(), name: '', goal: '', restrictions: '', allergies: '' })

export function PatientsPanel({ patients, selectedPatientId, onSelect, onSave, onStartPlan }: Props) {
  const [form, setForm] = useState<Patient | null>(null)
  const change = (key: keyof Patient, value: string) => setForm((current) => current ? { ...current, [key]: value } : current)

  function savePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form?.name.trim()) return
    onSave({ ...form, name: form.name.trim() })
    onSelect(form.id)
    setForm(null)
  }

  return <section className="page-panel">
    <div className="page-heading"><div><p className="eyebrow">CADASTRO</p><h1>Pacientes</h1><p className="page-description">Organize os perfis usados nos planos alimentares.</p></div><button className="button button-primary" onClick={() => setForm(blankPatient())}>＋ Novo paciente</button></div>
    <p className="privacy-hint">Os dados ficam neste navegador e não sincronizam entre aparelhos. Use o backup JSON para transferir.</p>
    <div className="patient-list">{patients.map((patient) => <article className={`patient-card ${patient.id === selectedPatientId ? 'selected' : ''}`} key={patient.id}>
      <div className="patient-card-heading"><div className="patient-avatar">{patient.name.trim().charAt(0).toLocaleUpperCase('pt-BR') || 'P'}</div><div className="patient-card-name"><h2>{patient.name}</h2>{patient.id === selectedPatientId && <span className="selected-label">SELECIONADO</span>}</div><button className="button button-quiet" onClick={() => setForm(patient)}>Editar</button></div>
      <dl className="patient-details"><div><dt>Objetivo</dt><dd>{patient.goal || 'Não informado'}</dd></div><div><dt>Restrições</dt><dd>{patient.restrictions || 'Nenhuma informada'}</dd></div><div><dt>Alergias</dt><dd>{patient.allergies || 'Nenhuma informada'}</dd></div></dl>
      <div className="patient-card-actions"><button className="button button-secondary" onClick={() => onSelect(patient.id)}>{patient.id === selectedPatientId ? 'Paciente atual' : 'Selecionar'}</button><button className="button button-primary" onClick={() => onStartPlan(patient.id)}>Montar plano</button></div>
    </article>)}</div>

    {form && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setForm(null) }}>
      <form className="modal-card" onSubmit={savePatient} aria-labelledby="patient-form-title">
        <div className="modal-heading"><div><p className="eyebrow">PERFIL</p><h2 id="patient-form-title">{patients.some((patient) => patient.id === form.id) ? 'Editar paciente' : 'Novo paciente'}</h2></div><button type="button" className="icon-close" aria-label="Fechar" onClick={() => setForm(null)}>×</button></div>
        <label>Nome<input autoFocus required value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="Nome do paciente" /></label>
        <label>Objetivo<textarea rows={2} value={form.goal} onChange={(event) => change('goal', event.target.value)} placeholder="Preenchido pela estudante" /></label>
        <label>Restrições<textarea rows={2} value={form.restrictions} onChange={(event) => change('restrictions', event.target.value)} placeholder="Restrições informadas" /></label>
        <label>Alergias<textarea rows={2} value={form.allergies} onChange={(event) => change('allergies', event.target.value)} placeholder="Alergias informadas" /></label>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setForm(null)}>Cancelar</button><button type="submit" className="button button-primary">Salvar paciente</button></div>
      </form>
    </div>}
  </section>
}
