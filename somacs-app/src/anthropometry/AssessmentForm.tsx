import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { localToday, makeId } from '../storage'
import type { Assessment, MeasurementEntry, Patient } from '../types'
import { ageOn, composition, parseNumber, siteMean } from './calculations'
import { byDate, circumferenceSites, formatValue } from './metrics'
import { findProtocol, protocols, skinfoldSites, type SiteId } from './protocols'
import { report, statureFromKnee } from './report'
import { ReportGroups } from './ReportGroups'

interface Props {
  patient: Patient
  previous: MeasurementEntry[]
  onSave: (entry: MeasurementEntry) => Promise<boolean>
  onCancel: () => void
}

const decimal = { inputMode: 'decimal', pattern: '[0-9]+([.,][0-9]+)?', title: 'Use números, como 67,5' } as const

export function AssessmentForm({ patient, previous, onSave, onCancel }: Props) {
  const lastFull = byDate(previous).filter((item) => item.assessment).slice(-1)[0]?.assessment
  const [date, setDate] = useState(localToday())
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')
  const [data, setData] = useState<Assessment>({
    professional: lastFull?.professional ?? '', equipment: lastFull?.equipment ?? '', height: lastFull?.height ?? '', usualWeight: lastFull?.usualWeight ?? '', targetWeight: lastFull?.targetWeight ?? '', kneeHeight: lastFull?.kneeHeight ?? '', bioimpedance: '',
    circumferences: {}, custom: [], protocolId: lastFull?.protocolId ?? '', skinfolds: {}, composition: null,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof Assessment>(key: K, value: Assessment[K]) => setData((current) => ({ ...current, [key]: value }))

  const kg = parseNumber(weight)
  const age = ageOn(patient.birthDate, date)
  // Sem altura medida, vale a estimada pela altura do joelho.
  const estimated = statureFromKnee(parseNumber(data.kneeHeight), age, patient.sex)
  const protocol = findProtocol(data.protocolId)
  const sex = patient.sex === 'female' || patient.sex === 'male' ? patient.sex : null
  const sites = protocol && sex ? protocol.sites(sex) : []
  const result = protocol ? composition({ protocolId: protocol.id, sex: patient.sex, age, weight: kg, skinfolds: data.skinfolds }) : null
  function setReading(site: string, index: number, value: string) {
    setData((current) => {
      const readings = [...(current.skinfolds[site] ?? ['', '', ''])]
      readings[index] = value
      return { ...current, skinfolds: { ...current.skinfolds, [site]: readings } }
    })
  }

  const otherSites = (Object.keys(skinfoldSites) as SiteId[]).filter((site) => !sites.includes(site))
  const filled = () => Object.fromEntries(Object.entries(data.skinfolds).flatMap(([site, readings]) => readings.some(Boolean) ? [[site, readings.filter(Boolean)]] : []))
  const draft = (): Assessment => ({ ...data, height: data.height || (estimated ? String(estimated) : ''), skinfolds: filled(), composition: result?.ok ? result.value : null })
  const preview = report({ id: '', patientId: patient.id, date, weight, notes: '', assessment: draft(), waist: '', hip: '', chest: '', arm: '', thigh: '' }, patient)

  const foldRow = (site: SiteId) => {
    const mean = siteMean(data.skinfolds[site])
    return <div className="fold-row" key={site}>
      <div><strong>{skinfoldSites[site].label}</strong><small>{skinfoldSites[site].how}</small></div>
      {[0, 1, 2].map((index) => <label key={index}>{index + 1}ª (mm){index > 0 && <span className="visually-hidden"> opcional</span>}<input {...decimal} aria-label={`${skinfoldSites[site].label}, ${index + 1}ª aferição em mm`} value={data.skinfolds[site]?.[index] ?? ''} onChange={(event) => setReading(site, index, event.target.value)} /></label>)}
      <output>Média<strong>{mean === null ? '—' : formatValue(Math.round(mean * 10) / 10)}</strong></output>
    </div>
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const skinfolds = filled()
    const circumferences = Object.fromEntries(Object.entries(data.circumferences).filter(([, value]) => value.trim()))
    const custom = data.custom.filter((item) => item.label.trim() && item.value.trim())
    if (!kg && !Object.keys(circumferences).length && !custom.length && !Object.keys(skinfolds).length && !parseNumber(data.bioimpedance)) { setError('Preencha ao menos uma medida.'); return }
    if (Object.keys(skinfolds).length && result && !result.ok && !window.confirm(`O percentual de gordura não será calculado. ${result.reason}\n\nSalvar assim mesmo?`)) return
    setError(''); setBusy(true)
    const assessment: Assessment = { ...draft(), circumferences, custom }
    const saved = await onSave({
      id: makeId(), patientId: patient.id, date, weight, notes, assessment,
      waist: circumferences.waist ?? '', hip: circumferences.hip ?? '', chest: circumferences.chest ?? '', arm: circumferences.armRelaxedR ?? '', thigh: circumferences.thighMidR ?? '',
    })
    setBusy(false)
    if (saved) onCancel()
  }

  const text = (label: string, value: string, onChange: (value: string) => void, extra: Record<string, unknown> = {}) =>
    <label>{label}<input {...extra} value={value} onChange={(event) => onChange(event.target.value)} /></label>

  return <form className="stack assessment-form" onSubmit={submit}>
    <fieldset className="panel"><legend>Identificação</legend>
      <div className="tracking-fields">
        {text('Data', date, setDate, { type: 'date', required: true })}
        {text('Profissional responsável (opcional)', data.professional, (v) => set('professional', v), { placeholder: 'Seu nome' })}
        {text('Equipamento utilizado', data.equipment, (v) => set('equipment', v), { placeholder: 'Ex.: adipômetro, balança' })}
      </div>
    </fieldset>

    <fieldset className="panel"><legend>Medidas básicas</legend>
      <div className="tracking-fields">
        {text('Peso (kg)', weight, setWeight, decimal)}
        {text('Altura (cm)', data.height, (v) => set('height', v), { ...decimal, placeholder: estimated ? `Estimada: ${formatValue(estimated)}` : '' })}
        {text('Altura do joelho (cm)', data.kneeHeight ?? '', (v) => set('kneeHeight', v), decimal)}
        {text('Peso usual (kg)', data.usualWeight, (v) => set('usualWeight', v), decimal)}
        {text('Peso desejado (kg)', data.targetWeight, (v) => set('targetWeight', v), decimal)}
      </div>
    </fieldset>

    <details className="panel" open><summary>Circunferências e diâmetros (cm)</summary>
      <div className="measure-grid">{circumferenceSites.map((site) => <label key={site.id}>{site.label}<input {...decimal} value={data.circumferences[site.id] ?? ''} onChange={(event) => set('circumferences', { ...data.circumferences, [site.id]: event.target.value })} /></label>)}</div>
      <h4>Medidas personalizadas</h4>
      {data.custom.map((item, index) => {
        const update = (patch: Partial<typeof item>) => set('custom', data.custom.map((other, i) => i === index ? { ...other, ...patch } : other))
        return <div className="custom-row" key={index}>
          {text('Nome', item.label, (v) => update({ label: v }), { placeholder: 'Ex.: diâmetro do joelho' })}
          {text('Valor', item.value, (v) => update({ value: v }), decimal)}
          <label>Unidade<select value={item.unit} onChange={(event) => update({ unit: event.target.value })}><option>cm</option><option>mm</option><option>kg</option><option>%</option></select></label>
          <button type="button" className="icon-action" aria-label={`Remover ${item.label || 'medida'}`} onClick={() => set('custom', data.custom.filter((_, i) => i !== index))}><Trash2 size={18} aria-hidden="true" /></button>
        </div>
      })}
      <button type="button" className="button button-secondary" onClick={() => set('custom', [...data.custom, { label: '', value: '', unit: 'cm' }])}><Plus size={17} aria-hidden="true" />Adicionar medida</button>
    </details>

    <fieldset className="panel"><legend>Dobras cutâneas</legend>
      <label>Protocolo<select value={data.protocolId} onChange={(event) => set('protocolId', event.target.value)}><option value="">Não medir dobras</option>{protocols.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {protocol && <>
        <p className="fine-print">{protocol.population}{sex && ` Válido de ${protocol.ages[sex][0]} a ${protocol.ages[sex][1]} anos.`}</p>
        {!sex && <p className="assessment-warning">Para aparecerem os pontos do protocolo, preencha o sexo e a data de nascimento no cadastro (Pacientes → abra a ficha → Editar). A equação depende deles.</p>}
        {sites.map(foldRow)}
        {result && !result.ok && sex && <p className="assessment-warning" role="status">{result.reason}</p>}
        <details className="references"><summary>Referências científicas</summary><ul>{protocol.references.map((item) => <li key={item}>{item}</li>)}</ul></details>
      </>}
      <details className="references" open={!protocol}><summary>{protocol ? 'Outras dobras' : 'Todas as dobras'}</summary>{otherSites.map(foldRow)}</details>
    </fieldset>

    <fieldset className="panel"><legend>Bioimpedância</legend>
      <div className="tracking-fields">{text('Gordura corporal (%)', data.bioimpedance ?? '', (v) => set('bioimpedance', v), decimal)}</div>
    </fieldset>

    {preview.length > 0 && <section className="panel assessment-detail preview" aria-live="polite"><h3>Resultados automáticos</h3><ReportGroups groups={preview} /></section>}

    <label className="panel">Observações<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    {error && <p className="assessment-warning" role="alert">{error}</p>}
    <div className="actions"><button className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar avaliação'}</button><button type="button" className="button button-secondary" onClick={onCancel}>Cancelar</button></div>
  </form>
}
