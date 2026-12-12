import { useEffect, useState } from 'react'
import { DiverModal } from './components/DiverModal.tsx'
import { HeaderBar } from './components/HeaderBar.tsx'
import { OfflineSyncModal } from './components/OfflineSyncModal.tsx'
import { PrintDrawer } from './components/PrintDrawer.tsx'
import { RosterTable } from './components/RosterTable.tsx'
import { TripModal } from './components/TripModal.tsx'
import { Alert } from './components/fields.tsx'
import { blankTrip } from './data/sampleManifest.ts'
import { useTrip } from './hooks/useTrip.ts'
import type { Diver, DiveStatus, Trip } from './types/manifest.ts'
import { blankDiver, mergeTrips, outBlocker, removeDiver, saveDetails, saveDiver, setStatus } from './utils/manifest.ts'

type Open = { view: 'trip' | 'sync' | 'print' } | { view: 'diver'; diver: Diver } | null

export default function App() {
  const { trip, current, saveFailed, update, switchTo, receive } = useTrip()
  const [open, setOpen] = useState<Open>(null)
  const [selectedDive, setSelectedDive] = useState('')
  const [filter, setFilter] = useState<DiveStatus | null>(null)
  const [blocked, setBlocked] = useState('')

  useEffect(() => {
    if (!blocked) return
    const timer = setTimeout(() => setBlocked(''), 8000)
    return () => clearTimeout(timer)
  }, [blocked])

  if (!trip) return <p role="status" className="p-8 text-center text-xl font-bold">Opening the manifest…</p>

  const { diveSites } = trip.details
  const diveId = diveSites.some((s) => s.id === selectedDive) ? selectedDive : diveSites[0].id
  const close = () => setOpen(null)

  const changeStatus = (diver: Diver, status: DiveStatus) => {
    const reason = status === 'out' ? outBlocker(trip, diver, diveId) : null
    setBlocked(reason ?? '')
    if (!reason) void update((t) => setStatus(t, diver.id, diveId, status))
  }

  const openTrip = async (next: Trip) => {
    await switchTo(next)
    setFilter(null)
    setSelectedDive('')
    close()
  }

  const scanned = (card: Diver) => {
    const known = trip.divers.find((d) => d.id === card.id)
    // Scanning a card again updates the person's details but keeps what the shop recorded.
    const diver = known
      ? { ...card, tank: known.tank, buddyTeam: known.buddyTeam, supervisorId: known.supervisorId, pass: known.pass, waiver: known.waiver, dives: known.dives, updatedAt: known.updatedAt }
      : card
    setOpen({ view: 'diver', diver })
  }

  const add = () => setOpen({ view: 'diver', diver: blankDiver() })
  const startNew = () => {
    if (confirm('Start an empty trip? You can reopen the sample from Trip.'))
      openTrip(blankTrip()).then(() => setOpen({ view: 'trip' }), (e: Error) => setBlocked(e.message))
  }

  return (
    <>
      <HeaderBar
        trip={trip} diveId={diveId} filter={filter} onDive={setSelectedDive} onFilter={setFilter} onAdd={add}
        onTrip={() => setOpen({ view: 'trip' })} onSync={() => setOpen({ view: 'sync' })} onPrint={() => setOpen({ view: 'print' })}
      />
      <main className="mx-auto max-w-7xl space-y-4 px-2 pb-28 pt-4 sm:px-6">
        {saveFailed && <Alert>This device could not save the last change. Open Trip, then export a backup now.</Alert>}
        {trip.isSample && (
          <div className="note flex flex-wrap items-center justify-between gap-3 border-sea bg-sea-tint">
            <p><b>This is a sample trip with made-up people.</b> Start a new trip before real use.</p>
            <button type="button" className="btn-primary" onClick={startNew}>Start a new trip</button>
          </div>
        )}
        <RosterTable
          trip={trip} diveId={diveId} filter={filter} onStatus={changeStatus} onAdd={add}
          onOpen={(diver) => setOpen({ view: 'diver', diver })} onTrip={() => setOpen({ view: 'trip' })} onClearFilter={() => setFilter(null)}
        />
      </main>

      {blocked && (
        <div className="fixed inset-x-0 bottom-0 z-20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-control bg-danger p-3 text-white shadow-lg">
            <p role="alert" className="min-w-0 flex-1 text-lg font-bold">{blocked}</p>
            <button type="button" className="btn border-white bg-danger text-white focus-visible:outline-white" onClick={() => setBlocked('')}>Dismiss</button>
          </div>
        </div>
      )}

      {open?.view === 'diver' && (
        <DiverModal
          key={open.diver.id} trip={trip} diver={open.diver} onClose={close}
          onSave={(d) => { void update((t) => saveDiver(t, d)); close() }}
          onRemove={(id) => { void update((t) => removeDiver(t, id)); close() }}
        />
      )}
      {open?.view === 'trip' && (
        <TripModal
          key={trip.id} trip={trip} onClose={close} onOpen={openTrip}
          onSave={(details) => { void update((t) => saveDetails(t, details)); close() }}
          onMerged={(merged) => void update((t) => mergeTrips(t, merged))}
        />
      )}
      {open?.view === 'sync' && (
        <OfflineSyncModal trip={trip} getTrip={() => current.current!} receive={receive} onScanned={scanned} onClose={close} />
      )}
      {open?.view === 'print' && <PrintDrawer trip={trip} diveId={diveId} onClose={close} />}
    </>
  )
}
