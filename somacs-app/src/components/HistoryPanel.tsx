import { formatDate } from '../storage'
import type { Patient, PlanVersion } from '../types'

interface Props { versions: PlanVersion[]; patients: Patient[]; onDuplicate: (version: PlanVersion) => void }

export function HistoryPanel({ versions, patients, onDuplicate }: Props) {
  const ordered = [...versions].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  const patientName = (id: string) => patients.find((patient) => patient.id === id)?.name ?? 'Paciente removido'
  return <section className="page-panel">
    <div className="page-heading"><div><p className="eyebrow">VERSÕES SALVAS</p><h1>Histórico</h1><p className="page-description">Cada salvamento fica guardado como uma nova versão.</p></div></div>
    {ordered.length === 0 ? <div className="empty-panel history-empty"><span className="empty-panel-mark">↻</span><strong>Nenhuma versão salva</strong><p>Quando salvar um plano, ele aparecerá aqui com a data e o número da versão.</p></div> : <div className="history-list">{ordered.map((version) => <article className="history-card" key={version.id}>
      <div className="history-card-heading"><div><p className="eyebrow">{patientName(version.patientId)}</p><h2>{version.name}</h2></div><span className="version-pill">VERSÃO {version.versionNumber}</span></div>
      <div className="history-meta"><span>{formatDate(version.savedAt)}</span><span>{version.meals.length} {version.meals.length === 1 ? 'refeição' : 'refeições'}</span><span>{version.meals.reduce((total, meal) => total + meal.foods.length, 0)} {version.meals.reduce((total, meal) => total + meal.foods.length, 0) === 1 ? 'alimento' : 'alimentos'}</span></div>
      <button className="button button-secondary" onClick={() => onDuplicate(version)}>Duplicar para editar</button>
    </article>)}</div>}
  </section>
}
