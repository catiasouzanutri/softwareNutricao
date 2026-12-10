import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { GoogleCalendarEvent } from '../googleCalendar'
import { eventsOn, monthDays, sameDay } from './calendarDates'

const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

interface Props {
  month: Date
  selected: Date
  events: GoogleCalendarEvent[]
  onMonth: (month: Date) => void
  onSelect: (day: Date) => void
}

export function CalendarMonth({ month, selected, events, onMonth, onSelect }: Props) {
  const today = new Date()
  const shift = (step: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + step, 1))

  return <section className="panel month-calendar" aria-label="Calendário">
    <header>
      <h2>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2>
      <div>
        <button type="button" className="button button-secondary" onClick={() => { onMonth(new Date(today.getFullYear(), today.getMonth(), 1)); onSelect(today) }}>Hoje</button>
        <button type="button" className="icon-action" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={20} /></button>
        <button type="button" className="icon-action" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight size={20} /></button>
      </div>
    </header>
    <div className="month-grid">
      {weekdays.map((name) => <span className="month-weekday" key={name} aria-hidden="true">{name}</span>)}
      {monthDays(month).map((day) => {
        const dayEvents = eventsOn(events, day)
        const count = dayEvents.length === 0 ? '' : `, ${dayEvents.length} ${dayEvents.length === 1 ? 'compromisso' : 'compromissos'}`
        return <button type="button" key={day.toISOString()} className="month-day" data-outside={day.getMonth() !== month.getMonth() || undefined} data-today={sameDay(day, today) || undefined} aria-pressed={sameDay(day, selected)} aria-label={`${day.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}${count}`} onClick={() => onSelect(day)}>
          <b>{day.getDate()}</b>
          {dayEvents.slice(0, 2).map((event) => <span className="month-event" key={event.id}>{event.summary || 'Sem título'}</span>)}
          {dayEvents.length > 2 && <span className="month-more">+{dayEvents.length - 2}</span>}
        </button>
      })}
    </div>
  </section>
}
