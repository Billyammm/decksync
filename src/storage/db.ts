import type { Trip } from '../types/manifest.ts'
import { mergeTrips, parseTrip } from '../utils/manifest.ts'

interface SavedTrip {
  id: string
  savedAt: number
  trip: Trip
}

const RECOVERY = 'decksync.recovery'

let opening: Promise<IDBDatabase> | undefined
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('decksync', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('trips', { keyPath: 'id' })
    req.onsuccess = () => {
      // Mobile browsers drop connections to backgrounded apps. Reopen on the next call.
      req.result.onclose = () => { opening = undefined }
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  }).catch((e) => { opening = undefined; throw e })
  return opening
}

async function run<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction('trips', mode)
  const req = action(tx.objectStore('trips'))
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = tx.onerror = () => reject(tx.error ?? req.error)
  })
}

const put = (trip: Trip, savedAt: number) =>
  run('readwrite', (s) => s.put({ id: trip.id, savedAt, trip } satisfies SavedTrip))

/** Saves to localStorage at once (without signature images), then to IndexedDB. Rejects only if IndexedDB fails. */
export async function saveTrip(trip: Trip): Promise<void> {
  const savedAt = Date.now()
  try {
    const light = { ...trip, divers: trip.divers.map((d) => ({ ...d, waiver: { ...d.waiver, signature: null } })) }
    localStorage.setItem(RECOVERY, JSON.stringify({ savedAt, trip: light }))
  } catch {
    // Full or blocked. A stale copy would reopen the wrong trip, so drop it and rely on IndexedDB.
    try { localStorage.removeItem(RECOVERY) } catch { /* storage blocked entirely */ }
  }
  await put(trip, savedAt)
}

const getSaved = async (id: string) => (await run('readonly', (s) => s.get(id))) as SavedTrip | undefined
export const getTrip = async (id: string) => (await getSaved(id))?.trip

export async function listTrips(): Promise<Trip[]> {
  const all = (await run('readonly', (s) => s.getAll())) as SavedTrip[]
  return all.sort((a, b) => b.savedAt - a.savedAt).map((r) => r.trip)
}

export const deleteTrip = (id: string) => run('readwrite', (s) => s.delete(id))

/** Reopens the last trip, using the recovery copy if the app closed before IndexedDB finished writing. */
export async function loadActiveTrip(): Promise<Trip | undefined> {
  let recovery: { savedAt: number; trip: Trip } | undefined
  try {
    const raw = JSON.parse(localStorage.getItem(RECOVERY) ?? 'null')
    if (raw) recovery = { savedAt: Number(raw.savedAt), trip: parseTrip(raw.trip) }
  } catch { /* damaged recovery copy: fall back to IndexedDB */ }

  if (!recovery) return (await listTrips())[0]

  const { trip, savedAt } = recovery
  const stored = await getSaved(trip.id).catch(() => undefined)
  if (stored && stored.savedAt >= savedAt) return stored.trip
  return {
    ...trip,
    divers: trip.divers.map((d) => {
      const waiver = stored?.trip.divers.find((s) => s.id === d.id)?.waiver
      // Reattach the image only if it is the same signing. Otherwise the diver shows as unsigned.
      return waiver?.updatedAt === d.waiver.updatedAt ? { ...d, waiver } : d
    }),
  }
}

// ---------- JSON backup ----------

/** Takes the open trip from memory, so a backup still works when this device can no longer save. */
export async function exportBackup(open: Trip): Promise<void> {
  const stored = await listTrips().catch((): Trip[] => [])
  const trips = [open, ...stored.filter((t) => t.id !== open.id)]
  const body = JSON.stringify({ app: 'decksync', version: 1, exportedAt: new Date().toISOString(), trips })
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `decksync-backup-${new Date().toLocaleDateString('en-CA')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Checks every trip before writing any. Trips already on this device are merged, never overwritten. */
export async function importBackup(file: File): Promise<Trip[]> {
  let data: { app?: unknown; trips?: unknown } | null
  try { data = JSON.parse(await file.text()) } catch { throw new Error('That file is not valid JSON.') }
  if (data?.app !== 'decksync' || !Array.isArray(data.trips)) throw new Error('That file is not a DeckSync backup.')
  const incoming = data.trips.map(parseTrip)
  const merged: Trip[] = []
  for (const trip of incoming) {
    const mine = await getTrip(trip.id)
    const result = mine ? mergeTrips(mine, trip) : trip
    await put(result, Date.now())
    merged.push(result)
  }
  return merged
}
