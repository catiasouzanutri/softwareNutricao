/** Decide, ao abrir o app, quem manda: o aparelho ou a nuvem. */
export interface SyncMeta { userId: string; version: number; dirty: boolean }
export type SyncStep = 'push' | 'pull' | 'keep' | 'ask'

export function syncStep(meta: SyncMeta | null, userId: string, remoteVersion: number | null, localHasData: boolean, remoteHasData = true): SyncStep {
  if (remoteVersion === null) return 'push'
  if (meta?.userId === userId) {
    if (meta.version === remoteVersion) return meta.dirty ? 'push' : 'keep'
    return meta.dirty ? 'ask' : 'pull'
  }
  if (!localHasData) return 'pull'
  // Nuvem ainda sem nada de verdade: os dados do aparelho sobem sem pergunta.
  return remoteHasData ? 'ask' : 'push'
}
