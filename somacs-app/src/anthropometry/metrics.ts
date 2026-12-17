import type { MeasurementEntry } from '../types'
import { bmi, heightInCm, parseNumber, ratio, siteMean } from './calculations.ts'
import { skinfoldSites } from './protocols.ts'

const pair = (id: string, label: string) => [{ id: `${id}R`, label: `${label} direito` }, { id: `${id}L`, label: `${label} esquerdo` }]
const pairF = (id: string, label: string) => [{ id: `${id}R`, label: `${label} direita` }, { id: `${id}L`, label: `${label} esquerda` }]

export const circumferenceSites = [
  { id: 'neck', label: 'Pescoço' }, { id: 'shoulders', label: 'Ombros' }, { id: 'chest', label: 'Tórax' }, { id: 'waist', label: 'Cintura' }, { id: 'abdomen', label: 'Abdômen' }, { id: 'hip', label: 'Quadril' },
  ...pair('armRelaxed', 'Braço relaxado'), ...pair('armFlexed', 'Braço contraído'), ...pair('forearm', 'Antebraço'), ...pair('wrist', 'Punho'),
  ...pairF('thighProximal', 'Coxa proximal'), ...pairF('thighMid', 'Coxa medial'), ...pairF('thighDistal', 'Coxa distal'), ...pairF('calf', 'Panturrilha'), ...pair('ankle', 'Tornozelo'),
  { id: 'diamWrist', label: 'Diâmetro do punho (biestiloide)' }, { id: 'diamElbow', label: 'Diâmetro do cotovelo (úmero)' }, { id: 'diamKnee', label: 'Diâmetro do joelho (fêmur)' },
]

/** Registros antigos têm só um braço e uma coxa, sem lado: aparecem à direita. */
const legacy: Record<string, 'waist' | 'hip' | 'chest' | 'arm' | 'thigh'> = { waist: 'waist', hip: 'hip', chest: 'chest', armRelaxedR: 'arm', thighMidR: 'thigh' }

export const circumference = (entry: MeasurementEntry, id: string) => parseNumber(entry.assessment ? entry.assessment.circumferences[id] : legacy[id] ? entry[legacy[id]] : '')

export type MetricGroup = 'basic' | 'composition' | 'circumference' | 'skinfold'
export interface Metric { id: string; label: string; unit: string; group: MetricGroup; get: (entry: MeasurementEntry) => number | null }

const weightOf = (entry: MeasurementEntry) => parseNumber(entry.weight)
const heightOf = (entry: MeasurementEntry) => heightInCm(entry.assessment?.height ?? '')

const fixedMetrics: Metric[] = [
  { id: 'weight', label: 'Peso', unit: 'kg', group: 'basic', get: weightOf },
  { id: 'bmi', label: 'IMC', unit: 'kg/m²', group: 'basic', get: (e) => bmi(weightOf(e), heightOf(e)) },
  { id: 'whr', label: 'Relação cintura/quadril', unit: '', group: 'basic', get: (e) => ratio(circumference(e, 'waist'), circumference(e, 'hip')) },
  { id: 'whtr', label: 'Relação cintura/estatura', unit: '', group: 'basic', get: (e) => ratio(circumference(e, 'waist'), heightOf(e)) },
  { id: 'bodyFat', label: 'Percentual de gordura', unit: '%', group: 'composition', get: (e) => e.assessment?.composition?.bodyFat ?? null },
  { id: 'fatMass', label: 'Massa gorda', unit: 'kg', group: 'composition', get: (e) => e.assessment?.composition?.fatMass ?? null },
  { id: 'leanMass', label: 'Massa livre de gordura', unit: 'kg', group: 'composition', get: (e) => e.assessment?.composition?.leanMass ?? null },
  { id: 'skinfoldSum', label: 'Soma das dobras', unit: 'mm', group: 'skinfold', get: (e) => e.assessment?.composition?.skinfoldSum ?? null },
]

/** Todas as medidas que aparecem em pelo menos uma das avaliações. */
export function metricsFor(entries: MeasurementEntry[]): Metric[] {
  const custom = new Map<string, { label: string; unit: string }>()
  entries.forEach((entry) => entry.assessment?.custom.forEach((item) => custom.set(`${item.label.trim().toLowerCase()}|${item.unit}`, item)))
  const all: Metric[] = [
    ...fixedMetrics,
    ...circumferenceSites.map((site): Metric => ({ id: site.id, label: site.label, unit: 'cm', group: 'circumference', get: (e) => circumference(e, site.id) })),
    ...[...custom].map(([key, item]): Metric => ({ id: `custom:${key}`, label: item.label, unit: item.unit, group: 'circumference', get: (e) => parseNumber(e.assessment?.custom.find((other) => `${other.label.trim().toLowerCase()}|${other.unit}` === key)?.value) })),
    ...Object.entries(skinfoldSites).map(([id, site]): Metric => ({ id: `fold:${id}`, label: `Dobra ${site.label.charAt(0).toLowerCase()}${site.label.slice(1)}`, unit: 'mm', group: 'skinfold', get: (e) => { const mean = siteMean(e.assessment?.skinfolds[id]); return mean === null ? null : Math.round(mean * 10) / 10 } })),
  ]
  return all.filter((metric) => entries.some((entry) => metric.get(entry) !== null))
}

/** Gordura e massas vêm de equações: só se compara o que saiu do mesmo protocolo. */
export const needsSameProtocol = (metric: Metric) => metric.group === 'composition' || metric.id === 'skinfoldSum'
export function comparable(metric: Metric, a: MeasurementEntry, b: MeasurementEntry) {
  return !needsSameProtocol(metric) || a.assessment?.composition?.protocolId === b.assessment?.composition?.protocolId
}
export function difference(metric: Metric, from: MeasurementEntry | undefined, to: MeasurementEntry) {
  if (!from || from.id === to.id || !comparable(metric, from, to)) return null
  const a = metric.get(from); const b = metric.get(to)
  return a === null || b === null ? null : Math.round((b - a) * 100) / 100
}
export const formatValue = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const withUnit = (value: number, unit: string) => `${formatValue(value)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`
export const signed = (value: number, unit: string) => `${value > 0 ? '+' : ''}${withUnit(value, unit === '%' ? 'p.p.' : unit)}`
export const byDate = (entries: MeasurementEntry[]) => [...entries].sort((a, b) => a.date.localeCompare(b.date))
