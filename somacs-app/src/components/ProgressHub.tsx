import { useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react'
import { AssessmentEvolution } from '../anthropometry/AssessmentEvolution'
import { makeAssessmentPdf } from '../anthropometry/assessmentPdf'
import { AssessmentSection } from '../anthropometry/AssessmentSection'
import { download } from '../patients/exportPatient'
import { localActions } from '../patients/localPatients'
import type { AppData, BiweeklyReport, MainScreen, ProgressPhoto, TrainingEntry } from '../types'
import { makeId } from '../storage'

type Props = { screen: MainScreen; data: AppData; patientId: string; onData: Dispatch<SetStateAction<AppData>> }
const today = () => new Date().toISOString().slice(0, 10)
const dateLabel = (date: string) => new Intl.DateTimeFormat('pt-BR').format(new Date(`${date}T12:00:00`))

export function ProgressHub({ screen, data, patientId, onData }: Props) {
  const [consent, setConsent] = useState(false)
  const [photoDate, setPhotoDate] = useState(today())
  const [feedback, setFeedback] = useState('')
  const patient = data.patients.find((item) => item.id === patientId)
  const actions = localActions(data, onData)
  const update = <K extends keyof AppData>(key: K, value: AppData[K]) => onData({ ...data, [key]: value })
  const add = <T extends { id: string; patientId: string }>(key: 'trainingEntries'|'measurements'|'nutritionLogs'|'trainingAdjustments', item: T) => update(key, [...data[key], item] as AppData[typeof key])
  const remove = (key: 'trainingEntries'|'measurements'|'nutritionLogs'|'trainingAdjustments', id: string) => update(key, data[key].filter((item) => item.id !== id) as AppData[typeof key])
  const patientRecords = <T extends { patientId: string }>(items: T[]) => items.filter((item) => item.patientId === patientId)
  const entries = patientRecords(data.trainingEntries).sort((a,b) => b.date.localeCompare(a.date))
  const measures = patientRecords(data.measurements).sort((a,b) => b.date.localeCompare(a.date))
  const logs = patientRecords(data.nutritionLogs).sort((a,b) => b.date.localeCompare(a.date))
  const adjustments = patientRecords(data.trainingAdjustments).sort((a,b) => b.date.localeCompare(a.date))
  const photos = patientRecords(data.progressPhotos).sort((a,b) => a.date.localeCompare(b.date))
  const exerciseGroups = Array.from(new Set(entries.map((entry) => entry.exercise.toLocaleLowerCase()))).map((name) => entries.filter((entry) => entry.exercise.toLocaleLowerCase() === name))
  function saveTraining(event: ChangeEvent<HTMLFormElement>) { event.preventDefault(); const f = new FormData(event.currentTarget); add('trainingEntries', { id: makeId(), patientId, date: String(f.get('date')), exercise: String(f.get('exercise')), sets: String(f.get('sets')), reps: String(f.get('reps')), load: String(f.get('load')), difficulty: String(f.get('difficulty')), notes: String(f.get('notes')) }); event.currentTarget.reset() }
  function saveNutrition(event: ChangeEvent<HTMLFormElement>) { event.preventDefault(); const f = new FormData(event.currentTarget); add('nutritionLogs', { id: makeId(), patientId, date: String(f.get('date')), adherence: String(f.get('adherence')), hunger: String(f.get('hunger')), satiety: String(f.get('satiety')), recovery: String(f.get('recovery')), notes: String(f.get('notes')) }); event.currentTarget.reset() }
  function saveAdjustment(event: ChangeEvent<HTMLFormElement>) { event.preventDefault(); const f = new FormData(event.currentTarget); add('trainingAdjustments', { id: makeId(), patientId, date: String(f.get('date')), exercise: String(f.get('exercise')), change: String(f.get('change')), reason: String(f.get('reason')), result: String(f.get('result')) }); event.currentTarget.reset() }
  async function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file || !consent) return
    const url = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })
    const image = new Image(); image.src = url
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
    const scale = Math.min(1, 900 / Math.max(image.width, image.height)); const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale); canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    const photo: ProgressPhoto = { id: makeId(), patientId, date: photoDate, imageData: canvas.toDataURL('image/jpeg', .68) }
    update('progressPhotos', [...data.progressPhotos, photo])
  }
  function makeReview() {
    const start = new Date(); start.setDate(start.getDate() - 13); const startDate = start.toISOString().slice(0,10); const endDate = today()
    const recentTrain = entries.filter((e) => e.date >= startDate && e.date <= endDate); const recentMeasures = measures.filter((e) => e.date >= startDate && e.date <= endDate); const recentLogs = logs.filter((e) => e.date >= startDate && e.date <= endDate)
    const points: string[] = []
    if (!recentTrain.length) points.push('Sem registros de treino neste período para avaliar progressão ou dificuldades.')
    const grouped = new Map<string, TrainingEntry[]>(); recentTrain.forEach((e) => grouped.set(e.exercise.toLocaleLowerCase(), [...(grouped.get(e.exercise.toLocaleLowerCase()) ?? []), e]))
    grouped.forEach((_, name) => { const all = entries.filter((e) => e.exercise.toLocaleLowerCase() === name).slice(0,3); if (all.length === 3 && all.every((e) => e.load === all[0].load && e.reps === all[0].reps)) points.push(`Sem mudança de carga e repetições nos 3 últimos registros de ${all[0].exercise}. Vale revisar o contexto e as dificuldades relatadas.`) })
    if (recentMeasures.length < 2) points.push('Poucos registros de medidas no período para comparar tendência.')
    if (!recentLogs.length) points.push('Sem registros de adesão, fome, saciedade e recuperação neste período.')
    else { const mean = (key: 'adherence'|'hunger'|'satiety'|'recovery') => recentLogs.reduce((s,l)=>s+(Number(l[key])||0),0)/recentLogs.length; if (mean('adherence') < 3) points.push('Adesão registrada abaixo do meio da escala; considerar dificuldades e contexto descritos.') ; if (mean('hunger') >= 4) points.push('Fome frequentemente alta nos registros.'); if (mean('recovery') <= 2) points.push('Recuperação frequentemente baixa nos registros.') }
    if (!points.length) points.push('Os registros não sinalizaram pontos de atenção automáticos neste período. Revise o contexto e suas observações.')
    const summary = `${recentTrain.length} registros de treino · ${recentMeasures.length} registros de medidas · ${recentLogs.length} registros de alimentação/recuperação.`
    const report: BiweeklyReport = { id: makeId(), patientId, startDate, endDate, generatedAt: new Date().toISOString(), summary, attentionPoints: points, feedback }
    update('reports', [report, ...data.reports]); setFeedback('')
  }

  return <section className="stack">
    {screen === 'training' && <>
      <form className="tracking-form" onSubmit={saveTraining}><h2>Novo registro de exercício</h2><div className="tracking-fields"><label>Data<input name="date" type="date" defaultValue={today()} required /></label><label>Exercício<input name="exercise" placeholder="Ex.: agachamento" required /></label><label>Séries<input name="sets" inputMode="numeric" placeholder="3" /></label><label>Repetições<input name="reps" placeholder="8–10" /></label><label>Carga (kg)<input name="load" inputMode="decimal" placeholder="40" /></label><label>Dificuldade (1–5)<select name="difficulty"><option value="">Sem avaliação</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><label className="wide-field">Dificuldades ou observações<input name="notes" placeholder="Como foi o exercício?" /></label></div><button className="button button-primary">Salvar registro</button></form>
      <form className="tracking-form" onSubmit={saveAdjustment}><h2>Ajuste de treino realizado</h2><p>Registre mudanças que você decidiu fazer e o motivo; o app não prescreve ajustes.</p><div className="tracking-fields"><label>Data<input name="date" type="date" defaultValue={today()} required /></label><label>Exercício<input name="exercise" required /></label><label>Mudança feita<input name="change" placeholder="O que foi ajustado?" required /></label><label>Motivo<input name="reason" placeholder="Por que foi feito?" required /></label><label className="wide-field">Resultado observado<input name="result" placeholder="Preencha depois, se desejar" /></label></div><button className="button button-secondary">Salvar ajuste</button></form>
      <div className="tracking-card"><h2>Progressão por exercício</h2>{exerciseGroups.length ? exerciseGroups.map((group)=><div className="exercise-progress" key={group[0].exercise.toLocaleLowerCase()}><strong>{group[0].exercise}</strong><span>Mais recente: {group[0].load || 'carga não informada'} kg · {group[0].reps || 'repetições não informadas'} repetições</span>{group[1]&&<small>{Number(group[0].load.replace(',','.'))>Number(group[1].load.replace(',','.'))?'Carga aumentou':Number(group[0].load.replace(',','.'))<Number(group[1].load.replace(',','.'))?'Carga diminuiu':'Carga igual'} em relação a {dateLabel(group[1].date)} ({group[1].load || 'sem carga'} kg · {group[1].reps || 'sem reps'} reps).</small>}{!group[1]&&<small>Registre outra sessão para comparar com este exercício.</small>}</div>) : <p className="muted-copy">Os registros aparecerão aqui agrupados por exercício.</p>}</div>
      <div className="tracking-card"><h2>Histórico de sessões e dificuldades</h2>{entries.length ? entries.map(e=><article className="record-row" key={e.id}><div><strong>{e.exercise}</strong><span>{dateLabel(e.date)} · {e.sets || '—'} séries × {e.reps || '—'} · {e.load || '—'} kg {e.difficulty && `· dificuldade ${e.difficulty}/5`}</span>{e.notes&&<small>{e.notes}</small>}</div><button className="text-action" onClick={()=>remove('trainingEntries',e.id)}>Excluir</button></article>) : <p className="muted-copy">Seus registros aparecerão aqui.</p>}</div>
      <div className="tracking-card"><h2>Ajustes registrados</h2>{adjustments.length ? adjustments.map(a=><article className="record-row" key={a.id}><div><strong>{a.exercise}: {a.change}</strong><span>{dateLabel(a.date)} · Motivo: {a.reason}</span>{a.result&&<small>Resultado: {a.result}</small>}</div><button className="text-action" onClick={()=>remove('trainingAdjustments',a.id)}>Excluir</button></article>) : <p className="muted-copy">Nenhum ajuste registrado.</p>}</div>
    </>}
    {screen === 'progress' && <>
      {patient ? <>
        <AssessmentSection patient={patient} entries={measures} readOnly={false}
          onSave={async (entry) => { await actions.addEntry('measurements', entry); return true }}
          onRemove={(entry) => { if (window.confirm(`Remover a avaliação de ${dateLabel(entry.date)}?`)) void actions.removeEntry('measurements', entry.id, patientId) }} />
        <AssessmentEvolution patient={patient} entries={measures} onExport={(selection) => { void actions.logExport(patientId); const file = makeAssessmentPdf(patient, selection); download(file, file.name) }} />
      </> : <p className="muted-copy">Cadastre um paciente para registrar avaliações.</p>}
      <form className="tracking-form" onSubmit={saveNutrition}><h2>Alimentação e recuperação</h2><p>Escala de 1 (pouco) a 5 (muito); adesão descreve como foi seguir o plano.</p><div className="tracking-fields"><label>Data<input name="date" type="date" defaultValue={today()} required /></label>{[['adherence','Adesão ao plano'],['hunger','Fome'],['satiety','Saciedade'],['recovery','Recuperação']].map(([name,label])=><label key={name}>{label}<select name={name}><option value="">Não informado</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}</select></label>)}<label className="wide-field">Observações<input name="notes" placeholder="Contexto, dificuldades ou resultados" /></label></div><button className="button button-primary">Salvar registro</button></form>
      <div className="tracking-card"><h2>Registros de alimentação</h2>{logs.length?logs.map(l=><article className="record-row" key={l.id}><div><strong>{dateLabel(l.date)}</strong><span>Adesão {l.adherence||'—'} · fome {l.hunger||'—'} · saciedade {l.satiety||'—'} · recuperação {l.recovery||'—'} (escala 1–5)</span>{l.notes&&<small>{l.notes}</small>}</div><button className="text-action" onClick={()=>remove('nutritionLogs',l.id)}>Excluir</button></article>):<p className="muted-copy">Nenhum registro de alimentação ainda.</p>}</div>
      <div className="tracking-form"><h2>Fotos de evolução</h2><p>Para comparar quinzenalmente, registre uma foto a cada 15 dias. As imagens ficam neste aparelho e podem aumentar o backup; elas não substituem medidas e outros dados.</p><label className="consent-row"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />Confirmo que desejo guardar minhas fotos de forma privada neste aparelho.</label><label className="field-label photo-date-field">Data da foto<input type="date" value={photoDate} onChange={e=>setPhotoDate(e.target.value)} /></label><label className="button button-secondary upload-button">Adicionar foto<input type="file" accept="image/*" disabled={!consent} onChange={addPhoto} /></label>{photos.length>0&&<><p className="photo-interval">{photos.length > 1 ? `Intervalo entre as duas últimas fotos: ${Math.round((new Date(`${photos[photos.length-1].date}T12:00:00`).getTime()-new Date(`${photos[photos.length-2].date}T12:00:00`).getTime())/86400000)} dias.` : 'Adicione outra foto em cerca de 15 dias para comparar.'}</p><div className="photo-comparison">{photos.slice(-2).map(photo=><figure key={photo.id}><img src={photo.imageData} alt={`Foto de evolução de ${dateLabel(photo.date)}`} /><figcaption>{dateLabel(photo.date)}<button className="text-action" onClick={()=>update('progressPhotos',data.progressPhotos.filter(p=>p.id!==photo.id))}>Excluir</button></figcaption></figure>)}</div></>}</div>
    </>}
    {screen === 'review' && <>
      <div className="tracking-form"><h2>Gerar resumo dos últimos 14 dias</h2><p>O resumo reúne dados registrados. Os pontos são sinalizações para revisão, não diagnóstico ou prescrição.</p><label className="wide-field">Seu retorno sobre os resultados<textarea rows={3} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="O que mudou? O que foi difícil?" /></label><button className="button button-primary" onClick={makeReview}>Gerar revisão quinzenal</button></div>
      <div className="tracking-card"><h2>Revisões salvas</h2>{patientRecords(data.reports).length ? patientRecords(data.reports).map(r=><article className="review-card" key={r.id}><div className="review-heading"><strong>{dateLabel(r.startDate)} – {dateLabel(r.endDate)}</strong><button className="text-action" onClick={()=>update('reports',data.reports.filter(x=>x.id!==r.id))}>Excluir</button></div><p>{r.summary}</p><h3>Pontos para revisar</h3><ul>{r.attentionPoints.map((p,i)=><li key={i}>{p}</li>)}</ul>{r.feedback&&<p><strong>Retorno registrado:</strong> {r.feedback}</p>}<small>Gerado em {dateLabel(r.generatedAt.slice(0,10))}; baseado somente nos registros do app.</small></article>) : <p className="muted-copy">Ainda não há revisões salvas.</p>}</div>
    </>}
  </section>
}
