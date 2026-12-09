import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, CalendarDays, ExternalLink, LoaderCircle, Plus, RefreshCw, Unplug } from 'lucide-react'
import {
  authorizeGoogleCalendar,
  clearGoogleCalendarToken,
  createGoogleCalendarEvent,
  getGoogleCalendarToken,
  isGoogleCalendarConfigured,
  listGoogleCalendarEvents,
  type GoogleCalendarEvent,
} from '../googleCalendar'

interface EventForm {
  summary: string
  date: string
  startsAt: string
  endsAt: string
  description: string
}

const emptyForm: EventForm = { summary: '', date: '', startsAt: '', endsAt: '', description: '' }

function eventDate(event: GoogleCalendarEvent) {
  const value = event.start.dateTime ?? event.start.date
  if (!value) return new Date(NaN)
  return new Date(event.start.dateTime ? value : `${value}T12:00:00`)
}

function eventTime(event: GoogleCalendarEvent) {
  if (!event.start.dateTime) return 'Dia inteiro'
  const start = new Date(event.start.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const end = event.end.dateTime ? new Date(event.end.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''
  return end ? `${start}–${end}` : start
}

function eventDayLabel(date: Date) {
  return date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

function groupEvents(events: GoogleCalendarEvent[]) {
  const groups = new Map<string, { date: Date; events: GoogleCalendarEvent[] }>()
  for (const event of events) {
    const date = eventDate(event)
    if (Number.isNaN(date.valueOf())) continue
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    const group = groups.get(key) ?? { date, events: [] }
    group.events.push(event)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export function GoogleCalendarPanel() {
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([])
  const [connected, setConnected] = useState(Boolean(getGoogleCalendarToken()))
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<EventForm>(emptyForm)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function updateEvents(token: string) {
    setLoading(true)
    setError('')
    try {
      setEvents(await listGoogleCalendarEvents(token))
      setConnected(Boolean(getGoogleCalendarToken()))
    } catch (cause) {
      setConnected(Boolean(getGoogleCalendarToken()))
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os eventos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const token = getGoogleCalendarToken()
    if (token) void updateEvents(token)
  }, [])

  async function connectAndLoad() {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const token = await authorizeGoogleCalendar()
      setConnected(true)
      setEvents(await listGoogleCalendarEvents(token))
      setNotice('Google Agenda conectado neste navegador.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível conectar ao Google Agenda.')
    } finally {
      setLoading(false)
    }
  }

  async function refreshEvents() {
    const token = getGoogleCalendarToken()
    if (token) { await updateEvents(token); return }
    await connectAndLoad()
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.summary.trim() || !form.date || !form.startsAt || !form.endsAt) {
      setError('Preencha o título, a data e os horários de início e fim.')
      return
    }
    if (new Date(`${form.date}T${form.endsAt}`) <= new Date(`${form.date}T${form.startsAt}`)) {
      setError('O horário de fim precisa ser depois do horário de início.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      const token = getGoogleCalendarToken() ?? await authorizeGoogleCalendar()
      setConnected(true)
      await createGoogleCalendarEvent(token, form)
      setForm(emptyForm)
      setFormOpen(false)
      setNotice('Evento criado na agenda principal do Google.')
      await updateEvents(token)
    } catch (cause) {
      setConnected(Boolean(getGoogleCalendarToken()))
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar o evento.')
    } finally {
      setSaving(false)
    }
  }

  function disconnect() {
    clearGoogleCalendarToken()
    setConnected(false)
    setEvents([])
    setNotice('A conexão foi limpa deste navegador. A permissão concedida pode ser revogada nas configurações da sua Conta Google.')
    setError('')
  }

  const groups = groupEvents(events)

  return <div className="google-calendar-page">
    <section className="panel google-calendar-connection">
      <span className="google-calendar-icon"><CalendarDays size={21} /></span>
      <div className="google-calendar-connection-copy">
        <p className="panel-kicker">AGENDA PESSOAL</p>
        <h2>Google Agenda principal</h2>
        <p>{connected ? 'Conectado neste navegador. Eventos não são copiados para o armazenamento local.' : 'Veja os próximos 30 dias e crie eventos diretamente na sua agenda Google.'}</p>
      </div>
      {connected && <span className="google-calendar-connected"><span />Conectado</span>}
    </section>

    {!isGoogleCalendarConfigured ? <section className="panel google-calendar-setup" role="status">
      <div className="google-calendar-setup-icon"><AlertCircle size={19} /></div>
      <div><h3>Falta configurar o acesso do Google no SOMACS</h3><p>Mesmo que você já tenha conectado o Google Agenda ao ChatGPT, o site SOMACS precisa de um Client ID próprio. Crie um OAuth Client para Web no <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud Console</a>. Depois, salve o ID em <code>somacs-app/.env.local</code> como <code>VITE_GOOGLE_CLIENT_ID=seu-id</code>. O guia completo está no arquivo <code>docs/google-agenda.md</code>.</p><p>O SOMACS pede acesso para ler e criar eventos na agenda principal. O token fica apenas na memória durante esta sessão.</p></div>
    </section> : <>
      <div className="google-calendar-toolbar">
        {!connected ? <button className="button button-primary" type="button" onClick={connectAndLoad} disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <CalendarDays size={16} />}Conectar Google Agenda</button> : <>
          <button className="button button-secondary" type="button" onClick={() => { setFormOpen(!formOpen); setError(''); setNotice('') }}><Plus size={16} />Novo evento</button>
          <button className="button button-secondary" type="button" onClick={refreshEvents} disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={15} />}Atualizar</button>
          <button className="google-calendar-disconnect" type="button" onClick={disconnect}><Unplug size={15} />Desconectar</button>
        </>}
      </div>

      {formOpen && connected && <form className="panel google-calendar-form" onSubmit={saveEvent}>
        <div className="panel-heading"><div><p className="panel-kicker">NOVO EVENTO</p><h3>Adicionar à agenda principal</h3></div></div>
        <label>Título<input autoFocus maxLength={120} placeholder="Consulta" value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} required /></label>
        <div className="google-calendar-form-row">
          <label>Data<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
          <label>Início<input type="time" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} required /></label>
          <label>Fim<input type="time" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} required /></label>
        </div>
        <label>Observações <span>(opcional)</span><textarea maxLength={1000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Detalhes do evento" /></label>
        <p className="google-calendar-privacy">O título e as observações serão enviados ao Google Agenda. Evite incluir dados clínicos sensíveis.</p>
        <div className="google-calendar-form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Criar evento</button><button className="button button-secondary" type="button" onClick={() => { setFormOpen(false); setError('') }}>Cancelar</button></div>
      </form>}
    </>}

    {error && <div className="google-calendar-message is-error" role="alert"><AlertCircle size={16} />{error}</div>}
    {notice && <div className="google-calendar-message is-success" role="status">{notice}</div>}

    {isGoogleCalendarConfigured && connected && <section className="google-calendar-events">
      <div className="google-calendar-section-heading"><div><p className="panel-kicker">PRÓXIMOS 30 DIAS</p><h2>Seus eventos</h2></div><span>{events.length} {events.length === 1 ? 'evento' : 'eventos'}</span></div>
      {loading && events.length === 0 ? <div className="panel google-calendar-empty"><LoaderCircle className="spin" size={21} /><p>Carregando sua agenda…</p></div> : groups.length === 0 ? <div className="panel google-calendar-empty"><CalendarDays size={24} /><strong>Nenhum evento nos próximos 30 dias</strong><p>Quando houver compromissos na agenda principal, eles aparecerão aqui.</p></div> : groups.map((group) => <section className="google-calendar-day" key={`${group.date.toISOString().slice(0, 10)}`}><h3>{eventDayLabel(group.date)}</h3><div className="google-calendar-day-events">{group.events.map((event) => <article className="panel google-calendar-event" key={event.id}><time>{eventTime(event)}</time><div className="google-calendar-event-copy"><strong>{event.summary || 'Sem título'}</strong>{event.description && <p>{event.description}</p>}</div>{event.htmlLink && <a href={event.htmlLink} target="_blank" rel="noreferrer" aria-label="Abrir evento no Google Agenda"><ExternalLink size={16} /></a>}</article>)}</div></section>)}
      <p className="google-calendar-footnote">Os eventos são lidos do Google no momento da consulta e não ficam salvos no SOMACS.</p>
    </section>}
  </div>
}
