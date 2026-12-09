import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { localToday, makeId } from '../storage'
import type { LegalBasis, Patient, PrivacyRecord } from '../types'
import { ageOf, dayLabel, legalBases, privacyPurposes } from './model'

interface Props { patient: Patient; records: PrivacyRecord[]; onAdd: (record: PrivacyRecord) => Promise<boolean>; onRevoke: (record: PrivacyRecord, reason: string) => Promise<boolean> }
const channels = ['Assinado em papel', 'Assinatura eletrônica', 'Aceite por mensagem', 'Aviso entregue, sem assinatura']

export function PrivacySection({ patient, records, onAdd, onRevoke }: Props) {
  const age = ageOf(patient.birthDate)
  const minor = age !== null && age < 18
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [purpose, setPurpose] = useState(privacyPurposes[0].label)
  const [basis, setBasis] = useState<LegalBasis>(privacyPurposes[0].basis)
  const [revoking, setRevoking] = useState<string | null>(null)

  function choosePurpose(value: string) {
    setPurpose(value)
    const suggestion = privacyPurposes.find((item) => item.label === value)
    if (suggestion) setBasis(suggestion.basis)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    setBusy(true)
    const saved = await onAdd({ id: makeId(), patientId: patient.id, date: value('date'), purpose: purpose === 'other' ? value('customPurpose') : purpose, legalBasis: basis, grantedBy: value('grantedBy'), channel: value('channel'), noticeVersion: value('noticeVersion'), notes: value('notes'), revokedAt: '', revokedReason: '' })
    setBusy(false)
    if (saved) setOpen(false)
  }
  async function revoke(event: FormEvent<HTMLFormElement>, record: PrivacyRecord) {
    event.preventDefault()
    if (await onRevoke(record, String(new FormData(event.currentTarget).get('reason') ?? '').trim())) setRevoking(null)
  }

  return <section className="stack">
    <div className="file-section-heading"><h3>Privacidade e LGPD</h3>{!open && <button className="button button-primary" onClick={() => setOpen(true)}><Plus size={18} aria-hidden="true" />Registrar base legal</button>}</div>
    <p className="fine-print">Faça um registro para cada finalidade. Registros não são editados nem apagados: se algo mudar, encerre e crie outro. As bases sugeridas são um ponto de partida e precisam de revisão jurídica.</p>
    {minor && <p className="file-alert">Paciente menor de 18 anos. Registre quem é o responsável legal. Para crianças, o consentimento precisa ser do pai, da mãe ou do responsável (LGPD, art. 14).</p>}
    {open && <form className="panel entry-form" onSubmit={submit}>
      <div className="tracking-fields">
        <label className="wide-field">Finalidade<select value={purpose} onChange={(event) => choosePurpose(event.target.value)}>{privacyPurposes.map((item) => <option key={item.label}>{item.label}</option>)}<option value="other">Outra finalidade</option></select></label>
        {purpose === 'other' && <label className="wide-field">Qual finalidade?<input name="customPurpose" required maxLength={200} /></label>}
        <label className="wide-field">Base legal<select value={basis} onChange={(event) => setBasis(event.target.value as LegalBasis)}>{Object.entries(legalBases).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</select><small>{legalBases[basis].hint} {legalBases[basis].article}.</small></label>
        {legalBases[basis].condition && <p className="file-alert">{legalBases[basis].condition}</p>}
        <label>Data<input name="date" type="date" required defaultValue={localToday()} max={localToday()} /></label>
        <label>{minor ? 'Responsável legal' : basis === 'consent' ? 'Quem autorizou' : 'Quem foi informado'}<input name="grantedBy" required maxLength={160} defaultValue={minor ? '' : patient.name} /></label>
        <label>Como foi registrado<select name="channel">{channels.filter((channel) => basis !== 'consent' || channel !== channels[3]).map((channel) => <option key={channel}>{channel}</option>)}</select></label>
        <label>Versão do termo ou aviso<input name="noticeVersion" required maxLength={60} placeholder="Ex.: dezembro de 2026" /></label>
        <label className="wide-field">Observações (opcional)<input name="notes" /></label>
      </div>
      <div className="actions"><button className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar registro'}</button><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancelar</button></div>
    </form>}
    {records.length === 0 ? !open && <div className="empty-panel"><p>Nenhuma base legal registrada para esta pessoa.</p></div> : <div className="panel file-list">{records.map((record) => <article className="record-row" key={record.id}>
      <div><strong>{record.purpose}</strong><span>{legalBases[record.legalBasis].label}. {legalBases[record.legalBasis].article}.</span><small>{dayLabel(record.date)}, {record.grantedBy}. {record.channel}. Termo: {record.noticeVersion}.</small>{record.notes && <small>{record.notes}</small>}
        {record.revokedAt && <span className="revoked">{record.legalBasis === 'consent' ? 'Revogado' : 'Encerrado'} em {dayLabel(record.revokedAt)}{record.revokedReason && `: ${record.revokedReason}`}</span>}
        {revoking === record.id && <form className="inline-form" onSubmit={(event) => void revoke(event, record)}><label>Motivo (opcional)<input name="reason" autoFocus maxLength={300} /></label><button className="button button-dark">Confirmar</button><button type="button" className="button button-secondary" onClick={() => setRevoking(null)}>Cancelar</button></form>}</div>
      {!record.revokedAt && revoking !== record.id && <button className="text-action" onClick={() => setRevoking(record.id)}>{record.legalBasis === 'consent' ? 'Revogar' : 'Encerrar'}</button>}
    </article>)}</div>}
  </section>
}
