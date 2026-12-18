import { Fragment, useState } from 'react'
import { PatientView } from './PatientView'
import { formatDate, totalsForFoods } from '../storage'
import { Plate } from './Plate'
import type { Patient, PlanVersion } from '../types'

interface Props { versions: PlanVersion[]; patients: Patient[]; onDuplicate: (version: PlanVersion) => void }

export function HistoryPanel({ versions, patients, onDuplicate }: Props) {
  const ordered = [...versions].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  // Sem escolha da usuária, fica aberta a versão mais recente (inclusive depois de salvar outra).
  const [chosen, setChosen] = useState<string | null | undefined>(undefined)
  const openId = chosen === undefined ? ordered[0]?.id : chosen
  const patientName = (id: string) => patients.find((patient) => patient.id === id)?.name ?? 'Paciente removido'
  if (ordered.length === 0) return <div className="empty-panel"><h2>Nenhuma versão salva</h2><p>Quando você salvar um plano, ele aparece aqui com a data e o número da versão.</p></div>
  return <div className="history-list">{ordered.map((version) => {
    const foods = version.meals.reduce((total, meal) => total + meal.foods.length, 0)
    const patient = patients.find((item) => item.id === version.patientId)
    const open = openId === version.id
    return <Fragment key={version.id}><article className="history-card">
      <Plate totals={totalsForFoods(version.meals.flatMap((meal) => meal.foods))} />
      <div><h2>{version.name}</h2><p>{patientName(version.patientId)}, versão {version.versionNumber}</p><p>{formatDate(version.savedAt)}. {version.meals.length} {version.meals.length === 1 ? 'refeição' : 'refeições'} e {foods} {foods === 1 ? 'alimento' : 'alimentos'}.</p></div>
      <div className="actions">
        {patient && <button className="button button-primary" aria-expanded={open} onClick={() => setChosen(open ? null : version.id)}>{open ? 'Fechar' : 'Ver dieta'}</button>}
        <button className="button button-secondary" onClick={() => onDuplicate(version)}>Duplicar para editar</button>
      </div>
    </article>
    {open && patient && <PatientView patient={patient} versions={[version]} onPrint={() => window.print()} />}
    </Fragment>
  })}</div>
}
