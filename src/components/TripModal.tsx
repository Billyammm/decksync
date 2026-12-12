import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Clearance, Trip, TripDetails } from '../types/manifest.ts'
import { ROLES, statusOn, uid } from '../utils/manifest.ts'
import { Alert, Num, Select, Text } from './fields.tsx'
import { Modal } from './Modal.tsx'
import { SavedTrips } from './SavedTrips.tsx'

interface Props {
  trip: Trip
  onSave(details: TripDetails): void
  onOpen(trip: Trip): Promise<void>
  onMerged(trip: Trip): void
  onClose(): void
}

export function TripModal({ trip, onSave, onOpen, onMerged, onClose }: Props) {
  const [tab, setTab] = useState<'details' | 'saved'>('details')
  const [d, setD] = useState(trip.details)
  const [error, setError] = useState('')
  const set = (patch: Partial<TripDetails>) => setD((x) => ({ ...x, ...patch }))
  const setVessel = (patch: Partial<TripDetails['vessel']>) => set({ vessel: { ...d.vessel, ...patch } })
  const dirty = JSON.stringify(d) !== JSON.stringify(trip.details)
  const leave = (next: () => void) => { if (!dirty || confirm('Leave without saving the trip details?')) next() }

  const save = () => {
    const max = d.vessel.maxPassengers
    if (!d.vessel.name.trim()) return setError('Enter the vessel name.')
    if (!max) return setError('Enter the passenger limit from the vessel’s safety certificate.')
    if (max < trip.divers.length)
      return setError(`There are already ${trip.divers.length} passengers. Remove some before setting the limit to ${max}.`)
    onSave(d)
  }

  const removeSite = (id: string) => {
    if (trip.divers.some((p) => statusOn(p, id) !== 'pier')) return setError('This dive already has people marked Out or Returned, so it cannot be removed.')
    setError('')
    set({ diveSites: d.diveSites.filter((s) => s.id !== id) })
  }

  const clearance = (label: string, key: 'coastGuard' | 'tourism') => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Select<Clearance['status']> label={label} value={d[key].status} options={[['pending', 'Pending'], ['cleared', 'Cleared']]} onChange={(status) => set({ [key]: { ...d[key], status } })} />
      <Text label="Reference number" value={d[key].referenceNo} maxLength={60} onChange={(referenceNo) => set({ [key]: { ...d[key], referenceNo } })} />
    </div>
  )

  return (
    <Modal
      title="Trip" onClose={() => leave(onClose)}
      footer={tab === 'details' && <>
        {error && <div className="w-full"><Alert>{error}</Alert></div>}
        <button type="button" className="btn-primary min-w-40" onClick={save}>Save trip details</button>
      </>}
    >
      <div className="mb-6 grid gap-2 sm:grid-cols-2">
        <button type="button" aria-pressed={tab === 'details'} className={tab === 'details' ? 'btn-primary' : 'btn-plain'} onClick={() => setTab('details')}>Boat, crew and dives</button>
        <button type="button" aria-pressed={tab === 'saved'} className={tab === 'saved' ? 'btn-primary' : 'btn-plain'} onClick={() => leave(() => { setD(trip.details); setTab('saved') })}>New, saved and backup</button>
      </div>

      {tab === 'saved' ? <SavedTrips trip={trip} onOpen={onOpen} onMerged={onMerged} /> : <>
        <h3 className="section-title">Vessel</h3>
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Text label="Vessel name (required)" value={d.vessel.name} maxLength={80} onChange={(name) => setVessel({ name })} />
          <Num label="Passenger limit, without crew (required)" value={d.vessel.maxPassengers || null} onChange={(n) => setVessel({ maxPassengers: n ?? 0 })} />
          <Text label="PCG registry number" value={d.vessel.registryNo} maxLength={60} onChange={(registryNo) => setVessel({ registryNo })} />
          <Text label="Body number" value={d.vessel.bodyNo} maxLength={60} onChange={(bodyNo) => setVessel({ bodyNo })} />
        </div>

        <h3 className="section-title">Departure</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text label="Date" type="date" value={d.date} onChange={(date) => set({ date })} />
          <Text label="Departure time" type="time" value={d.departureTime} onChange={(departureTime) => set({ departureTime })} />
          <Text label="Departure point" value={d.departurePoint} maxLength={120} onChange={(departurePoint) => set({ departurePoint })} className="sm:col-span-2" />
        </div>

        <h3 className="section-title">Dive sites</h3>
        <div className="space-y-3">
          {d.diveSites.map((s, i) => (
            <div key={s.id} className="flex items-end gap-3">
              <Text label={`Dive ${i + 1}`} value={s.name} maxLength={80} className="flex-1" onChange={(name) => set({ diveSites: d.diveSites.map((x) => (x.id === s.id ? { ...x, name } : x)) })} />
              <button type="button" className="btn-danger" aria-label={`Remove dive ${i + 1}`} disabled={d.diveSites.length === 1} onClick={() => removeSite(s.id)}><Trash2 aria-hidden size={20} /></button>
            </div>
          ))}
          <button type="button" className="btn-plain" onClick={() => set({ diveSites: [...d.diveSites, { id: uid(), name: '' }] })}><Plus aria-hidden size={20} />Add dive</button>
        </div>

        <h3 className="section-title">Crew</h3>
        <div className="space-y-4">
          {d.crew.map((c, i) => {
            const edit = (patch: Partial<typeof c>) => set({ crew: d.crew.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) })
            return (
              <div key={c.id} className="grid grid-cols-[1fr_auto] items-end gap-3 border-b-2 border-line pb-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:border-0 sm:pb-0">
                <Text label="Name" value={c.name} maxLength={120} className="col-span-2 sm:col-span-1" onChange={(name) => edit({ name })} />
                <Select label="Role" value={c.role} options={ROLES.map((r) => [r, r])} className="col-span-2 sm:col-span-1" onChange={(role) => edit({ role })} />
                <Text label="Licence no." value={c.licenseNo} maxLength={60} onChange={(licenseNo) => edit({ licenseNo })} />
                <button type="button" className="btn-danger" aria-label={`Remove ${c.name || `crew member ${i + 1}`}`} onClick={() => set({ crew: d.crew.filter((x) => x.id !== c.id) })}><Trash2 aria-hidden size={20} /></button>
              </div>
            )
          })}
          <button type="button" className="btn-plain" onClick={() => set({ crew: [...d.crew, { id: uid(), name: '', role: 'Boat Crew', licenseNo: '' }] })}><Plus aria-hidden size={20} />Add crew member</button>
        </div>

        <h3 className="section-title">Clearances and fees</h3>
        <div className="space-y-4">
          {clearance('Coast Guard clearance', 'coastGuard')}
          {clearance('Mabini Tourism / Bantay Dagat', 'tourism')}
          <div className="grid gap-4 sm:grid-cols-2">
            <Num label="Mabini diver pass fee per person (₱)" value={d.passFee} onChange={(n) => set({ passFee: n ?? 0 })} />
          </div>
        </div>
      </>}
    </Modal>
  )
}
