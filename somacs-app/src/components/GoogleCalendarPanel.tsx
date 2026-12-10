import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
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
import { CalendarMonth } from './CalendarMonth'
import { eventsOn, monthDays } from './calendarDates'

interface EventForm {
  summary: string
  date: string
  startsAt: string
  endsAt: string
  description: string
}

const emptyForm: EventForm = { summary: '', date: '', startsAt: '', endsAt: '', description: '' }

function inputDate(day: Date) {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** Busca tudo o que aparece na grade do mês, inclusive os dias vizinhos. */
function loadMonth(token: string, month: Date) {
  const days = monthDays(month)
  const last = days[days.length - 1]
  return listGoogleCalendarEvents(token, days[0], new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))
}

function eventTime(event: GoogleCalendarEvent) {
  if (!event.start.dateTime) return 'Dia inteiro'
  const start = new Date(event.start.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const end = event.end.dateTime ? new Date(event.end.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''
  return end ? `${start}–${end}` : start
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
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(() => new Date())
  const latestRequest = useRef(0)

  const updateEvents = useCallback(async (token: string) => {
    const request = ++latestRequest.current
    setLoading(true)
    setError('')
    try {
      const found = await loadMonth(token, month)
      if (request === latestRequest.current) setEvents(found)
      setConnected(Boolean(getGoogleCalendarToken()))
    } catch (cause) {
      setConnected(Boolean(getGoogleCalendarToken()))
      if (request === latestRequest.current) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os eventos.')
    } finally {
      if (request === latestRequest.current) setLoading(false)
    }
  }, [month])

  useEffect(() => {
    const token = getGoogleCalendarToken()
    if (token) void updateEvents(token)
  }, [updateEvents])

  async function connectAndLoad() {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const token = await authorizeGoogleCalendar()
      setConnected(true)
      setEvents(await loadMonth(token, month))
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
      const day = new Date(`${form.date}T12:00:00`)
      setSelected(day)
      setForm(emptyForm)
      setFormOpen(false)
      setNotice('Compromisso salvo na sua Agenda Google.')
      // em outro mês, a troca de mês já recarrega os compromissos
      if (day.getMonth() === month.getMonth() && day.getFullYear() === month.getFullYear()) await updateEvents(token)
      else { setEvents([]); setMonth(new Date(day.getFullYear(), day.getMonth(), 1)) }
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

  const dayEvents = eventsOn(events, selected)

  return <div className="google-calendar-page">
    {!isGoogleCalendarConfigured ? <section className="panel google-calendar-setup" role="status">
      <div className="google-calendar-setup-icon"><AlertCircle size={19} /></div>
      <div><h3>Falta configurar o acesso do Google no BozzFit</h3><p>Mesmo que você já tenha conectado o Google Agenda ao ChatGPT, o site BozzFit precisa de um Client ID próprio. Crie um OAuth Client para Web no <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud Console</a>. Depois, salve o ID em <code>somacs-app/.env.local</code> como <code>VITE_GOOGLE_CLIENT_ID=seu-id</code>. O guia completo está no arquivo <code>docs/google-agenda.md</code>.</p><p>O BozzFit pede acesso para ler e criar eventos na agenda principal. O token fica apenas na memória durante esta sessão.</p></div>
    </section> : <>
      <div className="google-calendar-toolbar">
        <button className="button button-primary" type="button" aria-expanded={formOpen} onClick={() => { if (!formOpen) setForm({ ...form, date: inputDate(selected) }); setFormOpen(!formOpen); setError(''); setNotice('') }}><Plus size={16} />Novo compromisso</button>
        {!connected ? <button className="button button-secondary" type="button" onClick={connectAndLoad} disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <CalendarDays size={16} />}Conectar Google Agenda</button> : <>
          <button className="button button-secondary" type="button" onClick={refreshEvents} disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={15} />}Atualizar</button>
          <button className="google-calendar-disconnect" type="button" onClick={disconnect}><Unplug size={15} />Desconectar</button>
        </>}
      </div>

      {formOpen && <form className="panel google-calendar-form" onSubmit={saveEvent}>
        <div className="panel-heading"><div><h3>Novo compromisso</h3></div></div>
        <label>Título<input autoFocus maxLength={120} placeholder="Consulta" value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} required /></label>
        <div className="google-calendar-form-row">
          <label>Data<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
          <label>Início<input type="time" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} required /></label>
          <label>Fim<input type="time" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} required /></label>
        </div>
        <label>Observações <span>(opcional)</span><textarea maxLength={1000} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Detalhes do evento" /></label>
        <p className="google-calendar-privacy">O título e as observações serão enviados ao Google Agenda. Evite incluir dados clínicos sensíveis.</p>
        <div className="google-calendar-form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Salvar compromisso</button><button className="button button-secondary" type="button" onClick={() => { setFormOpen(false); setError('') }}>Cancelar</button></div>
      </form>}
    </>}

    {error && <div className="google-calendar-message is-error" role="alert"><AlertCircle size={16} />{error}</div>}
    {notice && <div className="google-calendar-message is-success" role="status">{notice}</div>}

    {isGoogleCalendarConfigured && !connected && <div className="google-calendar-message is-error" role="status"><AlertCircle size={16} />Agenda desconectada: seus compromissos não aparecem. Toque em Conectar Google Agenda.</div>}

    <div className="calendar-layout">
      <CalendarMonth month={month} selected={selected} events={events} onMonth={(next) => { setEvents([]); setMonth(next); setSelected(next) }} onSelect={(day) => { setSelected(day); if (day.getMonth() !== month.getMonth()) { setEvents([]); setMonth(new Date(day.getFullYear(), day.getMonth(), 1)) } }} />

      <section className="google-calendar-events">
      <div className="google-calendar-section-heading"><div><h2>{selected.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2></div>{loading && <LoaderCircle className="spin" size={18} />}</div>
      {!connected ? <div className="panel google-calendar-empty"><p>Conecte a Google Agenda para ver os compromissos deste dia.</p></div> : dayEvents.length === 0 ? <div className="panel google-calendar-empty"><p>{loading ? 'Carregando sua agenda…' : 'Nenhum compromisso neste dia.'}</p></div> : <div className="google-calendar-day-events">{dayEvents.map((event) => <article className="panel google-calendar-event" key={event.id}><time>{eventTime(event)}</time><div className="google-calendar-event-copy"><strong>{event.summary || 'Sem título'}</strong>{event.description && <p>{event.description}</p>}</div>{event.htmlLink && <a href={event.htmlLink} target="_blank" rel="noreferrer" aria-label="Abrir evento no Google Agenda"><ExternalLink size={16} /></a>}</article>)}</div>}
      <p className="google-calendar-footnote">Os eventos são lidos do Google no momento da consulta e não ficam salvos no BozzFit.</p>
    </section>
    </div>
  </div>
}
