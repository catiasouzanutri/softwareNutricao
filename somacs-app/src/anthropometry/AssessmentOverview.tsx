import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dayLabel } from '../patients/model'
import type { MeasurementEntry } from '../types'
import { byDate, formatValue, metricsFor, withUnit } from './metrics'

const chartChoices = ['weight', 'bodyFat', 'leanMass', 'fatMass', 'bmi', 'waist', 'abdomen', 'hip', 'skinfoldSum']

/** Resumo em gráfico: composição da última avaliação e evolução de uma medida. */
export function AssessmentOverview({ entries }: { entries: MeasurementEntry[] }) {
  const ordered = byDate(entries)
  const metrics = metricsFor(ordered).filter((metric) => chartChoices.includes(metric.id)).sort((a, b) => chartChoices.indexOf(a.id) - chartChoices.indexOf(b.id))
  const [chosen, setChosen] = useState('weight')
  const metric = metrics.find((item) => item.id === chosen) ?? metrics[0]
  const latest = [...ordered].reverse().find((entry) => entry.assessment?.composition)
  const composition = latest?.assessment?.composition
  // Gordura e massas só entram na mesma linha quando vêm do mesmo protocolo.
  const sameProtocol = metric && (metric.group === 'composition' || metric.id === 'skinfoldSum')
  const points = metric ? ordered.flatMap((entry) => {
    const value = metric.get(entry)
    if (value === null || (sameProtocol && entry.assessment?.composition?.protocolId !== composition?.protocolId)) return []
    return [{ date: dayLabel(entry.date), value }]
  }) : []

  return <div className="overview-grid" data-single={!composition || !metric || undefined}>
    {latest && composition && <figure className="panel composition-chart">
      <figcaption>Composição corporal<small>{dayLabel(latest.date)}</small></figcaption>
      <div className="donut" style={{ background: `conic-gradient(var(--fat) 0 ${composition.bodyFat}%, var(--couve) ${composition.bodyFat}% 100%)` }} role="img" aria-label={`${formatValue(composition.bodyFat)}% de gordura`}>
        <span><strong>{formatValue(composition.bodyFat)}%</strong>gordura</span>
      </div>
      <ul>
        <li><i style={{ background: 'var(--fat)' }} />Massa gorda<strong>{composition.fatMass === null ? '—' : withUnit(composition.fatMass, 'kg')}</strong></li>
        <li><i style={{ background: 'var(--couve)' }} />Massa magra<strong>{composition.leanMass === null ? '—' : withUnit(composition.leanMass, 'kg')}</strong></li>
      </ul>
    </figure>}
    {metric && <figure className="panel metric-chart">
      <figcaption>Evolução<select aria-label="Medida do gráfico" value={metric.id} onChange={(event) => setChosen(event.target.value)}>{metrics.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></figcaption>
      <div>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 16, bottom: 4, left: -16 }}>
            <CartesianGrid stroke="#e1e8e4" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(0, 5)} padding={{ left: 20, right: 20 }} axisLine={false} tickLine={false} tick={{ fill: '#5b6b64', fontSize: 13 }} dy={6} />
            <YAxis domain={[(min: number) => Math.floor(min * .95), (max: number) => Math.ceil(max * 1.05)]} tickFormatter={(value: number) => formatValue(value)} axisLine={false} tickLine={false} tick={{ fill: '#5b6b64', fontSize: 13 }} />
            <Tooltip formatter={(value) => [withUnit(Number(value), metric.unit), metric.label]} contentStyle={{ border: 0, borderRadius: 12, background: '#1c2a24', color: '#fff', fontSize: 14 }} itemStyle={{ color: '#fff' }} />
            <Line type="monotone" dataKey="value" stroke="#197a53" strokeWidth={3} dot={{ r: 5, fill: '#fff', stroke: '#197a53', strokeWidth: 3 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {points.length === 1 && <p>{withUnit(points[0].value, metric.unit)} em {points[0].date}. A linha aparece a partir da segunda avaliação.</p>}
    </figure>}
  </div>
}
