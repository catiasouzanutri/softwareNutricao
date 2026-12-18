export const PATIENT_KEY = 'bozzfit-link-paciente'
export const PATIENT_PAGE = '/paciente.html'

/** Acha o código do paciente num link colado, mesmo com a mensagem do WhatsApp em volta. */
export function tokenFrom(text: string): string | null {
  return /(?:#p=|^\s*)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(text)?.[1].toLowerCase() ?? null
}
