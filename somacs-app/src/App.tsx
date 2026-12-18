import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BookOpen, CalendarDays, CircleUser, FileText, Plus, Repeat2, Target, Wallet, X } from 'lucide-react'
import './nutripulse.css'
import './App.css'
import './theme.css'
import './dashboard.css'
import type { CloudActions } from './cloud/actions'
import { HistoryPanel } from './components/HistoryPanel'
import { DailyQuote } from './components/DailyQuote'
import { Dashboard } from './components/Dashboard'
import { FoodsPage } from './components/FoodsPage'
import { GoogleCalendarPanel } from './components/GoogleCalendarPanel'
import { NutriPulseShell, type NutriPulseArea, type NutriPulseSection } from './components/NutriPulseShell'
import { PatientProgress } from './components/PatientProgress'
import { PatientView } from './components/PatientView'
import { PlanEditor } from './components/PlanEditor'
import { PlanPrint } from './components/PlanPrint'
import { ProgressHub } from './components/ProgressHub'
import { FeaturePreview, PatientHome } from './components/StageOneScreens'
import { filesForBackup, restoreFiles } from './patients/fileStore'
import { localActions, localFile } from './patients/localPatients'
import { whatsappMessageLink } from './patients/model'
import { PatientsModule } from './patients/PatientsModule'
import { makePlanPdf } from './planPdf'
import { emptyDraft, formatDate, latestVersions, loadData, makeBackup, makeId, parseBackup, STORAGE_KEY } from './storage'
import type { AppData, AppMode, PlanDraft, PlanVersion } from './types'

const headings: Record<NutriPulseSection, { title: string; subtitle: string }> = {
  today: { title: 'Olá, Nutri 👋', subtitle: '' },
  foods: { title: 'Alimentos e receitas', subtitle: 'Consulte os macros de cada alimento.' },
  patients: { title: 'Pacientes', subtitle: 'Cadastro, prontuário e histórico de cada pessoa.' },
  evaluations: { title: 'Avaliações', subtitle: 'Medidas, alimentação, treino e revisão quinzenal.' },
  diets: { title: 'Planos alimentares', subtitle: 'Monte o dia e acompanhe o prato se formar.' },
  calendar: { title: 'Agenda', subtitle: 'Sua Agenda Google.' },
  finance: { title: 'Financeiro', subtitle: 'Recebimentos e despesas do consultório.' },
  reports: { title: 'Relatórios', subtitle: 'Resumos dos seus atendimentos.' },
  settings: { title: 'Configurações', subtitle: 'Backup e dados deste navegador.' },
  home: { title: 'Início', subtitle: 'Seu plano e sua próxima refeição.' },
  diet: { title: 'Minha dieta', subtitle: 'O plano mais recente, refeição por refeição.' },
  substitutions: { title: 'Substituições', subtitle: 'Trocas liberadas pelo seu nutricionista.' },
  diary: { title: 'Diário alimentar', subtitle: 'O que você comeu em cada dia.' },
  evolution: { title: 'Minha evolução', subtitle: 'Peso, medidas, cargas e fotos.' },
  goals: { title: 'Metas', subtitle: 'O que foi combinado na consulta.' },
  appointments: { title: 'Consultas', subtitle: 'Seus horários marcados.' },
  profile: { title: 'Perfil', subtitle: 'Seus dados e preferências.' },
}

const evaluationTabs: { id: 'progress' | 'training' | 'review'; label: string }[] = [
  { id: 'progress', label: 'Medidas' },
  { id: 'training', label: 'Treino' },
  { id: 'review', label: 'Revisão' },
]

