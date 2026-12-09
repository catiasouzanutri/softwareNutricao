import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BookOpen, CalendarDays, ChartNoAxesCombined, FileText, Target, Utensils, Users, Wallet } from 'lucide-react'
import './App.css'
import './theme.css'
import './nutripulse.css'
import { HistoryPanel } from './components/HistoryPanel'
import { NutriPulseShell, type NutriPulseArea, type NutriPulseSection } from './components/NutriPulseShell'
import { PatientProgress } from './components/PatientProgress'
import { PatientView } from './components/PatientView'
import { PatientsPanel } from './components/PatientsPanel'
import { PlanEditor } from './components/PlanEditor'
import { PlanPrint } from './components/PlanPrint'
import { ProgressHub } from './components/ProgressHub'
import { FeaturePreview, PatientHome, ProfessionalDashboard } from './components/StageOneScreens'
import { makePlanPdf } from './planPdf'
import { createDefaultData, emptyDraft, formatDate, latestVersions, loadData, makeBackup, makeId, parseBackup, STORAGE_KEY } from './storage'
import type { AppData, AppMode, Patient, PlanDraft, PlanVersion } from './types'

const headings: Record<NutriPulseSection, { title: string; subtitle: string }> = {
  today: { title: 'Visão geral', subtitle: 'Acompanhe sua rotina em um só lugar.' },
  patients: { title: 'Pacientes', subtitle: 'Perfis locais já existentes do SOMACS, mantidos nesta etapa.' },
  evaluations: { title: 'Avaliações', subtitle: 'Estrutura de navegação preparada para as próximas etapas.' },
  diets: { title: 'Planos alimentares', subtitle: 'Continue usando os planos locais que já funcionam.' },
  calendar: { title: 'Agenda', subtitle: 'A estrutura visual da agenda está prevista aqui.' },
  finance: { title: 'Financeiro', subtitle: 'A área ficará disponível quando o módulo financeiro for desenvolvido.' },
  reports: { title: 'Relatórios', subtitle: 'A estrutura visual dos relatórios está preparada.' },
  settings: { title: 'Configurações', subtitle: 'Dados locais, backups e informações do ambiente.' },
  home: { title: 'Olá, seja bem-vinda', subtitle: 'Um espaço para acompanhar o que seu profissional compartilhar.' },
  diet: { title: 'Minha dieta', subtitle: 'Consulte o plano salvo neste navegador.' },
  substitutions: { title: 'Substituições', subtitle: 'Alternativas liberadas pelo profissional aparecerão aqui.' },
  diary: { title: 'Diário alimentar', subtitle: 'O registro alimentar será desenvolvido em outra etapa.' },
  evolution: { title: 'Minha evolução', subtitle: 'Registros locais existentes do SOMACS.' },
  goals: { title: 'Metas', subtitle: 'Metas compartilhadas serão mostradas nesta área.' },
  appointments: { title: 'Consultas', subtitle: 'A agenda do paciente será conectada nas próximas etapas.' },
  profile: { title: 'Perfil', subtitle: 'Dados da conta e preferências serão adicionados com autenticação.' },
}

