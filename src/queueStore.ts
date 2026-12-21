import type { RescueLocation } from './useRescueLocation'

export type RequestPriority = 'urgent' | 'normal'

export type RescueMessage = {
  id: string
  message: string
  createdAt: string
  location?: RescueLocation
  priority?: RequestPriority
}

const DB_NAME = 'linkaid-db'
const STORE_NAME = 'pending-requests'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)

    request.onupgradeneeded = () => {
      const db = request.result

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
        })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('데이터베이스 열기 실패'))
  })
}

async function transaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDB()

  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode)
      const request = operation(tx.objectStore(STORE_NAME))

      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function readQueue(): Promise<RescueMessage[]> {
  const data = await transaction('readonly', (store) => store.getAll())

  const now = Date.now()

  const getPriority = (item: RescueMessage) => {
    const waitingTime = now - Date.parse(item.createdAt)

    if (item.priority === 'urgent') return 0
    if (waitingTime >= 120000) return 0

    return 1
  }

  return (data as RescueMessage[]).sort((a, b) => {
    const difference = getPriority(a) - getPriority(b)

    if (difference !== 0) return difference

    return Date.parse(a.createdAt) - Date.parse(b.createdAt)
  })
}

export async function addRequest(item: RescueMessage) {
  await transaction('readwrite', (store) => store.put(item))
}

export async function removeRequest(id: string) {
  await transaction('readwrite', (store) => store.delete(id))
}

export async function migrateLegacyQueue() {
  const oldData = localStorage.getItem('linkaid-queue')

  if (!oldData) return

  const items = JSON.parse(oldData)

  if (
    !Array.isArray(items) ||
    items.some(
      (item) =>
        !item ||
        typeof item.id !== 'string' ||
        typeof item.message !== 'string' ||
        typeof item.createdAt !== 'string',
    )
  ) {
    throw new Error('기존 저장 데이터 형식 오류')
  }

  const db = await openDB()

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)

      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)

      for (const item of items) {
        store.put(item)
      }
    })

    localStorage.removeItem('linkaid-queue')
  } finally {
    db.close()
  }
}
