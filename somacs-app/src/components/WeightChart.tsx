import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber } from '../storage'
import type { MeasurementEntry } from '../types'

const shortDate = (date: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(`${date}T12:00:00`))

/** Só aparece quando há dois pesos válidos para comparar. */
export function WeightChart({ measurements }: { measurements: MeasurementEntry[] }) {
  const points = measurements
    .map((item) => ({ id: item.id, date: item.date, weight: Number(item.weight.replace(',', '.')) }))
    .filter((item) => Number.isFinite(item.weight) && item.weight > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (points.length < 2) return null
  return <figure className="weight-chart">
    <figcaption>Peso registrado, em kg</figcaption>
    <div><ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 12, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid stroke="#e1e8e4" vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} axisLine={false} tickLine={false} tick={{ fill: '#5b6b64', fontSize: 13 }} dy={6} />
        <YAxis allowDecimals={false} domain={[(min: number) => Math.floor(min - .5), (max: number) => Math.ceil(max + .5)]} tickFormatter={(value: number) => formatNumber(value)} axisLine={false} tickLine={false} tick={{ fill: '#5b6b64', fontSize: 13 }} />
        <Tooltip labelFormatter={(label) => shortDate(String(label))} formatter={(value) => [`${formatNumber(Number(value))} kg`, 'Peso']} contentStyle={{ border: 0, borderRadius: 12, background: '#1c2a24', color: '#fff', fontSize: 14 }} itemStyle={{ color: '#fff' }} />
        <Line type="monotone" dataKey="weight" stroke="#1c2a24" strokeWidth={2.5} dot={{ r: 5, fill: '#7fc4a3', stroke: '#1c2a24', strokeWidth: 2 }} activeDot={{ r: 7, fill: '#7fc4a3', stroke: '#1c2a24', strokeWidth: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer></div>
  </figure>
}
