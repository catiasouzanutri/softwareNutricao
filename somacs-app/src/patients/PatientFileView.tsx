import { useMemo, useState, type ReactNode } from 'react'
import { Archive, ArchiveRestore, ChevronLeft, Copy, Download, Mail, MessageCircle, Pencil, UserCheck } from 'lucide-react'
import { Plate } from '../components/Plate'
import { Avatar } from '../components/StageOneScreens'
import { AssessmentEvolution } from '../anthropometry/AssessmentEvolution'
import { makeAssessmentPdf } from '../anthropometry/assessmentPdf'
import { AssessmentSection } from '../anthropometry/AssessmentSection'
import { formatNumber, localToday, makeId, totalsForFoods } from '../storage'
import type { PatientGoal } from '../types'
import { EntrySection, type EntryField } from './EntrySection'
import { download, exportHtml, exportJson } from './exportPatient'
import { ageOf, buildTimeline, dayLabel, fieldGroups, fieldValue, patientFields, timelineKinds, whatsappInviteLink, whatsappMessageLink, type EntryKind, type PatientActions, type PatientField, type PatientFile, type TimelineKind } from './model'
import { PrivacySection } from './PrivacySection'

type Section = 'training' | 'timeline' | 'identity' | 'clinical' | 'measurements' | 'plans' | 'consultations' | 'evolution' | 'diary' | 'goals' | 'documents' | 'privacy'

interface Props {
  file: PatientFile
  actions: PatientActions
  onBack: () => void
  onEdit: () => void
  onNotice: (message: string) => void
  onChanged?: () => Promise<void>
  /** Editor de dieta do paciente. Sem ele (área com login), os planos ainda não existem. */
  renderDiet?: (patientId: string) => ReactNode
  /** Envia o PDF da dieta. Sem ele, o WhatsApp só manda mensagem. */
  onSendDiet?: (patientId: string) => void
  renderTraining?: (patientId: string) => ReactNode
  /** Cria o link em que o paciente vê os próprios dados sem login. */
  onShareLink?: (patientId: string) => void
}

const today = { name: 'date', label: 'Data', type: 'date', required: true } as const
const options = (values: string[]) => values.map((value) => ({ value, label: value }))
const consultationFields: EntryField[] = [
  today, { name: 'kind', label: 'Tipo', type: 'select', options: options(['Primeira consulta', 'Retorno', 'Consulta online', 'Avaliação']) }, { name: 'nextDate', label: 'Próximo retorno', type: 'date' },
  { name: 'notes', label: 'Anotações da consulta', type: 'long', required: true }, { name: 'conduct', label: 'Conduta combinada', type: 'long' },
]
const diaryFields: EntryField[] = [today, { name: 'time', label: 'Horário', type: 'time' }, { name: 'meal', label: 'Refeição', placeholder: 'Ex.: almoço' }, { name: 'description', label: 'O que comeu', type: 'long', required: true }, { name: 'notes', label: 'Fome, saciedade ou contexto', wide: true }]
const goalFields: EntryField[] = [{ name: 'title', label: 'Meta', required: true, wide: true, placeholder: 'Ex.: beber 2 litros de água por dia' }, { ...today, label: 'Combinada em' }, { name: 'dueDate', label: 'Prazo (opcional)', type: 'date' }, { name: 'details', label: 'Detalhes (opcional)', type: 'long' }]
const documentFields: EntryField[] = [{ name: 'file', label: 'Arquivo (PDF, JPG, PNG ou WebP, até 10 MB)', type: 'file' }, { name: 'title', label: 'Nome do documento', required: true, placeholder: 'Ex.: hemograma' }, { name: 'kind', label: 'Tipo', type: 'select', options: options(['Exame', 'Laudo', 'Receita', 'Termo assinado', 'Outro']) }, { ...today, label: 'Data do documento' }]
const documentTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
// Convidar, Exportar e Arquivar estão escondidos da tela; troque para true para mostrar de novo.
const showFileActions: boolean = false

