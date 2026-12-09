/** Arquivos da ficha no modo local. Ficam no IndexedDB porque o localStorage é pequeno demais para PDFs. */
const STORE = 'documents'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('somacs-files', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}

export const putFile = (id: string, file: Blob) => run('readwrite', (store) => store.put(file, id))
export const getFile = (id: string) => run<Blob | undefined>('readonly', (store) => store.get(id))
export const deleteFile = (id: string) => run('readwrite', (store) => store.delete(id))

/** Arquivos em data URL, para entrar no backup JSON. */
export async function filesForBackup(ids: string[]) {
  const files: Record<string, string> = {}
  for (const id of ids) {
    const blob = await getFile(id)
    if (blob) files[id] = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob) })
  }
  return files
}

export async function restoreFiles(text: string, ids: string[]) {
  const files = (JSON.parse(text) as { files?: Record<string, unknown> }).files ?? {}
  for (const id of ids) {
    const source = files[id]
    if (typeof source !== 'string' || !/^data:(application\/pdf|image\/(jpeg|png|webp));base64,/.test(source)) continue
    await putFile(id, await (await fetch(source)).blob())
  }
}
