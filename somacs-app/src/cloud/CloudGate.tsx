import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import App from '../App'
import { BrandMark } from '../components/NutriPulseShell'
import { productName } from '../branding'
import { supabase } from '../lib/supabase'
import { createDefaultData, loadData, STORAGE_KEY } from '../storage'
import type { AppData } from '../types'
import type { CloudActions } from './actions'
import { listShared, loadRemote, removeShare, saveRemote, saveShare } from './cloudStore'
import { PATIENT_PAGE } from './patientLink'
import { sharePayload } from './sharePayload'
import { syncStep, type SyncMeta } from './syncPlan'
import './cloud.css'

const META_KEY = 'bozzfit-sync'
const BACKUP_KEY = 'bozzfit-antes-da-nuvem'
const LOCAL_ONLY_KEY = 'bozzfit-sem-nuvem'

const readMeta = (): SyncMeta | null => { try { return JSON.parse(localStorage.getItem(META_KEY) ?? 'null') as SyncMeta | null } catch { return null } }
const writeMeta = (meta: SyncMeta) => localStorage.setItem(META_KEY, JSON.stringify(meta))
const hasData = (data: AppData) => data.patients.length > 1 || data.versions.length > 0 || data.measurements.length > 0 || data.consultations.length > 0 || data.draft.meals.length > 0

