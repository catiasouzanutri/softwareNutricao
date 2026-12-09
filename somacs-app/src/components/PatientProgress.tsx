import { useState, type ChangeEvent, type ReactNode } from 'react'
import type { AppData, ProgressPhoto } from '../types'
import { makeId } from '../storage'

export function PatientProgress({ data, patientId, onData }: { data: AppData; patientId: string; onData: (data: AppData) => void }) {
  const [consent, setConsent] = useState(false)
  const [photoDate, setPhotoDate] = useState(new Date().toISOString().slice(0, 10))
  const dateLabel = (date: string) => new Intl.DateTimeFormat('pt-BR').format(new Date(`${date}T12:00:00`))
  const measurements = data.measurements.filter((item) => item.patientId === patientId).sort((a,b) => b.date.localeCompare(a.date))
  const training = data.trainingEntries.filter((item) => item.patientId === patientId).sort((a,b) => b.date.localeCompare(a.date))
  const logs = data.nutritionLogs.filter((item) => item.patientId === patientId).sort((a,b) => b.date.localeCompare(a.date))
  const photos = data.progressPhotos.filter((item) => item.patientId === patientId).sort((a,b) => a.date.localeCompare(b.date))

  async function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !consent) return
    try {
      const source = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file) })
      const image = new Image(); image.src = source
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject })
      const scale = Math.min(1, 900 / Math.max(image.width, image.height)); const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale); canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      const photo: ProgressPhoto = { id: makeId(), patientId, date: photoDate, imageData: canvas.toDataURL('image/jpeg', .68) }
      onData({ ...data, progressPhotos: [...data.progressPhotos, photo] })
    } catch { window.alert('Não foi possível carregar esta foto. Tente outra imagem.') }
  }

  return <section className="patient-progress">
    <header className="patient-progress-heading"><p className="eyebrow">ACOMPANHAMENTO</p><h2>Sua evolução</h2><p>Registros informados no SOMACS. Eles ajudam a acompanhar o histórico e não substituem avaliação profissional.</p></header>
    <div className="patient-progress-grid">
      <ExpandableCard title="Peso e medidas" summary={measurements[0] ? `${measurements.length} registro(s) · mais recente ${measurements[0].weight ? `${measurements[0].weight} kg` : dateLabel(measurements[0].date)}` : 'Ver histórico de medidas'}>
        {measurements.length ? measurements.map((m)=><div className="patient-progress-row" key={m.id}><strong>{dateLabel(m.date)}{m.weight&&` · ${m.weight} kg`}</strong><span>{[['Cintura',m.waist],['Quadril',m.hip],['Tórax',m.chest],['Braço',m.arm],['Coxa',m.thigh]].filter(([,value])=>value).map(([label,value])=>`${label}: ${value} cm`).join(' · ') || 'Sem outras medidas registradas'}</span></div>) : <p>Ainda não há peso ou medidas registrados.</p>}
      </ExpandableCard>
      <ExpandableCard title="Cargas nos exercícios" summary={training.length ? `${new Set(training.map((entry)=>entry.exercise.toLocaleLowerCase())).size} exercício(s) com registros` : 'Ver histórico de cargas'}>
        {training.length ? Array.from(new Set(training.map((entry)=>entry.exercise.toLocaleLowerCase()))).map((name)=>{const records=training.filter((entry)=>entry.exercise.toLocaleLowerCase()===name);return <div className="patient-progress-row" key={name}><strong>{records[0].exercise}</strong><span>Agora: {records[0].load||'—'} kg · {records[0].reps||'—'} rep · {dateLabel(records[0].date)}</span>{records[1]&&<small>Anterior: {records[1].load||'—'} kg · {records[1].reps||'—'} rep ({dateLabel(records[1].date)})</small>}</div>}) : <p>Ainda não há registros de treino.</p>}
      </ExpandableCard>
      <ExpandableCard title="Alimentação e recuperação" summary={logs.length ? `${logs.length} registro(s) disponível(is)` : 'Ver registros de alimentação'}>
        {logs.length ? logs.map((l)=><div className="patient-progress-row" key={l.id}><strong>{dateLabel(l.date)}</strong><span>Adesão {l.adherence||'—'} · fome {l.hunger||'—'} · saciedade {l.satiety||'—'} · recuperação {l.recovery||'—'} / 5</span>{l.notes&&<small>{l.notes}</small>}</div>) : <p>Ainda não há registros de alimentação ou recuperação.</p>}
      </ExpandableCard>
      <ExpandableCard title="Fotos quinzenais" summary={photos.length ? `${photos.length} foto(s) · tocar para adicionar ou comparar` : 'Tocar para adicionar fotos'} className="patient-photo-card">
        <p>Adicione fotos a cada 15 dias para comparar sua evolução. Elas ficam salvas neste aparelho e também entram no backup JSON.</p><label className="patient-consent"><input type="checkbox" checked={consent} onChange={(e)=>setConsent(e.target.checked)} />Autorizo guardar minhas fotos neste aparelho.</label><label className="field-label patient-photo-date">Data da foto<input type="date" value={photoDate} onChange={(e)=>setPhotoDate(e.target.value)} /></label><label className="button button-primary patient-photo-upload">Adicionar foto<input type="file" accept="image/*" disabled={!consent} onChange={addPhoto} /></label>{photos.length>0&&<><p className="photo-interval">{photos.length>1?`Intervalo entre as duas últimas fotos: ${Math.round((new Date(`${photos[photos.length-1].date}T12:00:00`).getTime()-new Date(`${photos[photos.length-2].date}T12:00:00`).getTime())/86400000)} dias.`:'Adicione outra foto em cerca de 15 dias para comparar.'}</p><div className="patient-photo-comparison">{photos.slice(-2).map((photo)=><figure key={photo.id}><img src={photo.imageData} alt={`Foto de evolução de ${dateLabel(photo.date)}`} /><figcaption>{dateLabel(photo.date)}</figcaption></figure>)}</div></>}</ExpandableCard>
    </div>
  </section>
}

function ExpandableCard({ title, summary, className = '', children }: { title: string; summary: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <article className={`patient-progress-card ${className} ${open ? 'is-open' : ''}`}>
    <button className="patient-progress-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><span><strong>{title}</strong><small>{summary}</small></span><span className="patient-progress-chevron" aria-hidden="true">{open ? '−' : '+'}</span></button>
    {open && <div className="patient-progress-content">{children}</div>}
  </article>
}
