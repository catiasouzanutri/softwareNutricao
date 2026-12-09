const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'
const API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

interface GoogleTokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}

interface GoogleCalendarEvent {
  id: string
  summary?: string
  description?: string
  htmlLink?: string
  status?: string
  start: { dateTime?: string; date?: string; timeZone?: string }
  end: { dateTime?: string; date?: string; timeZone?: string }
}

interface CalendarEventsResponse {
  items?: GoogleCalendarEvent[]
  nextPageToken?: string
}

interface GoogleTokenClient {
  requestAccessToken: () => void
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: GoogleTokenResponse) => void
            error_callback: (error: { type: string; message?: string }) => void
          }) => GoogleTokenClient
        }
      }
    }
  }
}

let tokenClientPromise: Promise<void> | null = null
let accessToken: string | null = null
let tokenExpiresAt = 0

export const isGoogleCalendarConfigured = Boolean(CLIENT_ID)
export type { GoogleCalendarEvent }

export function getGoogleCalendarToken() {
  if (accessToken && Date.now() >= tokenExpiresAt - 30_000) clearGoogleCalendarToken()
  return accessToken
}

export function clearGoogleCalendarToken() {
  accessToken = null
  tokenExpiresAt = 0
}

function loadGoogleIdentityServices() {
  if (window.google?.accounts.oauth2) return Promise.resolve()
  if (tokenClientPromise) return tokenClientPromise

  tokenClientPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      tokenClientPromise = null
      reject(new Error('Não foi possível carregar a autorização do Google. Verifique sua conexão.'))
    }
    document.head.appendChild(script)
  })

  return tokenClientPromise
}

export async function authorizeGoogleCalendar() {
  if (!CLIENT_ID) throw new Error('Configure VITE_GOOGLE_CLIENT_ID para ativar o Google Agenda.')
  await loadGoogleIdentityServices()
  if (!window.google?.accounts.oauth2) throw new Error('A autorização do Google não ficou disponível. Recarregue a página.')

  return new Promise<string>((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: CALENDAR_SCOPE,
      callback: (response) => {
        if (!response.access_token) {
          reject(new Error(response.error_description || 'O Google não autorizou o acesso à agenda.'))
          return
        }
        accessToken = response.access_token
        tokenExpiresAt = Date.now() + (response.expires_in ?? 3600) * 1000
        resolve(response.access_token)
      },
      error_callback: (error) => reject(new Error(error.message || 'A janela de autorização do Google foi fechada.')),
    })
    client.requestAccessToken()
  })
}

function eventWindow() {
  const timeMin = new Date()
  const timeMax = new Date(timeMin)
  timeMax.setDate(timeMax.getDate() + 30)
  return { timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString() }
}

async function googleRequest<T>(token: string, url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  })
  if (response.status === 401) {
    clearGoogleCalendarToken()
    throw new Error('A autorização expirou. Conecte o Google Agenda novamente.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null
    throw new Error(body?.error?.message || 'O Google Agenda não conseguiu concluir essa ação.')
  }
  return response.json() as Promise<T>
}

export async function listGoogleCalendarEvents(token: string) {
  const { timeMin, timeMax } = eventWindow()
  const events: GoogleCalendarEvent[] = []
  let pageToken = ''

  do {
    const params = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })
    if (pageToken) params.set('pageToken', pageToken)
    const page = await googleRequest<CalendarEventsResponse>(token, `${API_BASE}?${params}`)
    events.push(...(page.items ?? []).filter((event) => event.status !== 'cancelled'))
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)

  return events
}

export interface NewGoogleCalendarEvent {
  summary: string
  description?: string
  date: string
  startsAt: string
  endsAt: string
}

export async function createGoogleCalendarEvent(token: string, input: NewGoogleCalendarEvent) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
  const event = {
    summary: input.summary.trim(),
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    start: { dateTime: new Date(`${input.date}T${input.startsAt}:00`).toISOString(), timeZone },
    end: { dateTime: new Date(`${input.date}T${input.endsAt}:00`).toISOString(), timeZone },
  }
  return googleRequest<GoogleCalendarEvent>(token, `${API_BASE}?sendUpdates=none`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  })
}
