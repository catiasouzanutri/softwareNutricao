import { useState } from 'react'
import { Download } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dayLabel } from '../patients/model'
import type { MeasurementEntry, Patient } from '../types'
import { byDate, difference, formatValue, metricsFor, needsSameProtocol, signed, withUnit, type Metric } from './metrics'
import './assessment.css'

interface Props {
  patient: Patient
  entries: MeasurementEntry[]
  onExport: (selection: Selection) => void
}
export interface Selection { first: MeasurementEntry; previous?: MeasurementEntry; current: MeasurementEntry; range: MeasurementEntry[] }

const label = (entry: MeasurementEntry, all: MeasurementEntry[]) => {
  const same = all.filter((item) => item.date === entry.date)
  return `${dayLabel(entry.date)}${same.length > 1 ? ` (${same.indexOf(entry) + 1}ª do dia)` : ''}`
}

export function AssessmentEvolution({ patient, entries, onExport }: Props) {
  const ordered = byDate(entries)
  const [firstId, setFirstId] = useState('')
  const [previousId, setPreviousId] = useState('')
  const [currentId, setCurrentId] = useState('')
  if (!ordered.length) return <section className="stack"><div className="file-section-heading"><h3>Evolução</h3></div><div className="empty-panel"><p>Os gráficos aparecem depois da primeira avaliação.</p></div></section>

  const current = ordered.find((item) => item.id === currentId) ?? ordered[ordered.length - 1]
  const before = ordered.slice(0, ordered.indexOf(current))
  const first = before.find((item) => item.id === firstId) ?? before[0] ?? current
  const previous = before.find((item) => item.id === previousId) ?? before[before.length - 1]
  const range = ordered.slice(ordered.indexOf(first), ordered.indexOf(current) + 1)
  const metrics = metricsFor([first, ...(previous ? [previous] : []), current])
  const all = metricsFor(range)
  const protocol = current.assessment?.composition?.protocolId
  const mixed = range.some((item) => item.assessment?.composition && item.assessment.composition.protocolId !== protocol)
  const select = (title: string, value: string, options: MeasurementEntry[], onChange: (id: string) => void) =>
    <label>{title}<select value={value} disabled={!options.length} onChange={(event) => onChange(event.target.value)}>{options.length ? options.map((item) => <option key={item.id} value={item.id}>{label(item, ordered)}</option>) : <option value="">Não há</option>}</select></label>
  const cell = (metric: Metric, entry: MeasurementEntry | undefined) => {
    const value = entry ? metric.get(entry) : null
    return value === null ? '—' : <>{withUnit(value, metric.unit)}{needsSameProtocol(metric) && <small>{entry!.assessment?.composition?.protocolName}</small>}</>
  }
  const change = (metric: Metric, from: MeasurementEntry | undefined) => { const value = difference(metric, from, current); return value === null ? '—' : signed(value, metric.unit) }

  return <section className="stack">
    <div className="file-section-heading"><h3>Evolução</h3><button className="button button-primary" onClick={() => onExport({ first, previous, current, range })}><Download size={17} aria-hidden="true" />Relatório em PDF</button></div>
    <div className="panel compare-selects">
      {select('Primeira avaliação', first.id, before.length ? before : [current], setFirstId)}
      {select('Avaliação anterior', previous?.id ?? '', before, setPreviousId)}
      {select('Avaliação atual', current.id, ordered, (id) => { setCurrentId(id); setFirstId(''); setPreviousId('') })}
    </div>
    {mixed && <p className="assessment-warning">Há avaliações com protocolos diferentes. Gordura e massas só são comparadas com as do mesmo protocolo da avaliação atual.</p>}

    <div className="chart-grid">
      <Chart title="Peso" metrics={all.filter((m) => m.id === 'weight')} entries={range} />
      <Chart title="Circunferências" metrics={all.filter((m) => m.group === 'circumference')} entries={range} preferred="waist" />
      <Chart title="Dobras" metrics={all.filter((m) => m.group === 'skinfold' && m.id !== 'skinfoldSum')} entries={range} />
      {['bodyFat', 'fatMass', 'leanMass'].map((id) => <Chart key={id} title={{ bodyFat: 'Percentual de gordura', fatMass: 'Massa gorda', leanMass: 'Massa livre de gordura' }[id]!} metrics={all.filter((m) => m.id === id)} entries={range.filter((item) => item.assessment?.composition?.protocolId === protocol)} />)}
    </div>

    <div className="panel"><h4>Comparação de {patient.name}</h4>
      {metrics.length === 0 ? <p>Nenhuma medida preenchida nas avaliações escolhidas.</p> : <div className="table-scroll"><table className="evolution-table compare-table">
        <thead><tr><th>Medida</th><th>Primeira<small>{dayLabel(first.date)}</small></th><th>Anterior<small>{previous ? dayLabel(previous.date) : '—'}</small></th><th>Atual<small>{dayLabel(current.date)}</small></th><th>Desde a anterior</th><th>Desde a primeira</th></tr></thead>
        <tbody>{metrics.map((metric) => <tr key={metric.id}><th>{metric.label}</th><td>{cell(metric, first)}</td><td>{cell(metric, previous)}</td><td>{cell(metric, current)}</td><td>{change(metric, previous)}</td><td>{change(metric, first)}</td></tr>)}</tbody>
      </table></div>}
    </div>
  </section>
}

function Chart({ title, metrics, entries, preferred }: { title: string; metrics: Metric[]; entries: MeasurementEntry[]; preferred?: string }) {
  const [chosen, setChosen] = useState('')
  const metric = metrics.find((m) => m.id === chosen) ?? metrics.find((m) => m.id === preferred) ?? metrics[0]
  const points = metric ? entries.flatMap((entry) => { const value = metric.get(entry); return value === null ? [] : [{ date: dayLabel(entry.date), value }] }) : []
  return <figure className="panel metric-chart">
    <figcaption>{title}{metrics.length > 1 && <select aria-label={`Medida do gráfico de ${title.toLowerCase()}`} value={metric.id} onChange={(event) => setChosen(event.target.value)}>{metrics.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>}</figcaption>
    {points.length < 2 ? <p>{points.length ? `Só há um registro: ${withUnit(points[0].value, metric.unit)} em ${points[0].date}. O gráfico aparece com dois.` : 'Sem registros no período.'}</p> : <div>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <CartesianGrid stroke="#dce5d3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(0, 5)} axisLine={false} tickLine={false} tick={{ fill: '#586750', fontSize: 13 }} dy={6} />
          <YAxis domain={[(min: number) => Math.floor(min * .98), (max: number) => Math.ceil(max * 1.02)]} tickFormatter={(value: number) => formatValue(value)} axisLine={false} tickLine={false} tick={{ fill: '#586750', fontSize: 13 }} />
          <Tooltip formatter={(value) => [withUnit(Number(value), metric.unit), metric.label]} contentStyle={{ border: 0, borderRadius: 12, background: '#26361f', color: '#fff', fontSize: 14 }} itemStyle={{ color: '#fff' }} />
          <Line type="monotone" dataKey="value" stroke="#26361f" strokeWidth={2.5} dot={{ r: 4.5, fill: '#a9c48f', stroke: '#26361f', strokeWidth: 2 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>}
  </figure>
}
