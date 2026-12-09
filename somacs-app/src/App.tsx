import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import './App.css'
import './theme.css'
import { HistoryPanel } from './components/HistoryPanel'
import { PatientView } from './components/PatientView'
import { PatientProgress } from './components/PatientProgress'
import { PatientsPanel } from './components/PatientsPanel'
import { PlanEditor } from './components/PlanEditor'
import { PlanPrint } from './components/PlanPrint'
import { ProgressHub } from './components/ProgressHub'
import { makePlanPdf } from './planPdf'
import { createDefaultData, emptyDraft, formatDate, latestVersions, loadData, makeBackup, makeId, parseBackup, STORAGE_KEY } from './storage'
import type { AppData, AppMode, MainScreen, Patient, PlanDraft, PlanVersion } from './types'

const navItems: { id: MainScreen; label: string; icon: string }[] = [
  { id: 'patients', label: 'Pacientes', icon: '◉' },
  { id: 'editor', label: 'Plano', icon: '＋' },
  { id: 'history', label: 'Versões', icon: '↻' },
  { id: 'training', label: 'Treino', icon: '↗' },
  { id: 'progress', label: 'Evolução', icon: '◌' },
  { id: 'review', label: 'Revisão', icon: '▤' },
]

function App() {
  const [data, setData] = useState<AppData>(() => loadData())
  const [screen, setScreen] = useState<MainScreen>('patients')
  const [mode, setMode] = useState<AppMode>('nutrition')
  const [notice, setNotice] = useState('')
  const [pdfFallback, setPdfFallback] = useState<{ url: string; name: string } | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { setNotice('Não foi possível salvar neste navegador. Exporte um backup para guardar seus dados.') }
  }, [data])

  useEffect(() => () => { if (pdfFallback) URL.revokeObjectURL(pdfFallback.url) }, [pdfFallback])

  const selectedPatient = data.patients.find((patient) => patient.id === data.selectedPatientId) ?? data.patients[0]
  const patientPlan = selectedPatient ? latestVersions(data.versions, selectedPatient.id)[0] : undefined
  const printablePlan: PlanDraft | PlanVersion | null = mode === 'patient' ? patientPlan ?? null : data.draft
  const printablePatient = data.patients.find((patient) => patient.id === printablePlan?.patientId)

  function changeDraft(draft: PlanDraft) { setData((current) => ({ ...current, draft })) }

  function saveVersion() {
    const draft = data.draft
    if (!draft.name.trim()) { setNotice('Dê um nome ao plano antes de salvar.'); return }
    if (!data.patients.some((patient) => patient.id === draft.patientId)) { setNotice('Selecione um paciente antes de salvar.'); return }
    const number = Math.max(0, ...data.versions.filter((version) => version.seriesId === draft.seriesId).map((version) => version.versionNumber)) + 1
    const version: PlanVersion = { ...draft, id: makeId(), versionNumber: number, savedAt: new Date().toISOString(), meals: draft.meals.map((meal) => ({ ...meal, foods: meal.foods.map((food) => ({ ...food })) })) }
    setData((current) => ({ ...current, selectedPatientId: draft.patientId, versions: [version, ...current.versions] }))
    setNotice(`Versão ${number} salva em ${formatDate(version.savedAt)}.`)
  }

  function savePatient(patient: Patient) {
    setData((current) => ({ ...current, patients: current.patients.some((item) => item.id === patient.id) ? current.patients.map((item) => item.id === patient.id ? patient : item) : [...current.patients, patient] }))
    setNotice('Paciente salvo neste aparelho.')
  }

  function selectPatient(id: string) {
    setData((current) => ({ ...current, selectedPatientId: id }))
  }

  function startPlan(patientId: string) {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && data.draft.patientId !== patientId && !window.confirm('Descartar o rascunho atual e começar outro plano?')) return
    setData((current) => ({ ...current, selectedPatientId: patientId, draft: current.draft.patientId === patientId && hasDraft ? current.draft : emptyDraft(patientId) }))
    setScreen('editor')
    setNotice('')
  }

  function newPlan() {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && !window.confirm('Começar um novo plano? O rascunho atual será substituído.')) return
    setData((current) => ({ ...current, draft: emptyDraft(selectedPatient?.id ?? createDefaultData().selectedPatientId) }))
    setNotice('')
  }

  function duplicateVersion(version: PlanVersion) {
    const duplicate: PlanDraft = {
      seriesId: makeId(), patientId: version.patientId, name: `${version.name} (cópia)`, proteinTarget: version.proteinTarget,
      observations: version.observations, meals: version.meals.map((meal) => ({ ...meal, id: makeId(), foods: meal.foods.map((food) => ({ ...food, id: makeId() })) })),
    }
    setData((current) => ({ ...current, selectedPatientId: version.patientId, draft: duplicate }))
    setScreen('editor')
    setMode('nutrition')
    setNotice('Cópia criada. Edite o plano e salve para registrar uma nova versão.')
  }

  function exportBackup() {
    const file = new Blob([makeBackup(data)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `somacs-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setNotice('Backup JSON exportado.')
  }

  function sharePlanPdf() {
    const patient = data.patients.find((item) => item.id === data.draft.patientId)
    if (!patient) { setNotice('Selecione o paciente do plano antes de gerar o PDF.'); return }
    try {
      const file = makePlanPdf(patient, data.draft)
      if (!window.isSecureContext) {
        offerPdfFallback(file, 'Para abrir o WhatsApp com o PDF anexado, o SOMACS precisa estar em um endereço HTTPS. Neste endereço local, o navegador só permite baixar o arquivo.')
        return
      }
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        setPdfFallback(null)
        void navigator.share({ files: [file], title: `Plano alimentar · ${patient.name}`, text: `Plano alimentar de ${patient.name}` })
          .then(() => setNotice('Compartilhamento concluído.'))
          .catch((error: unknown) => {
            if (error instanceof DOMException && error.name === 'AbortError') return
            offerPdfFallback(file, 'Não foi possível compartilhar automaticamente. Baixe o PDF e tente novamente.')
          })
        setNotice('Escolha WhatsApp no menu de compartilhamento e depois selecione o paciente.')
        return
      }
      offerPdfFallback(file, 'Este navegador não consegue compartilhar o PDF diretamente. Baixe o arquivo e anexe-o no WhatsApp.')
    } catch {
      setNotice('Não foi possível gerar o PDF. Tente novamente.')
    }
  }

  function offerPdfFallback(file: File, message: string) {
    const url = URL.createObjectURL(file)
    setPdfFallback({ url, name: file.name })
    setNotice(message)
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const imported = parseBackup(await file.text())
    if (!imported) { setNotice('Esse arquivo não parece ser um backup válido do SOMACS.'); return }
    if (!window.confirm('Importar este backup vai substituir os dados atuais do SOMACS neste aparelho. Continuar?')) return
    setData(imported)
    setScreen('patients')
    setMode('nutrition')
    setNotice('Backup importado neste aparelho.')
  }

  if (mode === 'patient') return <div className="patient-mode-shell">
    <div className="patient-mode-tools"><label>Visualizando como<select value={selectedPatient?.id ?? ''} onChange={(event) => selectPatient(event.target.value)}>{data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label><button className="button button-secondary" onClick={() => setMode('nutrition')}>Voltar ao modo nutri</button></div>
    {selectedPatient && <><PatientView patient={selectedPatient} versions={data.versions} onReturn={() => setMode('nutrition')} onPrint={() => window.print()} /><PatientProgress data={data} patientId={selectedPatient.id} onData={setData} /></>}
    <PlanPrint patient={printablePatient} plan={printablePlan} />
  </div>

  return <div className="app-shell">
    <header className="app-header">
      <div className="header-main"><div className="brand-block"><span className="brand-mark">S</span><span><strong>SOMACS</strong><small>PLANOS ALIMENTARES</small></span></div><button className="button button-patient-mode" onClick={() => setMode('patient')}><span aria-hidden="true">◉</span> Visualizar como paciente</button></div>
      <div className="header-tools"><label className="header-patient-select">Paciente ativo<select value={selectedPatient?.id ?? ''} onChange={(event) => selectPatient(event.target.value)}>{data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label><div className="backup-actions"><button className="button button-secondary" onClick={exportBackup}>Exportar backup</button><button className="button button-quiet" onClick={() => importRef.current?.click()}>Importar JSON</button><input ref={importRef} className="visually-hidden" aria-label="Arquivo de backup JSON" type="file" accept="application/json,.json" onChange={importBackup} /></div></div>
    </header>
    {notice && <div className="global-notice" role="status"><span>{notice}{pdfFallback && <span className="pdf-fallback-actions"><a className="button button-secondary" href={pdfFallback.url} download={pdfFallback.name}>Baixar PDF</a></span>}</span><button aria-label="Fechar aviso" onClick={() => { setNotice(''); setPdfFallback(null) }}>×</button></div>}
    <nav className="main-nav" aria-label="Navegação principal">{navItems.map((item) => <button key={item.id} className={screen === item.id ? 'active' : ''} onClick={() => { setScreen(item.id); setNotice('') }}><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}</nav>
    <main className="app-main">
      {screen === 'patients' && <PatientsPanel patients={data.patients} selectedPatientId={data.selectedPatientId} onSelect={selectPatient} onSave={savePatient} onStartPlan={startPlan} />}
      {screen === 'editor' && <PlanEditor patients={data.patients} draft={data.draft} notice={notice} onChange={changeDraft} onSave={saveVersion} onNewPlan={newPlan} onPrint={() => window.print()} onSharePdf={sharePlanPdf} />}
      {screen === 'history' && <HistoryPanel versions={data.versions} patients={data.patients} onDuplicate={duplicateVersion} />}
      {(screen === 'training' || screen === 'progress' || screen === 'review') && <ProgressHub screen={screen} data={data} patientId={selectedPatient?.id ?? ''} onData={setData} />}
    </main>
    <footer className="app-footer">Salvamento automático somente neste navegador e endereço. Não sincroniza entre celular e computador; use o backup JSON para transferir. · <span>{DISCLAIMER_SHORT}</span></footer>
    <PlanPrint patient={printablePatient} plan={printablePlan} />
  </div>
}

const DISCLAIMER_SHORT = 'Uso pessoal. Exportar backups regularmente.'
export default App