export function PatientFileView({ file, actions, onBack, onEdit, onNotice, onChanged, renderDiet, renderTraining, onSendDiet, onShareLink }: Props) {
  const [section, setSection] = useState<Section>(file.plans === null ? 'measurements' : 'plans')
  const [panel, setPanel] = useState<'invite' | 'export' | 'archive' | 'whatsapp' | null>(null)
  const [message, setMessage] = useState(`Olá, ${file.patient.name}! Tudo bem?`)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const { patient } = file
  const archived = Boolean(patient.archivedAt)
  const age = ageOf(patient.birthDate)
  const mainTabs: { id: Section; label: string }[] = [{ id: 'plans', label: 'Dietas' }, { id: 'measurements', label: 'Avaliações' }, { id: 'evolution', label: 'Gráficos' }, ...(renderTraining && !archived ? [{ id: 'training' as const, label: 'Treino' }] : [])]
  const inRecord = !mainTabs.some((tab) => tab.id === section)
  const sections: { id: Section; label: string; count?: number }[] = [
    { id: 'timeline', label: 'Linha do tempo' }, { id: 'identity', label: 'Dados cadastrais' }, { id: 'clinical', label: 'Histórico clínico' },
    { id: 'consultations', label: 'Consultas', count: file.consultations.length }, { id: 'diary', label: 'Diário alimentar', count: file.diary.length }, { id: 'goals', label: 'Metas', count: file.goals.filter((goal) => goal.status === 'open').length },
    { id: 'documents', label: 'Documentos', count: file.documents.length }, { id: 'privacy', label: 'Privacidade', count: file.privacy.filter((record) => !record.revokedAt).length },
  ]

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    try { const result = await action(); await onChanged?.(); onNotice(success || String(result)); return true }
    catch (error) { onNotice(error instanceof Error ? error.message : 'Não foi possível concluir. Tente de novo.'); return false }
    finally { setBusy(false) }
  }
  function remove(kind: EntryKind | 'documents', id: string, label: string) {
    if (window.confirm(`Remover ${label}? A remoção fica registrada na linha do tempo.`)) void run(() => actions.removeEntry(kind, id, patient.id), 'Registro removido.')
  }
  async function openDocument(id: string) {
    const item = file.documents.find((document) => document.id === id)
    if (!item) return
    const tab = window.open('', '_blank')
    try {
      const url = URL.createObjectURL(await actions.openDocument(item))
      if (tab) tab.location.href = url; else window.location.assign(url)
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) { tab?.close(); onNotice(error instanceof Error ? error.message : 'Não foi possível abrir o arquivo.') }
  }
  async function exportFile(format: 'html' | 'json') {
    if (await run(async () => { await actions.logExport(patient.id); (format === 'html' ? exportHtml : exportJson)(file) }, 'Ficha exportada. O arquivo tem dados de saúde, guarde com cuidado.')) setPanel(null)
  }
  const closeGoal = (goal: PatientGoal, status: 'done' | 'dropped') => void run(() => actions.closeGoal({ ...goal, status, closedOn: localToday() }), status === 'done' ? 'Meta alcançada.' : 'Meta encerrada.')
  const fields = (groups: PatientField['group'][]) => fieldGroups.filter((group) => groups.includes(group.id)).map((group) => <div className="panel" key={group.id}><h4>{group.label}</h4><dl className="file-fields">{patientFields.filter((field) => field.group === group.id).map((field) => <div key={field.key} className={field.key === 'allergies' && patient.allergies ? 'has-allergy' : ''}><dt>{field.label}</dt><dd>{fieldValue(patient, field) || <span>Não informado</span>}</dd></div>)}</dl></div>)

  return <div className="patient-file stack">
    <button className="link-button file-back" onClick={onBack}><ChevronLeft size={18} aria-hidden="true" />Todos os pacientes</button>
    <header className="file-header">
      <Avatar name={patient.name} />
      <button className="whatsapp-button" aria-expanded={panel === 'whatsapp'} aria-label="Enviar pelo WhatsApp" onClick={() => setPanel(panel === 'whatsapp' ? null : 'whatsapp')}><MessageCircle size={20} aria-hidden="true" /><span>WhatsApp</span></button>
      <div><div className="file-name"><h2>{patient.name}</h2><button className="icon-action" aria-label="Editar cadastro" title="Editar cadastro" onClick={onEdit}><Pencil size={16} aria-hidden="true" /></button></div><p>{[age !== null && `${age} anos`, patient.occupation, patient.goal].filter(Boolean).join('. ') || 'Complete o cadastro para ver um resumo aqui.'}</p>
        {patient.allergies && <p className="allergy-tag">Alergia: {patient.allergies}</p>}</div>
      {(showFileActions || archived) && <div className="file-actions">
        {showFileActions && <>
        {file.access.state === 'linked' ? <span className="access-linked"><UserCheck size={18} aria-hidden="true" />Conta vinculada</span> : !archived && <button className="button button-secondary" aria-expanded={panel === 'invite'} onClick={() => { setInviteLink(null); setPanel(panel === 'invite' ? null : 'invite') }}><Mail size={17} aria-hidden="true" />Convidar para o app</button>}
        <button className="button button-secondary" aria-expanded={panel === 'export'} onClick={() => setPanel(panel === 'export' ? null : 'export')}><Download size={17} aria-hidden="true" />Exportar</button>
        </>}
        {/* uma ficha já arquivada continua podendo ser reativada */}
        {archived ? <button className="button button-secondary" disabled={busy} onClick={() => void run(() => actions.setArchived(patient.id, false), 'Ficha reativada.')}><ArchiveRestore size={17} aria-hidden="true" />Reativar</button> : <button className="button button-secondary" aria-expanded={panel === 'archive'} onClick={() => setPanel(panel === 'archive' ? null : 'archive')}><Archive size={17} aria-hidden="true" />Arquivar</button>}
      </div>}
      {panel === 'whatsapp' && <div className="file-panel">
        <h3>Enviar pelo WhatsApp</h3>
        {!patient.phone && <p>Sem telefone no cadastro: o WhatsApp vai perguntar para quem enviar.</p>}
        <label className="whatsapp-message">Mensagem<textarea rows={3} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
        <div className="actions">
          <a className="button button-dark" href={whatsappMessageLink(patient.phone ?? '', message)} target="_blank" rel="noreferrer">Enviar mensagem</a>
          {onSendDiet && <button type="button" className="button button-secondary" onClick={() => onSendDiet(patient.id)}>Enviar PDF da dieta</button>}
          {onShareLink && <button type="button" className="button button-secondary" onClick={() => { onShareLink(patient.id); setPanel(null) }}>Enviar link do paciente</button>}
          <button type="button" className="button button-plain" onClick={() => setPanel(null)}>Fechar</button>
        </div>
      </div>}
      {panel === 'invite' && <div className="file-panel">
        <h3>{file.access.state === 'pending' ? 'Convite aguardando aceite' : 'Convidar para o app'}</h3>
        {!actions.invite ? <p>O convite cria um login para a pessoa, por isso depende do Supabase, que ainda não está configurado. Ele funciona nas fichas cadastradas na área com login. As fichas deste navegador ainda não passam para lá sozinhas.</p>
          : !patient.email ? <><p>Falta o e-mail no cadastro. É ele que identifica a conta da pessoa (o link pode ser enviado por WhatsApp, mas a conta usa esse e-mail).</p><button className="button button-dark" onClick={onEdit}>Preencher e-mail</button></>
            : <>
              <p>{file.access.state === 'pending' && !inviteLink ? `Há um convite ativo até ${new Date(file.access.expiresAt ?? '').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Gere um novo link se precisar reenviar.` : 'Gere um link de acesso, válido por uma hora, e envie você mesma por WhatsApp ou outro canal. Ao abrir e entrar, a conta se une a esta ficha. Observações clínicas não ficam visíveis para o paciente.'}</p>
              {!file.privacy.some((record) => !record.revokedAt) && <p>Ainda não há base legal registrada. <button className="link-button" onClick={() => { setSection('privacy'); setPanel(null) }}>Registrar em Privacidade</button></p>}
              {!inviteLink
                ? <button className="button button-dark" disabled={busy} onClick={() => void run(async () => { const result = await actions.invite!(patient); setInviteLink(result.link); setCopied(false); return result.message }, '')}>{busy ? 'Gerando…' : file.access.state === 'pending' ? 'Gerar novo link' : 'Gerar link de convite'}</button>
                : <div className="invite-link">
                    <input readOnly value={inviteLink} onFocus={(event) => event.currentTarget.select()} />
                    <div className="actions">
                      <button type="button" className="button button-secondary" onClick={() => { void navigator.clipboard.writeText(inviteLink).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => onNotice('Não foi possível copiar. Selecione o texto e copie manualmente.')) }}><Copy size={16} aria-hidden="true" />{copied ? 'Copiado!' : 'Copiar link'}</button>
                      {patient.phone && <a className="button button-dark" href={whatsappInviteLink(patient.phone, patient.name, inviteLink)} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" />Enviar por WhatsApp</a>}
                    </div>
                  </div>}
            </>}
      </div>}
      {panel === 'export' && <div className="file-panel"><h3>Exportar ficha completa</h3><p>Inclui as observações clínicas e a lista de documentos, sem os arquivos anexados. A exportação fica na linha do tempo.</p><div className="actions"><button className="button button-dark" disabled={busy} onClick={() => void exportFile('html')}>Para ler ou imprimir (HTML)</button><button className="button button-secondary" disabled={busy} onClick={() => void exportFile('json')}>Para outro sistema (JSON)</button></div></div>}
      {panel === 'archive' && <div className="file-panel"><h3>Arquivar {patient.name}?</h3><p>A ficha sai das listas, mas nada é apagado e você pode reativar quando quiser. {file.access.state === 'linked' ? 'O acesso do paciente ao app continua.' : 'Convites pendentes são cancelados.'}</p><button className="button button-dark" disabled={busy} onClick={() => void run(() => actions.setArchived(patient.id, true), 'Ficha arquivada.').then((done) => { if (done) setPanel(null) })}>Arquivar ficha</button></div>}
    </header>
    {archived && <p className="file-alert">Ficha arquivada em {dayLabel(patient.archivedAt)}. Reative para incluir novos registros.</p>}

    <div className="section-bar"><div className="section-tabs" role="group" aria-label="Áreas do paciente">
      {mainTabs.map((tab) => <button key={tab.id} aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}>{tab.label}</button>)}
      <button aria-pressed={inRecord} onClick={() => { if (!inRecord) setSection('timeline') }}>Prontuário</button>
    </div></div>

    <div className={inRecord ? 'file-body' : 'file-body file-body-wide'}>
      {inRecord && <><label className="file-select">Seção da ficha<select value={section} onChange={(event) => setSection(event.target.value as Section)}>{sections.map((item) => <option key={item.id} value={item.id}>{item.label}{item.count ? ` (${item.count})` : ''}</option>)}</select></label>
      <nav className="file-nav" aria-label="Seções da ficha">{sections.map((item) => <button key={item.id} aria-current={section === item.id ? 'true' : undefined} onClick={() => setSection(item.id)}>{item.label}{Boolean(item.count) && <span>{item.count}</span>}</button>)}</nav></>}
      <div className="file-content">
        {section === 'timeline' && <Timeline file={file} />}
        {section === 'identity' && <section className="stack"><div className="file-section-heading"><h3>Dados cadastrais</h3></div>{fields(['identity', 'routine'])}</section>}
        {section === 'clinical' && <section className="stack"><div className="file-section-heading"><h3>Histórico clínico</h3></div>{fields(['health', 'food', 'notes'])}</section>}

        {section === 'measurements' && <AssessmentSection patient={patient} entries={file.measurements} readOnly={archived}
          onSave={(entry) => run(() => actions.addEntry('measurements', entry), 'Avaliação salva.')}
          onRemove={(entry) => remove('measurements', entry.id, `a avaliação de ${dayLabel(entry.date)}`)} />}

        {section === 'plans' && (renderDiet && !archived ? renderDiet(patient.id) : <section className="stack"><div className="file-section-heading"><h3>Dietas</h3></div>
          {file.plans === null ? <div className="empty-panel"><p>Os planos ainda não ficam salvos na conta do consultório. Eles entram na etapa de dietas.</p></div> : file.plans.length === 0 ? <div className="empty-panel"><p>Nenhum plano salvo.</p></div>
            : <div className="history-list">{file.plans.map((plan) => { const totals = totalsForFoods(plan.meals.flatMap((meal) => meal.foods)); return <article className="history-card" key={plan.id}><Plate totals={totals} /><div><h4>{plan.name}</h4><p>Versão {plan.versionNumber}, {dayLabel(plan.savedAt)}</p><p>{plan.meals.length} {plan.meals.length === 1 ? 'refeição' : 'refeições'}{totals.availability.calories && `, ${formatNumber(Math.round(totals.calories))} kcal`}</p></div></article> })}</div>}
        </section>)}

        {section === 'training' && renderTraining?.(patient.id)}

        {section === 'consultations' && <EntrySection title="Histórico de consultas" addLabel="Registrar consulta" readOnly={archived} count={file.consultations.length} empty="Nenhuma consulta registrada." fields={consultationFields}
          onAdd={(values) => run(() => actions.addEntry('consultations', { id: makeId(), patientId: patient.id, date: values.date, kind: values.kind, notes: values.notes, conduct: values.conduct, nextDate: values.nextDate }), 'Consulta registrada.')}>
          <div className="stack">{file.consultations.map((item) => <article className="panel consultation" key={item.id}><header><h4>{item.kind}</h4><time dateTime={item.date}>{dayLabel(item.date)}</time></header><p>{item.notes}</p>{item.conduct && <div><strong>Conduta</strong><p>{item.conduct}</p></div>}<footer><span>{item.nextDate && `Retorno previsto para ${dayLabel(item.nextDate)}`}</span>{!archived && <button className="text-action" onClick={() => remove('consultations', item.id, `a consulta de ${dayLabel(item.date)}`)}>Remover</button>}</footer></article>)}</div>
        </EntrySection>}

        {section === 'evolution' && <AssessmentEvolution patient={patient} entries={file.measurements} onExport={(selection) => void run(async () => { await actions.logExport(patient.id); download(makeAssessmentPdf(patient, selection), `avaliacao-${selection.current.date}.pdf`) }, 'Relatório gerado. O arquivo tem dados de saúde, guarde com cuidado.')} />}

        {section === 'diary' && <EntrySection title="Diário alimentar" addLabel="Novo registro" readOnly={archived} count={file.diary.length} empty="Anote aqui o que a pessoa relatou que comeu." fields={diaryFields}
          onAdd={(values) => run(() => actions.addEntry('diary', { id: makeId(), patientId: patient.id, date: values.date, time: values.time, meal: values.meal, description: values.description, notes: values.notes }), 'Registro salvo no diário.')}>
          <div className="panel file-list">{file.diary.map((item) => <article className="record-row" key={item.id}><div><strong>{dayLabel(item.date)}{item.time && `, ${item.time}`}{item.meal && `, ${item.meal}`}</strong><span>{item.description}</span>{item.notes && <small>{item.notes}</small>}</div>{!archived && <button className="text-action" onClick={() => remove('diary', item.id, 'este registro do diário')}>Remover</button>}</article>)}</div>
        </EntrySection>}

        {section === 'goals' && <EntrySection title="Metas" addLabel="Nova meta" readOnly={archived} count={file.goals.length} empty="Nenhuma meta combinada." fields={goalFields}
          onAdd={(values) => run(() => actions.addEntry('goals', { id: makeId(), patientId: patient.id, date: values.date, title: values.title, details: values.details, dueDate: values.dueDate, status: 'open', closedOn: '' }), 'Meta salva.')}>
          <div className="panel file-list">{[...file.goals].sort((a, b) => Number(a.status !== 'open') - Number(b.status !== 'open')).map((goal) => <article className={`record-row goal-${goal.status}`} key={goal.id}><div><strong>{goal.title}</strong>{goal.details && <span>{goal.details}</span>}<small>{goal.status === 'open' ? goal.dueDate ? `Prazo: ${dayLabel(goal.dueDate)}${goal.dueDate < localToday() ? ' (vencido)' : ''}` : `Combinada em ${dayLabel(goal.date)}` : `${goal.status === 'done' ? 'Alcançada' : 'Encerrada'} em ${dayLabel(goal.closedOn)}`}</small>
            {goal.status === 'open' && !archived && <div className="actions"><button className="button button-secondary" disabled={busy} onClick={() => closeGoal(goal, 'done')}>Alcançada</button><button className="button button-plain" disabled={busy} onClick={() => closeGoal(goal, 'dropped')}>Encerrar</button></div>}</div>{!archived && <button className="text-action" onClick={() => remove('goals', goal.id, `a meta “${goal.title}”`)}>Remover</button>}</article>)}</div>
        </EntrySection>}

        {section === 'documents' && <EntrySection title="Documentos" addLabel="Anexar documento" readOnly={archived} count={file.documents.length} empty="Anexe exames, laudos, receitas e termos assinados." fields={documentFields}
          onAdd={async (values, upload) => {
            if (!upload) { onNotice('Escolha um arquivo.'); return false }
            if (!documentTypes.includes(upload.type)) { onNotice('Use um arquivo PDF, JPG, PNG ou WebP.'); return false }
            if (upload.size > 10 * 1024 * 1024) { onNotice('O arquivo passa de 10 MB. Reduza o tamanho e tente de novo.'); return false }
            return run(() => actions.addDocument({ id: makeId(), patientId: patient.id, date: values.date, title: values.title, kind: values.kind, fileName: upload.name, mimeType: upload.type, size: upload.size }, upload), 'Documento anexado.')
          }}>
          <div className="panel file-list">{file.documents.map((item) => <article className="record-row" key={item.id}><div><strong>{item.title}</strong><span>{item.kind}, {dayLabel(item.date)}</span><small>{item.fileName}, {item.size < 1024 * 1024 ? `${Math.max(1, Math.round(item.size / 1024))} KB` : `${formatNumber(item.size / 1024 / 1024)} MB`}</small></div><div className="row-actions"><button className="text-action" onClick={() => void openDocument(item.id)}>Abrir</button>{!archived && <button className="text-action" onClick={() => remove('documents', item.id, `o documento “${item.title}”`)}>Remover</button>}</div></article>)}</div>
        </EntrySection>}

        {section === 'privacy' && <PrivacySection patient={patient} records={file.privacy} onAdd={(record) => run(() => actions.addPrivacy(record), 'Registro de privacidade salvo.')} onRevoke={(record, reason) => run(() => actions.revokePrivacy(record, reason), record.legalBasis === 'consent' ? 'Consentimento revogado.' : 'Registro encerrado.')} />}
      </div>
    </div>
  </div>
}

