import type { GoogleCalendarEvent } from '../googleCalendar'

/** Semanas completas, de domingo a sábado, que cobrem o mês. */
export function monthDays(month: Date) {
  const year = month.getFullYear()
  const index = month.getMonth()
  const lead = new Date(year, index, 1).getDay()
  const total = Math.ceil((lead + new Date(year, index + 1, 0).getDate()) / 7) * 7
  return Array.from({ length: total }, (_, position) => new Date(year, index, 1 - lead + position))
}

export function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

/** Inclui eventos de vários dias. Em eventos de dia inteiro, o Google manda o fim no dia seguinte. */
export function eventsOn(events: GoogleCalendarEvent[], day: Date) {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate()).valueOf()
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).valueOf()
  const time = (value: { dateTime?: string; date?: string }) => new Date(value.dateTime ?? `${value.date}T00:00:00`).valueOf()
  return events.filter((event) => {
    const start = time(event.start)
    const end = time(event.end)
    return start < to && (end > from || start >= from)
  })
}
