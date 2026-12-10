import { useCallback, useEffect, useState } from 'react'
import { authorizeGoogleCalendar, getGoogleCalendarToken, isGoogleCalendarConfigured, listGoogleCalendarEvents, type GoogleCalendarEvent } from '../googleCalendar'
import { ageOf } from '../patients/model'
import { formatNumber } from '../storage'
import type { AppData } from '../types'
import { bmiOf, remindersFor, statusOf } from './dashboardData'

interface Props {
  data: AppData
  onOpenPatient: (id: string) => void
  onOpenAgenda: () => void
}

const plain = (value: string) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')
const timeOf = (event: GoogleCalendarEvent) => event.start.dateTime ? new Date(event.start.dateTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Dia todo'

export function Dashboard({ data, onOpenPatient, onOpenAgenda }: Props) {
  const [query, setQuery] = useState('')
  const [events, setEvents] = useState<GoogleCalendarEvent[] | null>(null)
  const [error, setError] = useState('')
  const patients = data.patients.filter((patient) => !patient.archivedAt)
  const found = patients.filter((patient) => plain(`${patient.name} ${patient.goal}`).includes(plain(query.trim())))
  const pending = patients.filter((patient) => statusOf(data, patient.id) === 'Retorno pendente').length
  const reminders = remindersFor(data, patients)

  const loadToday = useCallback(async (token: string) => {
    const now = new Date()
    try {
      setEvents(await listGoogleCalendarEvents(token, new Date(now.getFullYear(), now.getMonth(), now.getDate()), new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar a agenda.')
    }
  }, [])

  useEffect(() => {
    const token = getGoogleCalendarToken()
    if (token) void loadToday(token)
  }, [loadToday])

  async function connect() {
    try { await loadToday(await authorizeGoogleCalendar()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível conectar ao Google Agenda.') }
  }

  return <div className="dashboard">
    <dl className="stat-cards">
      <div><dt>Pacientes cadastrados</dt><dd>{patients.length}</dd></div>
      <div><dt>Consultas hoje</dt><dd>{events ? events.length : '—'}</dd>{!events && <small>Conecte a agenda</small>}</div>
      <div><dt>Retornos pendentes</dt><dd>{pending}</dd></div>
      <div><dt>Recebido no mês</dt><dd>—</dd><small>Financeiro em breve</small></div>
    </dl>

    <div className="dashboard-columns">
      <section className="panel dashboard-patients">
        <h2>Pacientes</h2>
        <input type="search" aria-label="Buscar paciente" placeholder="Buscar por nome ou objetivo..." value={query} onChange={(event) => setQuery(event.target.value)} />
        {found.length === 0 ? <p className="dashboard-empty">{patients.length === 0 ? 'Nenhum paciente cadastrado ainda.' : 'Ninguém encontrado com essa busca.'}</p> : <table>
          <thead><tr><th>Nome</th><th className="optional">Idade</th><th>Objetivo</th><th className="optional">IMC</th><th>Situação</th></tr></thead>
          <tbody>{found.map((patient) => {
            const imc = bmiOf(data, patient.id)
            const status = statusOf(data, patient.id)
            return <tr key={patient.id} onClick={() => onOpenPatient(patient.id)}>
              <td><button type="button">{patient.name}</button></td>
              <td className="optional">{ageOf(patient.birthDate) ?? '—'}</td>
              <td>{patient.goal || '—'}</td>
              <td className="optional">{imc ? formatNumber(imc) : '—'}</td>
              <td><span className="status" data-status={status}>{status}</span></td>
            </tr>
          })}</tbody>
        </table>}
      </section>

      <div className="dashboard-side">
        <section className="panel">
          <h2>Agenda de hoje</h2>
          {error && <p className="dashboard-error" role="alert">{error}</p>}
          {events === null ? <>
            <p className="dashboard-empty">Conecte sua agenda para ver os horários de hoje.</p>
            {isGoogleCalendarConfigured && <button type="button" className="button button-secondary" onClick={() => void connect()}>Conectar Google Agenda</button>}
          </> : events.length === 0 ? <p className="dashboard-empty">Nenhum compromisso hoje.</p> : <ul className="today-list">{events.map((event) => <li key={event.id}><time>{timeOf(event)}</time><span>{event.summary || 'Sem título'}</span></li>)}</ul>}
          <button type="button" className="link-button" onClick={onOpenAgenda}>Ver agenda completa</button>
        </section>
        <section className="panel">
          <h2>Lembretes</h2>
          {reminders.length === 0 ? <p className="dashboard-empty">Nada pendente por aqui.</p> : <ul className="reminder-list">{reminders.slice(0, 6).map((item) => <li key={item.id}><button type="button" onClick={() => onOpenPatient(item.patientId)}><span aria-hidden="true">{item.icon}</span> {item.text}</button></li>)}</ul>}
        </section>
      </div>
    </div>
  </div>
}