function Timeline({ file }: { file: PatientFile }) {
  const [kind, setKind] = useState<TimelineKind | ''>('')
  const items = useMemo(() => buildTimeline(file), [file])
  const present = (Object.keys(timelineKinds) as TimelineKind[]).filter((id) => items.some((item) => item.kind === id))
  const months = new Map<string, typeof items>()
  items.filter((item) => !kind || item.kind === kind).forEach((item) => {
    const month = new Date(item.at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    months.set(month, [...(months.get(month) ?? []), item])
  })
  return <section className="stack">
    <div className="file-section-heading"><h3>Linha do tempo</h3>{present.length > 1 && <label>Mostrar<select value={kind} onChange={(event) => setKind(event.target.value as TimelineKind | '')}><option value="">Tudo</option>{present.map((id) => <option key={id} value={id}>{timelineKinds[id]}</option>)}</select></label>}</div>
    {items.length === 0 ? <div className="empty-panel"><p>Consultas, avaliações, planos, metas e mudanças no cadastro aparecem aqui em ordem de data.</p></div> : [...months].map(([month, entries]) => <div className="timeline-month" key={month}><h4>{month}</h4><ol>{entries.map((item) => <li key={item.id} data-kind={item.kind}><time dateTime={item.at}>{new Date(item.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</time><div><strong>{item.title}</strong>{item.text && <p>{item.text}</p>}</div></li>)}</ol></div>)}
  </section>
}
