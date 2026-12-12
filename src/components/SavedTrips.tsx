import { Download, FilePlus2, FolderOpen, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { blankTrip, sampleTrip } from '../data/sampleManifest.ts'
import { deleteTrip, exportBackup, importBackup, listTrips } from '../storage/db.ts'
import type { Trip } from '../types/manifest.ts'
import { longDate } from '../utils/manifest.ts'
import { Alert } from './fields.tsx'

interface Props {
  trip: Trip
  onOpen(trip: Trip): Promise<void>
  /** Called when an imported file contains changes to the trip that is open now. */
  onMerged(trip: Trip): void
}

export function SavedTrips({ trip, onOpen, onMerged }: Props) {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const attempt = async (action: () => Promise<unknown>) => {
    setMessage(null)
    try { await action() } catch (e) { setMessage({ tone: 'danger', text: (e as Error).message || 'That did not work. Try again.' }) }
  }
  const refresh = async () => setTrips(await listTrips())
  useEffect(() => {
    listTrips().then(setTrips, () => setMessage({ tone: 'danger', text: 'Saved trips could not be read on this device.' }))
  }, [])

  const restore = (f: File) => attempt(async () => {
    const merged = await importBackup(f)
    const open = merged.find((t) => t.id === trip.id)
    if (open) onMerged(open)
    await refresh()
    setMessage({ tone: 'ok', text: `Imported ${merged.length} ${merged.length === 1 ? 'trip' : 'trips'}.` })
  })
  const others = trips?.filter((t) => t.id !== trip.id)

  return (
    <div className="space-y-4">
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={() => confirm('Start an empty trip? The current trip stays in Saved trips.') && attempt(() => onOpen(blankTrip()))}>
          <FilePlus2 aria-hidden size={20} />Clear / new trip
        </button>
        {!trip.isSample && <button type="button" className="btn-plain" onClick={() => attempt(() => onOpen(sampleTrip()))}>Open sample trip</button>}
      </div>

      <h3 className="section-title">Saved trips</h3>
      {others?.length === 0 && <p>No other trips on this device. When you start a new trip, the current one is kept here.</p>}
      <ul className="divide-y-2 divide-line">
        {others?.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-lg font-bold break-words">{t.details.vessel.name || 'Unnamed boat'}{t.isSample && ' (sample)'}</p>
              <p>{longDate(t.details.date)}, {t.divers.length} passengers</p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-plain" onClick={() => attempt(() => onOpen(t))}><FolderOpen aria-hidden size={20} />Open</button>
              <button type="button" className="btn-danger" aria-label={`Delete ${t.details.vessel.name || 'trip'}, ${longDate(t.details.date)}`}
                onClick={() => confirm('Delete this trip and its signed waivers from this device? This cannot be undone.') && attempt(async () => { await deleteTrip(t.id); await refresh() })}>
                <Trash2 aria-hidden size={20} />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h3 className="section-title">Backup</h3>
      <p className="max-w-prose">The file holds every trip on this device, including medical notes and signatures. Keep it somewhere private.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-plain" onClick={() => attempt(() => exportBackup(trip))}><Download aria-hidden size={20} />Export backup</button>
        <button type="button" className="btn-plain" onClick={() => file.current!.click()}><Upload aria-hidden size={20} />Import backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restore(f) }} />
      </div>
    </div>
  )
}
