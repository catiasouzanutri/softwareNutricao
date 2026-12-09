import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { localToday, makeId } from '../storage'
import type { Assessment, MeasurementEntry, Patient } from '../types'
import { ageOn, bmi, composition, heightInCm, parseNumber, ratio, siteMean } from './calculations'
import { byDate, circumferenceSites, formatValue, signed } from './metrics'
import { findProtocol, protocols, skinfoldSites } from './protocols'

interface Props {
  patient: Patient
  previous: MeasurementEntry[]
  onSave: (entry: MeasurementEntry) => Promise<boolean>
  onCancel: () => void
}

const decimal = { inputMode: 'decimal', pattern: '[0-9]+([.,][0-9]+)?', title: 'Use números, como 67,5' } as const

export function AssessmentForm({ patient, previous, onSave, onCancel }: Props) {
  const last = byDate(previous).slice(-1)[0]
  const lastFull = byDate(previous).filter((item) => item.assessment).slice(-1)[0]?.assessment
  const [date, setDate] = useState(localToday())
  const [weight, setWeight] = useState('')
  const [notes, setNotes] = useState('')
  const [data, setData] = useState<Assessment>({
    professional: lastFull?.professional ?? '', equipment: lastFull?.equipment ?? '', height: lastFull?.height ?? '', usualWeight: lastFull?.usualWeight ?? '', targetWeight: lastFull?.targetWeight ?? '',
    circumferences: {}, custom: [], protocolId: lastFull?.protocolId ?? '', skinfolds: {}, composition: null,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof Assessment>(key: K, value: Assessment[K]) => setData((current) => ({ ...current, [key]: value }))

  const kg = parseNumber(weight)
  const height = heightInCm(data.height)
  const age = ageOn(patient.birthDate, date)
  const protocol = findProtocol(data.protocolId)
  const sex = patient.sex === 'female' || patient.sex === 'male' ? patient.sex : null
  const sites = protocol && sex ? protocol.sites(sex) : []
  const result = protocol ? composition({ protocolId: protocol.id, sex: patient.sex, age, weight: kg, skinfolds: data.skinfolds }) : null
  const imc = bmi(kg, height)
  const waist = parseNumber(data.circumferences.waist)
  const whr = ratio(waist, parseNumber(data.circumferences.hip))
  const whtr = ratio(waist, height)
  const usual = parseNumber(data.usualWeight)
  const target = parseNumber(data.targetWeight)
  const lastWeight = parseNumber(last?.weight)
  const change = (from: number) => `${signed(Math.round((kg! - from) * 10) / 10, 'kg')} (${signed(Math.round((kg! - from) / from * 1000) / 10, '').trim()}%)`

  function setReading(site: string, index: number, value: string) {
    setData((current) => {
      const readings = [...(current.skinfolds[site] ?? ['', '', ''])]
      readings[index] = value
      return { ...current, skinfolds: { ...current.skinfolds, [site]: readings } }
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    // Só ficam guardadas as dobras do protocolo escolhido.
    const skinfolds = Object.fromEntries(sites.flatMap((site) => data.skinfolds[site]?.some(Boolean) ? [[site, data.skinfolds[site].filter(Boolean)]] : []))
    const circumferences = Object.fromEntries(Object.entries(data.circumferences).filter(([, value]) => value.trim()))
    const custom = data.custom.filter((item) => item.label.trim() && item.value.trim())
    if (!kg && !Object.keys(circumferences).length && !custom.length && !Object.keys(skinfolds).length) { setError('Preencha ao menos uma medida.'); return }
    if (Object.keys(skinfolds).length && result && !result.ok && !window.confirm(`O percentual de gordura não será calculado. ${result.reason}\n\nSalvar assim mesmo?`)) return
    setError(''); setBusy(true)
    const assessment: Assessment = { ...data, circumferences, custom, skinfolds, composition: result?.ok ? result.value : null }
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
        {text('Profissional responsável', data.professional, (v) => set('professional', v), { required: true, placeholder: 'Nome e CRN' })}
        {text('Equipamento utilizado', data.equipment, (v) => set('equipment', v), { placeholder: 'Ex.: adipômetro, balança' })}
      </div>
    </fieldset>

    <fieldset className="panel"><legend>Medidas básicas</legend>
      <div className="tracking-fields">
        {text('Peso (kg)', weight, setWeight, decimal)}
        {text('Altura (cm)', data.height, (v) => set('height', v), decimal)}
        {text('Peso habitual (kg)', data.usualWeight, (v) => set('usualWeight', v), decimal)}
        {text('Peso desejado (kg)', data.targetWeight, (v) => set('targetWeight', v), decimal)}
      </div>
      <dl className="result-list" aria-live="polite">
        <div><dt>IMC</dt><dd>{imc ? `${formatValue(imc)} kg/m²` : '—'}</dd></div>
        {kg && lastWeight ? <div><dt>Desde a última avaliação</dt><dd>{change(lastWeight)}</dd></div> : null}
        {kg && usual ? <div><dt>Sobre o peso habitual</dt><dd>{change(usual)}</dd></div> : null}
        {kg && target ? <div><dt>Para o peso desejado</dt><dd>{signed(Math.round((target - kg) * 10) / 10, 'kg')}</dd></div> : null}
      </dl>
    </fieldset>

    <details className="panel" open><summary>Circunferências (cm)</summary>
      <div className="measure-grid">{circumferenceSites.map((site) => <label key={site.id}>{site.label}<input {...decimal} value={data.circumferences[site.id] ?? ''} onChange={(event) => set('circumferences', { ...data.circumferences, [site.id]: event.target.value })} /></label>)}</div>
      <dl className="result-list" aria-live="polite">
        <div><dt>Cintura/quadril</dt><dd>{whr ? formatValue(whr) : '—'}</dd></div>
        <div><dt>Cintura/estatura</dt><dd>{whtr ? formatValue(whtr) : '—'}</dd></div>
      </dl>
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
        {!sex && <p className="assessment-warning">Para aparecerem os pontos das dobras, preencha o sexo e a data de nascimento no cadastro (Pacientes → abra a ficha → Editar). A equação depende deles.</p>}
        {sites.map((site) => {
          const mean = siteMean(data.skinfolds[site])
          return <div className="fold-row" key={site}>
            <div><strong>{skinfoldSites[site].label}</strong><small>{skinfoldSites[site].how}</small></div>
            {[0, 1, 2].map((index) => <label key={index}>{index + 1}ª (mm){index === 2 && <span className="visually-hidden"> opcional</span>}<input {...decimal} aria-label={`${skinfoldSites[site].label}, ${index + 1}ª aferição em mm`} value={data.skinfolds[site]?.[index] ?? ''} onChange={(event) => setReading(site, index, event.target.value)} /></label>)}
            <output>Média<strong>{mean === null ? '—' : formatValue(Math.round(mean * 10) / 10)}</strong></output>
          </div>
        })}
        {result && (result.ok
          ? <dl className="result-list highlight" aria-live="polite">
              <div><dt>Soma das dobras</dt><dd>{formatValue(result.value.skinfoldSum)} mm</dd></div>
              <div><dt>Gordura corporal</dt><dd>{formatValue(result.value.bodyFat)}%</dd></div>
              <div><dt>Massa gorda</dt><dd>{result.value.fatMass === null ? 'Informe o peso' : `${formatValue(result.value.fatMass)} kg`}</dd></div>
              <div><dt>Massa livre de gordura</dt><dd>{result.value.leanMass === null ? 'Informe o peso' : `${formatValue(result.value.leanMass)} kg`}</dd></div>
            </dl>
          : sex && <p className="assessment-warning" role="status">{result.reason}</p>)}
        <details className="references"><summary>Referências científicas</summary><ul>{protocol.references.map((item) => <li key={item}>{item}</li>)}</ul></details>
      </>}
    </fieldset>

    <label className="panel">Observações<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    {error && <p className="assessment-warning" role="alert">{error}</p>}
    <div className="actions"><button className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar avaliação'}</button><button type="button" className="button button-secondary" onClick={onCancel}>Cancelar</button></div>
  </form>
}
