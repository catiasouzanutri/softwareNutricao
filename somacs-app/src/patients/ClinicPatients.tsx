import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Patient } from '../types'
import { cloudActions, listPatients, loadPatientFile } from './cloudPatients'
import type { PatientFile } from './model'
import { PatientsModule } from './PatientsModule'

/** Pacientes do consultório na área com login. Use key={clinicId} ao trocar de consultório. */
export function ClinicPatients({ clinicId, onNotice }: { clinicId: string; onNotice: (message: string) => void }) {
  const client = supabase!
  const actions = useMemo(() => cloudActions(client, clinicId), [client, clinicId])
  const [patients, setPatients] = useState<Patient[] | null>(null)
  const [file, setFile] = useState<PatientFile | null>(null)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const openId = useRef<string | null>(null)

  const loadList = useCallback(async () => {
    try { setPatients(await listPatients(client, clinicId)); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os pacientes.') }
  }, [client, clinicId])
  const loadFile = useCallback(async (id: string) => {
    const loaded = await loadPatientFile(client, clinicId, id)
    if (openId.current === id) setFile(loaded)
  }, [client, clinicId])
  useEffect(() => { void loadList() }, [loadList])

  async function open(id: string | null) {
    openId.current = id
    if (!id) { setFile(null); return }
    setOpening(true)
    try { await loadFile(id) } catch (cause) { openId.current = file?.patient.id ?? null; onNotice(cause instanceof Error ? cause.message : 'Não foi possível abrir a ficha.') }
    setOpening(false)
  }
  async function refresh() { await Promise.all([loadList(), openId.current ? loadFile(openId.current) : undefined]) }

  if (error) return <div className="empty-panel"><p>{error}</p><button className="button button-secondary" onClick={() => void loadList()}>Tentar de novo</button></div>
  if (!patients) return <p role="status">Carregando pacientes…</p>
  return <div aria-busy={opening}><PatientsModule patients={patients} file={file} actions={actions} onOpen={(id) => void open(id)} onNotice={onNotice} onChanged={refresh} /></div>
}