function App() {
  const [data, setData] = useState<AppData>(() => loadData())
  const [mode, setMode] = useState<AppMode>('nutrition')
  const [section, setSection] = useState<NutriPulseSection>('today')
  const [dietTab, setDietTab] = useState<'editor' | 'history'>('editor')
  const [showExistingProgress, setShowExistingProgress] = useState(false)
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
  const area: NutriPulseArea = mode === 'patient' ? 'patient' : 'professional'
  const heading = headings[section]

  function changeDraft(draft: PlanDraft) { setData((current) => ({ ...current, draft })) }

  function navigateTo(next: NutriPulseSection) {
    setSection(next)
    setNotice('')
    setShowExistingProgress(false)
    if (next === 'diets') setDietTab('editor')
  }

  function changeArea(next: NutriPulseArea) {
    setMode(next === 'patient' ? 'patient' : 'nutrition')
    setSection(next === 'patient' ? 'home' : 'today')
    setShowExistingProgress(false)
    setNotice('')
  }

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

  function selectPatient(id: string) { setData((current) => ({ ...current, selectedPatientId: id })) }

  function startPlan(patientId: string) {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && data.draft.patientId !== patientId && !window.confirm('Descartar o rascunho atual e começar outro plano?')) return
    setData((current) => ({ ...current, selectedPatientId: patientId, draft: current.draft.patientId === patientId && hasDraft ? current.draft : emptyDraft(patientId) }))
    setDietTab('editor'); setSection('diets'); setMode('nutrition'); setNotice('')
  }

  function newPlan() {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && !window.confirm('Começar um novo plano? O rascunho atual será substituído.')) return
    setData((current) => ({ ...current, draft: emptyDraft(selectedPatient?.id ?? createDefaultData().selectedPatientId) }))
    setDietTab('editor'); setSection('diets'); setNotice('')
  }

  function duplicateVersion(version: PlanVersion) {
    const duplicate: PlanDraft = {
      seriesId: makeId(), patientId: version.patientId, name: `${version.name} (cópia)`, proteinTarget: version.proteinTarget,
      observations: version.observations, meals: version.meals.map((meal) => ({ ...meal, id: makeId(), foods: meal.foods.map((food) => ({ ...food, id: makeId() })) })),
    }
    setData((current) => ({ ...current, selectedPatientId: version.patientId, draft: duplicate }))
    setDietTab('editor'); setSection('diets'); setMode('nutrition')
    setNotice('Cópia criada. Edite o plano e salve para registrar uma nova versão.')
  }

  function exportBackup() {
    const file = new Blob([makeBackup(data)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url; link.download = `somacs-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Backup JSON exportado.')
  }

  function sharePlanPdf() {
    const patient = data.patients.find((item) => item.id === data.draft.patientId)
    if (!patient) { setNotice('Selecione o paciente do plano antes de gerar o PDF.'); return }
    try {
      const file = makePlanPdf(patient, data.draft)
      if (!window.isSecureContext) { offerPdfFallback(file, 'Para compartilhar o PDF já anexado, o app precisa estar em um endereço HTTPS. Neste endereço local, baixe o arquivo e anexe-o no WhatsApp.'); return }
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        setPdfFallback(null)
        void navigator.share({ files: [file], title: `Plano alimentar · ${patient.name}`, text: `Plano alimentar de ${patient.name}` })
          .then(() => setNotice('Compartilhamento concluído.'))
          .catch((error: unknown) => { if (error instanceof DOMException && error.name === 'AbortError') return; offerPdfFallback(file, 'Não foi possível compartilhar automaticamente. Baixe o PDF e tente novamente.') })
        setNotice('Escolha WhatsApp no menu de compartilhamento e depois selecione o paciente.')
        return
      }
      offerPdfFallback(file, 'Este navegador não consegue compartilhar o PDF diretamente. Baixe o arquivo e anexe-o no WhatsApp.')
    } catch { setNotice('Não foi possível gerar o PDF. Tente novamente.') }
  }

  function offerPdfFallback(file: File, message: string) {
    setPdfFallback({ url: URL.createObjectURL(file), name: file.name })
    setNotice(message)
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const imported = parseBackup(await file.text())
    if (!imported) { setNotice('Esse arquivo não parece ser um backup válido do SOMACS.'); return }
    if (!window.confirm('Importar este backup vai substituir os dados atuais do SOMACS neste aparelho. Continuar?')) return
    setData(imported); setSection('patients'); setMode('nutrition'); setNotice('Backup importado neste aparelho.')
  }

  function quickAction(action: 'patient' | 'diet') {
    setMode('nutrition')
    setSection(action === 'patient' ? 'patients' : 'diets')
    setDietTab('editor')
    setNotice(action === 'patient' ? 'Para cadastrar, use o botão “Novo paciente” nesta página.' : '')
  }

  function renderProfessionalContent() {
    switch (section) {
      case 'today': return <ProfessionalDashboard onNavigate={navigateTo} />
      case 'patients': return <PatientsPanel patients={data.patients} selectedPatientId={data.selectedPatientId} onSelect={selectPatient} onSave={savePatient} onStartPlan={startPlan} />
      case 'evaluations': return showExistingProgress
        ? <ProgressHub screen="progress" data={data} patientId={selectedPatient?.id ?? ''} onData={setData} />
        : <FeaturePreview title="Avaliações" description="Esta etapa prepara a navegação. O acompanhamento que já existia no SOMACS continua disponível no botão abaixo; novos módulos de avaliação ficam para a etapa própria." icon={ChartNoAxesCombined} area="professional" action="Abrir acompanhamento existente" onAction={() => setShowExistingProgress(true)} />
      case 'diets': return <section className="existing-feature-wrap"><div className="section-tabs" role="tablist" aria-label="Planos alimentares"><button role="tab" aria-selected={dietTab === 'editor'} className={dietTab === 'editor' ? 'active' : ''} onClick={() => setDietTab('editor')}>Plano atual</button><button role="tab" aria-selected={dietTab === 'history'} className={dietTab === 'history' ? 'active' : ''} onClick={() => setDietTab('history')}>Versões salvas</button></div>{dietTab === 'editor' ? <PlanEditor patients={data.patients} draft={data.draft} notice={notice} onChange={changeDraft} onSave={saveVersion} onNewPlan={newPlan} onPrint={() => window.print()} onSharePdf={sharePlanPdf} /> : <HistoryPanel versions={data.versions} patients={data.patients} onDuplicate={duplicateVersion} />}</section>
      case 'settings': return <SettingsPanel onExport={exportBackup} onImport={() => importRef.current?.click()} />
      case 'calendar': return <FeaturePreview title="Agenda" description="O calendário e seus estados serão conectados em uma etapa própria. Nenhum horário fictício pode ser salvo ou enviado por esta prévia." icon={CalendarDays} area="professional" />
      case 'finance': return <FeaturePreview title="Financeiro" description="A tela está no mapa do produto, mas cálculos e lançamentos financeiros não fazem parte desta etapa." icon={Wallet} area="professional" />
      case 'reports': return <FeaturePreview title="Relatórios" description="A estrutura de navegação está preparada. Os relatórios serão ligados a dados reais nas etapas correspondentes." icon={FileText} area="professional" />
      default: return <ProfessionalDashboard onNavigate={navigateTo} />
    }
  }

  function renderPatientContent() {
    switch (section) {
      case 'home': return <PatientHome onNavigate={navigateTo} />
      case 'diet': return selectedPatient ? <PatientView patient={selectedPatient} versions={data.versions} onReturn={() => changeArea('professional')} onPrint={() => window.print()} isPortal /> : <FeaturePreview title="Minha dieta" description="Nenhum perfil local está disponível para exibir." icon={Utensils} area="patient" />
      case 'evolution': return selectedPatient ? <PatientProgress data={data} patientId={selectedPatient.id} onData={setData} /> : <FeaturePreview title="Minha evolução" description="A evolução liberada pelo consultório aparecerá aqui." icon={ChartNoAxesCombined} area="patient" />
      case 'substitutions': return <FeaturePreview title="Substituições" description="Esta área mostrará somente alternativas aprovadas e publicadas pelo profissional." icon={Utensils} area="patient" />
      case 'diary': return <FeaturePreview title="Diário alimentar" description="O diário será construído em etapa própria. Esta prévia não registra alimentação." icon={BookOpen} area="patient" />
      case 'goals': return <FeaturePreview title="Metas" description="Metas compartilhadas serão exibidas quando houver autenticação e vínculo com o consultório." icon={Target} area="patient" />
      case 'appointments': return <FeaturePreview title="Consultas" description="A agenda ficará sincronizada quando o módulo de consultas for desenvolvido." icon={CalendarDays} area="patient" />
      case 'profile': return <FeaturePreview title="Perfil" description="O perfil real será ligado à sua conta depois que a autenticação for implementada." icon={Users} area="patient" />
      default: return <PatientHome onNavigate={navigateTo} />
    }
  }

  return <>
    <NutriPulseShell area={area} section={section} title={heading.title} subtitle={heading.subtitle} onAreaChange={changeArea} onNavigate={navigateTo} onQuickAction={quickAction}>
      {notice && <div className="global-notice" role="status"><span>{notice}{pdfFallback && <span className="pdf-fallback-actions"><a className="button button-secondary" href={pdfFallback.url} download={pdfFallback.name}>Baixar PDF</a></span>}</span><button aria-label="Fechar aviso" onClick={() => { setNotice(''); setPdfFallback(null) }}>×</button></div>}
      {area === 'professional' ? renderProfessionalContent() : renderPatientContent()}
    </NutriPulseShell>
    <input ref={importRef} className="visually-hidden" aria-label="Arquivo de backup JSON" type="file" accept="application/json,.json" onChange={importBackup} />
    <PlanPrint patient={printablePatient} plan={printablePlan} />
  </>
}

function SettingsPanel({ onExport, onImport }: { onExport: () => void; onImport: () => void }) {
  return <div className="settings-layout">
    <section className="panel settings-card"><div className="panel-heading"><div><p className="panel-kicker">DADOS NESTE NAVEGADOR</p><h3>Backup e restauração</h3></div></div><p>Os recursos atuais do SOMACS continuam salvos localmente. Exporte um arquivo JSON antes de trocar de aparelho ou navegador.</p><div className="settings-actions"><button className="button button-primary" onClick={onExport}>Exportar backup</button><button className="button button-secondary" onClick={onImport}>Importar JSON</button></div></section>
    <section className="panel settings-card"><div className="panel-heading"><div><p className="panel-kicker">ETAPA 1</p><h3>Ambiente de demonstração</h3></div></div><p>A troca para a área do paciente serve para revisar o layout. Não é uma conta autenticada e não cria permissões ou sincronização.</p><span className="settings-status"><span /> Sem autenticação nesta etapa</span></section>
  </div>
}

export default App
