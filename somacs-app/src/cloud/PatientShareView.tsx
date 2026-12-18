import { useEffect, useState } from 'react'
import { AssessmentCard } from '../anthropometry/AssessmentCard'
import { AssessmentOverview } from '../anthropometry/AssessmentOverview'
import { byDate } from '../anthropometry/metrics'
import { BrandMark } from '../components/NutriPulseShell'
import { PatientView } from '../components/PatientView'
import { productName } from '../branding'
import { readShare } from './cloudStore'
import { PATIENT_KEY, PATIENT_PAGE } from './patientLink'
import type { SharePayload } from './sharePayload'
import '../nutripulse.css'
import '../App.css'
import '../theme.css'
import '../anthropometry/assessment.css'
import './cloud.css'

const CACHE_KEY = 'bozzfit-dados-paciente'

/** Tela do paciente: abre pelo link, sem login e sem nada para editar. */
export function PatientShareView({ token }: { token: string }) {
  const [payload, setPayload] = useState<SharePayload | null | undefined>(undefined)
  const [offline, setOffline] = useState(false)

  // O endereço sempre leva o código: é ele que o ícone do celular guarda.
  useEffect(() => { window.history.replaceState(null, '', `${PATIENT_PAGE}#p=${token}`) }, [token])

  useEffect(() => {
    let active = true
    readShare(token).then((result) => {
      if (!active) return
      setPayload(result)
      // O aparelho da nutricionista não vira aparelho de paciente ao conferir um link.
      if (result && !localStorage.getItem('bozzfit-sync')) { localStorage.setItem(PATIENT_KEY, token); localStorage.setItem(CACHE_KEY, JSON.stringify(result)) }
      else if (!result) { localStorage.removeItem(PATIENT_KEY); localStorage.removeItem(CACHE_KEY) }
    }).catch(() => {
      if (!active) return
      setOffline(true)
      const cached = localStorage.getItem(PATIENT_KEY) === token ? localStorage.getItem(CACHE_KEY) : null
      setPayload(cached ? JSON.parse(cached) as SharePayload : null)
    })
    return () => { active = false }
  }, [token])

  return <main className="share-page">
    <header><BrandMark /><strong>{productName}</strong></header>
    {payload === undefined && <p>Carregando…</p>}
    {payload === null && <div className="empty-panel"><p>{offline ? 'Sem conexão. Tente de novo em instantes.' : 'Este link não está mais ativo. Peça um novo ao seu nutricionista.'}</p></div>}
    {payload && <div className="stack">
      <h1>Olá, {payload.patient.name}</h1>
      <p className="fine-print">Para ter um ícone no celular: no iPhone, toque em Compartilhar → Adicionar à Tela de Início. No Android, nos três pontinhos → Adicionar à tela inicial.</p>
      {offline && <p className="assessment-warning">Sem conexão: mostrando os últimos dados vistos neste aparelho.</p>}
      {payload.measurements.length > 0 && <>
        <h2>Minha avaliação física</h2>
        <AssessmentOverview entries={payload.measurements} />
        {[...byDate(payload.measurements)].reverse().map((entry) => <AssessmentCard key={entry.id} entry={entry} patient={payload.patient} />)}
      </>}
      <h2>Minha dieta</h2>
      <PatientView patient={payload.patient} versions={payload.versions} onPrint={() => window.print()} />
    </div>}
  </main>
}
