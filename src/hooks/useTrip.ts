import { useCallback, useEffect, useRef, useState } from 'react'
import { sampleTrip } from '../data/sampleManifest.ts'
import { getTrip, loadActiveTrip, saveTrip } from '../storage/db.ts'
import type { Trip } from '../types/manifest.ts'
import { mergeTrips } from '../utils/manifest.ts'

export function useTrip() {
  const [trip, setTrip] = useState<Trip | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const current = useRef<Trip | null>(null)
  const tabs = useRef<BroadcastChannel | null>(null)

  const show = useCallback((next: Trip) => { current.current = next; setTrip(next) }, [])

  useEffect(() => {
    let live = true
    loadActiveTrip()
      .catch(() => { if (live) setSaveFailed(true); return undefined })
      .then((saved) => { if (live) show(saved ?? sampleTrip()) })
    // Ask the browser not to clear this data when the tablet runs low on space.
    void navigator.storage?.persist?.()

    // The installed app and a browser tab can both be open: keep them on the same data.
    const channel = new BroadcastChannel('decksync')
    channel.onmessage = (e: MessageEvent<Trip>) => {
      if (current.current?.id === e.data.id) show(mergeTrips(current.current, e.data))
    }
    tabs.current = channel
    return () => { live = false; channel.close() }
  }, [show])

  const commit = useCallback(async (next: Trip) => {
    show(next)
    tabs.current?.postMessage(next)
    try { await saveTrip(next); setSaveFailed(false) } catch { setSaveFailed(true) }
  }, [show])

  const update = useCallback((change: (trip: Trip) => Trip) => commit(change(current.current!)), [commit])

  /** Leaves the current trip in Saved trips and opens another. Refuses if the current one cannot be saved. */
  const switchTo = useCallback(async (next: Trip) => {
    try { await saveTrip(current.current!) } catch {
      setSaveFailed(true)
      throw new Error('The current trip could not be saved, so it was left open. Export a backup first.')
    }
    await commit(next)
  }, [commit])

  /** Merges a trip from another tablet. A different trip is opened alongside, never mixed in. */
  const receive = useCallback(async (incoming: Trip) => {
    const open = current.current!
    if (incoming.id === open.id) {
      const merged = mergeTrips(open, incoming)
      await commit(merged)
      return merged
    }
    const stored = await getTrip(incoming.id)
    const merged = stored ? mergeTrips(stored, incoming) : incoming
    await switchTo(merged)
    return merged
  }, [commit, switchTo])

  return { trip, current, saveFailed, update, switchTo, receive }
}
