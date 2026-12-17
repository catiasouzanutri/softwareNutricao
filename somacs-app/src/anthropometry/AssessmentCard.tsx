import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { dayLabel } from '../patients/model'
import type { MeasurementEntry, Patient } from '../types'
import { heightInCm } from './calculations'
import { metricsFor, withUnit, type Metric } from './metrics'
import { report } from './report'
import { ReportGroups } from './ReportGroups'

/** Uma avaliação fechada mostra só o principal; aberta, separa medidas e dobras cutâneas. */
interface Props {
  entry: MeasurementEntry
  patient: Patient
  /** Sem estas ações o cartão é só de leitura, como o paciente vê. */
  onRemove?: () => void
  onShare?: () => void
}

export function AssessmentCard({ entry, patient, onRemove, onShare }: Props) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'results' | 'measures' | 'caliper'>('results')
  const data = entry.assessment
  const metrics = metricsFor([entry])
  const group = (name: Metric['group']) => metrics.filter((metric) => metric.group === name)
  const value = (id: string) => { const metric = metrics.find((item) => item.id === id); const result = metric?.get(entry); return metric && result != null ? withUnit(result, metric.unit) : null }
  const height = heightInCm(data?.height ?? '')
  const basic = [...group('basic').map((metric) => [metric.label, value(metric.id)!]), ...(height ? [['Altura', withUnit(height, 'cm')]] : [])]
  const circumferences = group('circumference').map((metric) => [metric.label, value(metric.id)!])
  const results = [...group('composition'), ...group('skinfold').filter((metric) => metric.id === 'skinfoldSum')].map((metric) => [metric.label, value(metric.id)!])
  const folds = group('skinfold').filter((metric) => metric.id !== 'skinfoldSum').map((metric) => { const name = metric.label.replace(/^Dobra /, ''); return [name.charAt(0).toLocaleUpperCase('pt-BR') + name.slice(1), value(metric.id)!] })
  const summary = [value('weight'), value('bmi') && `IMC ${value('bmi')!.replace(' kg/m²', '')}`, value('bodyFat') && `${value('bodyFat')} de gordura`].filter(Boolean).join(' · ')

  const list = (title: string, rows: string[][]) => rows.length > 0 && <div><h4>{title}</h4><dl>{rows.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl></div>

  return <article className="panel assessment-card">
    <button type="button" className="assessment-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>{dayLabel(entry.date)}</strong><small>{summary || 'Toque para ver as medidas'}</small></span>
      <span className="assessment-more">{open ? 'Fechar' : 'Ver medidas'}<ChevronDown size={18} aria-hidden="true" /></span>
    </button>
    {open && <div className="assessment-detail">
      <div className="section-tabs" role="group" aria-label="Dados da avaliação">
        <button type="button" aria-pressed={tab === 'results'} onClick={() => setTab('results')}>Resultados</button>
        <button type="button" aria-pressed={tab === 'measures'} onClick={() => setTab('measures')}>Medidas</button>
        <button type="button" aria-pressed={tab === 'caliper'} onClick={() => setTab('caliper')}>Dobras cutâneas</button>
      </div>
      {tab === 'results' && <ReportGroups groups={report(entry, patient)} />}
      {tab === 'measures' && <>
        {list('Peso e índices', basic)}
        {list('Circunferências', circumferences)}
        {!basic.length && !circumferences.length && <p>Nenhuma medida nesta avaliação.</p>}
      </>}
      {tab === 'caliper' && <>
        {(data?.composition || data?.equipment) && <p className="fine-print">{[data.composition?.protocolName, data.equipment].filter(Boolean).join(' · ')}</p>}
        {list('Resultado', results)}
        {list('Medida de cada dobra', folds)}
        {!results.length && !folds.length && <p>Nenhuma dobra registrada nesta avaliação.</p>}
      </>}
      {data?.professional && <p className="fine-print">Profissional responsável: {data.professional}</p>}
      {onRemove && entry.notes && <p className="fine-print">{entry.notes}</p>}
      {(onShare || onRemove) && <div className="actions">
        {onShare && <button type="button" className="button button-primary" onClick={onShare}>Enviar ao paciente (PDF)</button>}
        {onRemove && <button type="button" className="text-action" onClick={onRemove}>Remover avaliação</button>}
      </div>}
    </div>}
  </article>
}