export function CloudGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [localOnly, setLocalOnly] = useState(() => sessionStorage.getItem(LOCAL_ONLY_KEY) === '1')
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const userId = session?.user.id
  const synced = useRef('')
  const latest = useRef<AppData | null>(null)
  const saving = useRef(false)
  const online = useRef(false)
  // Versão que ESTA aba carregou. Não pode vir do aparelho, que é dividido entre as abas.
  const known = useRef(0)
  const [otherTab, setOtherTab] = useState(false)
  const shared = useRef(new Map<string, string>())

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => listener.subscription.unsubscribe()
  }, [])

  const flush = useCallback(async () => {
    if (saving.current || !online.current || !userId) return
    saving.current = true
    try {
      while (latest.current && JSON.stringify(latest.current) !== synced.current) {
        const data = latest.current
        const text = JSON.stringify(data)
        setStatus('Salvando na nuvem…')
        const version = await saveRemote(data, known.current || null)
        if (version === null) { online.current = false; setStatus('Outro aparelho salvou depois. Recarregue a página.'); return }
        synced.current = text
        known.current = version
        writeMeta({ userId, version, dirty: false })
        // O link do paciente acompanha o que foi salvo.
        for (const [patientId, sent] of shared.current) {
          const payload = sharePayload(data, patientId)
          if (payload && JSON.stringify(payload) !== sent) { await saveShare(payload); shared.current.set(patientId, JSON.stringify(payload)) }
        }
        setStatus('Salvo na nuvem')
      }
    } catch { setStatus('Sem conexão: salvo neste aparelho') }
    finally { saving.current = false }
  }, [userId])

  // Ao entrar, acerta quem tem os dados mais novos antes de abrir o app.
  useEffect(() => {
    if (!userId) return
    let active = true
    void (async () => {
      const local = loadData()
      const meta = readMeta()
      try {
        const remote = await loadRemote()
        const patientIds = remote ? await listShared() : []
        if (!active) return
        // Só entra quem já está cadastrado como nutricionista no banco. O paciente usa o link, sem conta.
        if (!remote) {
          setError('Esta conta não tem acesso ao Consultório. Se você é paciente, abra o link que recebeu.')
          await supabase!.auth.signOut({ scope: 'local' })
          return
        }
        let step = syncStep(meta, userId, remote.version, hasData(local), hasData(remote.data))
        if (step === 'ask') step = window.confirm('Já existem dados salvos na nuvem, diferentes dos deste aparelho.\n\nOK: usar os dados da nuvem.\nCancelar: enviar os deste aparelho para a nuvem.') ? 'pull' : 'push'
        // Guarda uma cópia do aparelho antes de qualquer troca.
        if (step === 'pull' && hasData(local)) localStorage.setItem(BACKUP_KEY, JSON.stringify(local))
        const data = step === 'pull' ? remote.data : meta && meta.userId !== userId ? createDefaultData() : local
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
        writeMeta({ userId, version: remote.version, dirty: step === 'push' })
        known.current = remote.version
        synced.current = step === 'push' ? '' : JSON.stringify(loadData())
        latest.current = loadData()
        shared.current = new Map(patientIds.map((id) => [id, '']))
        online.current = true
        setStatus(step === 'push' ? 'Salvando na nuvem…' : 'Salvo na nuvem')
        setReady(true)
        void flush()
      } catch {
        if (!active) return
        online.current = false
        setStatus('Sem acesso à nuvem: salvando só neste aparelho')
        // Sem a nuvem, só abre no aparelho onde esta conta já entrou antes.
        if (meta?.userId === userId) setReady(true)
        else setStatus('Sem conexão. Recarregue a página em instantes.')
      }
    })()
    return () => { active = false; setReady(false) }
  }, [userId, flush])

  // Outra aba gravou neste aparelho: esta está desatualizada e para de salvar.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      online.current = false
      setOtherTab(true)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Ao voltar para o app, busca o que foi salvo em outro aparelho.
  useEffect(() => {
    if (!userId || !ready) return
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || readMeta()?.dirty) return
      void loadRemote().then((remote) => { if (remote && !saving.current && remote.version !== known.current) window.location.reload() }).catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [userId, ready])

  const onChange = useCallback((data: AppData) => {
    latest.current = data
    if (!userId || JSON.stringify(data) === synced.current) return
    const meta = readMeta()
    if (meta?.userId === userId) writeMeta({ ...meta, dirty: true })
    window.setTimeout(() => void flush(), 1500)
  }, [userId, flush])

  if (localOnly) return <App />
  if (session === undefined) return <p className="cloud-loading">Abrindo…</p>
  if (!session) {
    return <main className="cloud-login">
      <BrandMark />
      <h1>{productName}</h1>
      <p>Entre com o Google para salvar seus pacientes na nuvem. Não precisa criar senha.</p>
      {error && <p role="alert" className="cloud-error">{error}</p>}
      <button className="button button-primary" onClick={() => void supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }).then(({ error: failure }) => { if (failure) setError('Não foi possível abrir o Google. Tente de novo.') })}>Entrar com Google</button>
      {readMeta() && <button className="link-button" onClick={() => { sessionStorage.setItem(LOCAL_ONLY_KEY, '1'); setLocalOnly(true) }}>Usar só neste aparelho</button>}
      <a className="button button-secondary" href={PATIENT_PAGE}>Sou paciente</a>
      <p className="fine-print">Paciente não precisa de login.</p>
    </main>
  }
  if (otherTab) return <main className="cloud-login">
    <BrandMark />
    <h1>{productName}</h1>
    <p>O BozzFit foi usado em outra aba. Para não apagar nada, esta parou de salvar.</p>
    <button className="button button-primary" onClick={() => window.location.reload()}>Continuar nesta aba</button>
  </main>
  if (!ready) return <p className="cloud-loading">{status || 'Carregando seus dados…'}</p>

  const cloud: CloudActions = {
    email: session.user.email ?? '',
    onChange,
    share: async (data, patientId) => {
      const payload = sharePayload(data, patientId)
      if (!payload) throw new Error('Paciente não encontrado.')
      const link = `${window.location.origin}${PATIENT_PAGE}#p=${await saveShare(payload)}`
      shared.current.set(patientId, JSON.stringify(payload))
      return link
    },
    unshare: async (patientId) => { await removeShare(patientId); shared.current.delete(patientId) },
    signOut: async () => {
      await flush()
      const pending = readMeta()?.dirty
      if (pending && !window.confirm('Há mudanças que ainda não foram para a nuvem e serão perdidas. Sair assim mesmo?')) return
      await supabase!.auth.signOut()
      localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(META_KEY); localStorage.removeItem(BACKUP_KEY)
      window.location.reload()
    },
  }
  return <>
    <App cloud={cloud} />
    {status && <p className="cloud-status" role="status">{status}</p>}
  </>
}
