import type { AppData } from '../types'

/** O que o app pode pedir à nuvem. Sem isto, ele funciona só no aparelho. */
export interface CloudActions {
  email: string
  onChange: (data: AppData) => void
  share: (data: AppData, patientId: string) => Promise<string>
  unshare: (patientId: string) => Promise<void>
  signOut: () => Promise<void>
}
