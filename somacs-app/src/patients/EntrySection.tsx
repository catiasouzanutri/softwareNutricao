import { useState, type FormEvent, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { localToday } from '../storage'

export interface EntryField { name: string; label: string; type?: 'date' | 'time' | 'text' | 'long' | 'decimal' | 'select' | 'file'; options?: { value: string; label: string }[]; required?: boolean; wide?: boolean; placeholder?: string; initial?: string }
export type EntryValues = Record<string, string>

interface Props {
  title: string
  addLabel: string
  empty: string
  fields: EntryField[]
  readOnly?: boolean
  count: number
  intro?: ReactNode
  children: ReactNode
  /** Devolve true quando salvou, para fechar o formulário. */
  onAdd: (values: EntryValues, file?: File) => Promise<boolean>
}

/** Lista com formulário de inclusão, usada em consultas, avaliações, diário, metas e documentos. */
export function EntrySection({ title, addLabel, empty, fields, readOnly, count, intro, children, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values: EntryValues = {}
    let file: File | undefined
    form.forEach((value, key) => { if (typeof value === 'string') values[key] = value.trim(); else if (value.size) file = value })
    setBusy(true)
    const saved = await onAdd(values, file)
    setBusy(false)
    if (saved) setOpen(false)
  }

  return <section className="stack">
    <div className="file-section-heading"><h3>{title}</h3>{!readOnly && !open && <button className="button button-primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden="true" />{addLabel}</button>}</div>
    {open && <form className="panel entry-form" onSubmit={submit}>
      <div className="tracking-fields">{fields.map((field) => <label key={field.name} className={field.wide || field.type === 'long' || field.type === 'file' ? 'wide-field' : ''}>{field.label}<FieldInput field={field} /></label>)}</div>
      <div className="actions"><button className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancelar</button></div>
    </form>}
    {intro}
    {count === 0 ? !open && <div className="empty-panel"><p>{empty}</p></div> : children}
  </section>
}

function FieldInput({ field }: { field: EntryField }) {
  const common = { name: field.name, required: field.required, placeholder: field.placeholder }
  if (field.type === 'long') return <textarea {...common} rows={3} defaultValue={field.initial} />
  if (field.type === 'select') return <select name={field.name} required={field.required} defaultValue={field.initial}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
  if (field.type === 'file') return <input name={field.name} type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" />
  if (field.type === 'decimal') return <input {...common} inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" title="Use números, como 67,5" />
  return <input {...common} type={field.type ?? 'text'} defaultValue={field.initial ?? (field.type === 'date' && field.required ? localToday() : undefined)} />
}