function App({ cloud }: { cloud?: CloudActions }) {
  const [data, setData] = useState<AppData>(() => loadData())
  const [mode, setMode] = useState<AppMode>('nutrition')
  const [section, setSection] = useState<NutriPulseSection>('today')
  const [dietTab, setDietTab] = useState<'editor' | 'history'>('editor')
  const [evaluationTab, setEvaluationTab] = useState<'progress' | 'training' | 'review'>('progress')
  const [openPatientId, setOpenPatientId] = useState<string | null>(null)
  /** Paciente com o editor de dieta aberto. Fechado, o rascunho continua guardado. */
  const [openDietFor, setOpenDietFor] = useState<string | null>(null)
  /** Verdadeiro quando se chegou em Pacientes pelo botão Novo paciente. */
  const [addingPatient, setAddingPatient] = useState(false)
  const [notice, setNotice] = useState('')
  const [pdfFallback, setPdfFallback] = useState<{ url: string; name: string } | null>(null)
  const [share, setShare] = useState<{ patientId: string; link: string } | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { setNotice('Não foi possível salvar neste navegador. Exporte um backup para guardar seus dados.') }
  }, [data])

  const onCloudChange = cloud?.onChange
  useEffect(() => { onCloudChange?.(data) }, [data, onCloudChange])

  useEffect(() => () => { if (pdfFallback) URL.revokeObjectURL(pdfFallback.url) }, [pdfFallback])

  useEffect(() => {
    if (!notice || pdfFallback) return
    const timer = window.setTimeout(() => setNotice(''), 7000)
    return () => window.clearTimeout(timer)
  }, [notice, pdfFallback])

  const activePatients = data.patients.filter((patient) => !patient.archivedAt)
  const selectedPatient = activePatients.find((patient) => patient.id === data.selectedPatientId) ?? activePatients[0]
  const patientPlan = selectedPatient ? latestVersions(data.versions, selectedPatient.id)[0] : undefined
  const printablePlan: PlanDraft | PlanVersion | null = mode === 'patient' ? patientPlan ?? null : data.draft
  const printablePatient = data.patients.find((patient) => patient.id === printablePlan?.patientId)
  const area: NutriPulseArea = mode === 'patient' ? 'patient' : 'professional'
  const heading = section === 'home' && selectedPatient ? { ...headings.home, title: `Olá, ${selectedPatient.name.toLocaleLowerCase('pt-BR') === 'eu mesma' ? 'que bom ver você' : selectedPatient.name}` } : headings[section]

  function changeDraft(draft: PlanDraft) { setData((current) => ({ ...current, draft })) }

  function navigateTo(next: NutriPulseSection) {
    setSection(next)
    setNotice('')
    setShare(null)
    setOpenPatientId(null)
    setAddingPatient(false)
    if (next === 'diets') setDietTab('editor')
  }

  function changeArea(next: NutriPulseArea) {
    setMode(next === 'patient' ? 'patient' : 'nutrition')
    setSection(next === 'patient' ? 'home' : 'today')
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

  function selectPatient(id: string) { setData((current) => ({ ...current, selectedPatientId: id })) }

  function openPatient(id: string | null) {
    setShare(null)
    setOpenPatientId(id)
    setAddingPatient(false)
    setSection('patients')
    if (id) selectPatient(id)
  }

  /** Começa um plano para a pessoa sem sair da ficha dela. */
  function startPlan(patientId: string) {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && !window.confirm(data.draft.patientId === patientId ? 'Começar um novo plano? O rascunho atual será substituído.' : 'Descartar o rascunho de outro paciente e começar este plano?')) return
    setData((current) => ({ ...current, selectedPatientId: patientId, draft: emptyDraft(patientId) }))
    setOpenDietFor(patientId)
    setNotice('')
  }

  function renderPatientDiet(patientId: string) {
    const versions = latestVersions(data.versions, patientId)
    const hasDraft = data.draft.patientId === patientId
    const editing = hasDraft && openDietFor === patientId
    return <section className="stack">
      <div className="file-section-heading"><h3>Dietas</h3>{editing
        ? <button className="button button-secondary" onClick={() => setOpenDietFor(null)}><X size={18} aria-hidden="true" />Fechar dieta</button>
        : <button className="button button-primary" onClick={() => hasDraft ? setOpenDietFor(patientId) : startPlan(patientId)}>{hasDraft ? 'Abrir dieta' : 'Montar plano'}</button>}</div>
      {editing && <PlanEditor patients={data.patients.filter((patient) => patient.id === patientId)} draft={data.draft} onChange={changeDraft} onSave={saveVersion} onNewPlan={() => startPlan(patientId)} onPrint={() => window.print()} onSharePdf={sharePlanPdf} />}
      {versions.length > 0 ? <><h3>Versões salvas</h3><HistoryPanel versions={versions} patients={data.patients} onDuplicate={(version) => duplicateVersion(version, true)} /></> : !editing && <div className="empty-panel"><p>{hasDraft ? 'Há um rascunho guardado. Toque em Abrir dieta para continuar.' : 'Nenhum plano salvo para esta pessoa.'}</p></div>}
    </section>
  }

  function newPlan() {
    const hasDraft = data.draft.name.trim() || data.draft.meals.length > 0
    if (hasDraft && !window.confirm('Começar um novo plano? O rascunho atual será substituído.')) return
    setData((current) => ({ ...current, draft: emptyDraft(selectedPatient?.id ?? '') }))
    setDietTab('editor'); setSection('diets'); setNotice('')
  }

  function duplicateVersion(version: PlanVersion, stay = false) {
    const duplicate: PlanDraft = {
      seriesId: makeId(), patientId: version.patientId, name: `${version.name} (cópia)`, proteinTarget: version.proteinTarget,
      observations: version.observations, meals: version.meals.map((meal) => ({ ...meal, id: makeId(), foods: meal.foods.map((food) => ({ ...food, id: makeId() })) })),
    }
    setData((current) => ({ ...current, selectedPatientId: version.patientId, draft: duplicate }))
    setOpenDietFor(version.patientId)
    if (!stay) { setDietTab('editor'); setSection('diets'); setMode('nutrition') }
    setNotice('Cópia criada. Edite o plano e salve para registrar uma nova versão.')
  }

  async function exportBackup() {
    let files: Record<string, string> = {}
    try { files = await filesForBackup(data.documents.map((item) => item.id)) } catch { if (!window.confirm('Não foi possível ler os documentos anexados. Exportar o backup sem eles?')) return }
    const file = new Blob([makeBackup(data, files)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url; link.download = `bozzfit-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Backup JSON exportado.')
  }

  const sharePlanPdf = () => sharePdfOf(data.draft)

  /** Envia o rascunho da pessoa ou, se não houver, a última dieta salva. */
  function sendDietPdf(patientId: string) {
    const draft = data.draft.patientId === patientId && data.draft.name.trim() && data.draft.meals.length > 0 ? data.draft : data.versions.find((version) => version.patientId === patientId)
    if (!draft) { setNotice('Esta pessoa ainda não tem dieta. Monte e salve uma antes de enviar.'); return }
    sharePdfOf(draft)
  }

  function sharePdfOf(draft: PlanDraft) {
    const patient = data.patients.find((item) => item.id === draft.patientId)
    if (!patient) { setNotice('Selecione o paciente do plano antes de gerar o PDF.'); return }
    try {
      const file = makePlanPdf(patient, draft)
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

  async function sharePatient(patientId: string) {
    if (!cloud) { setNotice('Para criar o link do paciente, entre com o Google (nuvem).'); return }
    setNotice('Criando o link…')
    try { setShare({ patientId, link: await cloud.share(data, patientId) }); setNotice('') }
    catch { setNotice('Não foi possível criar o link. Confira a conexão e tente de novo.') }
  }

  async function unsharePatient(patientId: string) {
    if (!window.confirm('Desativar o link? O paciente deixa de ver os dados.')) return
    try { await cloud?.unshare(patientId); setShare(null); setNotice('Link desativado.') }
    catch { setNotice('Não foi possível desativar o link. Tente de novo.') }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const text = await file.text()
    const imported = parseBackup(text)
    if (!imported) { setNotice('Esse arquivo não parece ser um backup válido do BozzFit.'); return }
    if (!window.confirm('Importar este backup vai substituir os dados atuais do BozzFit neste aparelho. Continuar?')) return
    let filesRestored = true
    try { await restoreFiles(text, imported.documents.map((item) => item.id)) } catch { filesRestored = false }
    setOpenPatientId(null); setData(imported); setSection('patients'); setMode('nutrition'); setNotice(filesRestored ? 'Backup importado neste aparelho.' : 'Backup importado, mas alguns documentos anexados não couberam neste navegador.')
  }

  function newPatient() {
    navigateTo('patients')
    setAddingPatient(true)
  }

  function renderProfessionalContent() {
    switch (section) {
      case 'patients': return <PatientsModule startWithForm={addingPatient} patients={data.patients} file={localFile(data, openPatientId)} actions={localActions(data, setData)} onOpen={openPatient} onNotice={setNotice} renderDiet={renderPatientDiet} onSendDiet={sendDietPdf} onShareLink={(id) => void sharePatient(id)} renderTraining={(id) => <ProgressHub key={id} screen="training" data={data} patientId={id} onData={setData} />} />
      case 'evaluations': return <div className="stack">
        <div className="section-bar">
          <Tabs label="Avaliações" items={evaluationTabs} value={evaluationTab} onChange={setEvaluationTab} />
          <label>Paciente<select value={selectedPatient?.id ?? ''} onChange={(event) => selectPatient(event.target.value)}>{activePatients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label>
        </div>
        <ProgressHub key={selectedPatient?.id} screen={evaluationTab} data={data} patientId={selectedPatient?.id ?? ''} onData={setData} />
      </div>
      case 'diets': return <div className="stack">
        <div className="section-bar"><Tabs label="Dietas" items={[{ id: 'editor', label: 'Plano atual' }, { id: 'history', label: 'Versões salvas' }]} value={dietTab} onChange={setDietTab} /></div>
        {dietTab === 'editor' ? <PlanEditor patients={data.patients.filter((patient) => !patient.archivedAt || patient.id === data.draft.patientId)} draft={data.draft} onChange={changeDraft} onSave={saveVersion} onNewPlan={newPlan} onPrint={() => window.print()} onSharePdf={sharePlanPdf} /> : <HistoryPanel versions={data.versions} patients={data.patients} onDuplicate={(version) => duplicateVersion(version)} />}
      </div>
      case 'settings': return <SettingsPanel cloud={cloud} onExport={() => void exportBackup()} onImport={() => importRef.current?.click()} />
      case 'calendar': return <GoogleCalendarPanel />
      case 'finance': return <FeaturePreview description="Aqui você vai registrar recebimentos e despesas do consultório." icon={Wallet} action="Voltar ao Início" onAction={() => navigateTo('today')} />
      case 'reports': return <FeaturePreview description="Enquanto isso, a revisão quinzenal já resume os últimos 14 dias de um paciente." icon={FileText} action="Abrir revisão quinzenal" onAction={() => { navigateTo('evaluations'); setEvaluationTab('review') }} />
      case 'foods': return <FoodsPage />
      default: return <Dashboard data={data} onOpenPatient={openPatient} onOpenAgenda={() => navigateTo('calendar')} />
    }
  }

  function renderPatientContent() {
    const goHome = { action: 'Voltar ao início', onAction: () => navigateTo('home') }
    const goDiet = { action: 'Abrir minha dieta', onAction: () => navigateTo('diet') }
    switch (section) {
      case 'diet': return selectedPatient && <PatientView patient={selectedPatient} versions={data.versions} onPrint={() => window.print()} />
      case 'evolution': return selectedPatient && <PatientProgress data={data} patientId={selectedPatient.id} onData={setData} />
      case 'substitutions': return <FeaturePreview description="Por enquanto, as trocas aparecem junto de cada alimento em Minha dieta." icon={Repeat2} {...goDiet} />
      case 'diary': return <FeaturePreview description="Aqui você vai registrar suas refeições do dia." icon={BookOpen} {...goHome} />
      case 'goals': return <FeaturePreview description="As metas combinadas com seu nutricionista vão aparecer aqui." icon={Target} {...goHome} />
      case 'appointments': return <FeaturePreview description="Suas consultas marcadas vão aparecer aqui." icon={CalendarDays} {...goHome} />
      case 'profile': return <FeaturePreview description="Seus dados vão aparecer aqui quando houver conta de paciente." icon={CircleUser} {...goHome} />
      default: return <PatientHome patient={selectedPatient} plan={patientPlan} onNavigate={navigateTo} />
    }
  }

  return <>
    <NutriPulseShell cloud={Boolean(cloud)} area={area} section={section} title={heading.title} subtitle={section === 'today' ? <><span className="heading-date">{todayLabel()}</span><DailyQuote /></> : heading.subtitle} headerTools={section === 'today' ? <button className="button button-primary" onClick={newPatient}><Plus size={18} aria-hidden="true" />Novo paciente</button> : undefined} onAreaChange={changeArea} onNavigate={navigateTo}>
      {notice && <div className="global-notice" role="status"><span>{notice}{pdfFallback && <span className="pdf-fallback-actions"><a className="button button-secondary" href={pdfFallback.url} download={pdfFallback.name}>Baixar PDF</a></span>}</span><button aria-label="Fechar aviso" onClick={() => { setNotice(''); setPdfFallback(null) }}><X size={18} /></button></div>}
      {share && <ShareLinkPanel link={share.link} phone={data.patients.find((item) => item.id === share.patientId)?.phone ?? ''} name={data.patients.find((item) => item.id === share.patientId)?.name ?? ''} onDisable={() => void unsharePatient(share.patientId)} onClose={() => setShare(null)} />}
      {area === 'professional' ? renderProfessionalContent() : renderPatientContent()}
    </NutriPulseShell>
    <input ref={importRef} className="visually-hidden" aria-label="Arquivo de backup JSON" type="file" accept="application/json,.json" onChange={importBackup} />
    <PlanPrint patient={printablePatient} plan={printablePlan} />
  </>
}

function todayLabel() {
  const label = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return label.charAt(0).toLocaleUpperCase('pt-BR') + label.slice(1)
}

function Tabs<T extends string>({ label, items, value, onChange }: { label: string; items: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  return <div className="section-tabs" role="group" aria-label={label}>{items.map((item) => <button key={item.id} aria-pressed={value === item.id} onClick={() => onChange(item.id)}>{item.label}</button>)}</div>
}

function ShareLinkPanel({ link, name, phone, onDisable, onClose }: { link: string; name: string; phone: string; onDisable: () => void; onClose: () => void }) {
  return <section className="panel share-link">
    <h3>Link de {name}</h3>
    <p>Abre sem login e mostra só a avaliação e a dieta, sem permitir editar. Quem tiver o link consegue ver: envie apenas para o paciente.</p>
    <input readOnly aria-label="Link do paciente" value={link} onFocus={(event) => event.currentTarget.select()} />
    <div className="actions">
      <a className="button button-primary" href={whatsappMessageLink(phone, `Olá, ${name}! Aqui estão sua avaliação e sua dieta: ${link}`)} target="_blank" rel="noreferrer">Enviar pelo WhatsApp</a>
      <button type="button" className="button button-secondary" onClick={onDisable}>Desativar link</button>
      <button type="button" className="button button-plain" onClick={onClose}>Fechar</button>
    </div>
  </section>
}

function SettingsPanel({ cloud, onExport, onImport }: { cloud?: CloudActions; onExport: () => void; onImport: () => void }) {
  return <div className="settings-layout">
    <section className="panel"><h2>Backup</h2><p>{cloud ? 'Seus dados são salvos na nuvem. Documentos anexados continuam só neste navegador; o backup inclui todos.' : 'Pacientes, planos, registros e documentos ficam só neste navegador. Exporte um arquivo antes de trocar de aparelho ou limpar o navegador.'}</p><div className="actions"><button className="button button-primary" onClick={onExport}>Exportar backup</button><button className="button button-secondary" onClick={onImport}>Importar backup</button></div><p className="fine-print">Importar substitui tudo o que está salvo aqui.</p></section>
    <section className="panel"><h2>Contas e acesso</h2>{cloud
      ? <><p>Você entrou com {cloud.email}. Para o paciente ver os dados, abra a ficha, toque em WhatsApp e depois em “Enviar link do paciente”.</p><div className="actions"><button className="button button-secondary" onClick={() => void cloud.signOut()}>Sair</button></div></>
      : <p>Este navegador está no modo local, sem login. A área do paciente é uma prévia: não cria conta, permissão nem sincronização.</p>}</section>
  </div>
}

export default App
