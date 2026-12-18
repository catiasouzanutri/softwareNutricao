import { useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Avatar } from '../components/StageOneScreens'
import type { Patient } from '../types'
import { ageOf, matchesSearch, type PatientActions, type PatientFile } from './model'
import { PatientFileView } from './PatientFileView'
import { PatientForm } from './PatientForm'
import './patients.css'

interface Props {
  patients: Patient[]
  file: PatientFile | null
  actions: PatientActions
  startWithForm?: boolean
  onOpen: (id: string | null) => void
  onNotice: (message: string) => void
  /** Recarrega lista e ficha quando os dados vivem no servidor. */
  onChanged?: () => Promise<void>
  renderDiet?: (patientId: string) => ReactNode
  onSendDiet?: (patientId: string) => void
  onShareLink?: (patientId: string) => void
  renderTraining?: (patientId: string) => ReactNode
}

export function PatientsModule({ patients, file, actions, startWithForm = false, onOpen, onNotice, onChanged, renderDiet, renderTraining, onSendDiet, onShareLink }: Props) {
  const [form, setForm] = useState<'new' | 'edit' | null>(startWithForm ? 'new' : null)
  const [query, setQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  async function save(patient: Patient) {
    const isNew = form === 'new'
    const id = await actions.save(patient, isNew)
    await onChanged?.()
    setForm(null)
    onOpen(id)
    onNotice(isNew ? 'Paciente cadastrado.' : 'Cadastro atualizado.')
  }

  if (form === 'new' || (form === 'edit' && file)) return <PatientForm key={form} patient={form === 'edit' ? file!.patient : undefined} onSave={save} onCancel={() => setForm(null)} />
  if (file) return <PatientFileView key={file.patient.id} file={file} actions={actions} onBack={() => onOpen(null)} onEdit={() => setForm('edit')} onNotice={onNotice} onChanged={onChanged} renderDiet={renderDiet} onSendDiet={onSendDiet} onShareLink={onShareLink} renderTraining={renderTraining} />

  const archivedCount = patients.filter((patient) => patient.archivedAt).length
  const visible = patients.filter((patient) => Boolean(patient.archivedAt) === showArchived && matchesSearch(patient, query)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return <section className="stack">
    <div className="patient-tools">
      <label>Buscar paciente<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, e-mail ou telefone" /></label>
      <div className="section-tabs" role="group" aria-label="Situação da ficha"><button aria-pressed={!showArchived} onClick={() => setShowArchived(false)}>Ativos ({patients.length - archivedCount})</button><button aria-pressed={showArchived} onClick={() => setShowArchived(true)}>Arquivados ({archivedCount})</button></div>
      <button className="button button-primary" onClick={() => setForm('new')}><Plus size={18} aria-hidden="true" />Novo paciente</button>
    </div>
    {visible.length === 0 ? <div className="empty-panel"><p>{query ? `Ninguém encontrado para “${query}”.` : showArchived ? 'Nenhuma ficha arquivada.' : 'Cadastre a primeira pessoa para abrir a ficha dela.'}</p></div> : <ul className="patient-rows">{visible.map((patient) => {
      const age = ageOf(patient.birthDate)
      return <li key={patient.id}><button onClick={() => { onOpen(patient.id); window.scrollTo(0, 0) }}><Avatar name={patient.name} /><span><strong>{patient.name}</strong><small>{[age !== null && `${age} anos`, patient.goal].filter(Boolean).join('. ') || 'Cadastro por completar'}</small></span>{patient.allergies && <em>Alergia: {patient.allergies}</em>}</button></li>
    })}</ul>}
  </section>
}
