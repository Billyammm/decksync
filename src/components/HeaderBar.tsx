import { Pencil, Printer, QrCode, TriangleAlert, UserPlus } from 'lucide-react'
import type { DiveStatus, Trip } from '../types/manifest.ts'
import { crewNames, diveLabel, diveLeaders, headcount, isFull, longDate, soulsByRole, stillOutOn } from '../utils/manifest.ts'
import { STATUS, STATUS_ORDER } from './status.ts'

interface Props {
  trip: Trip
  diveId: string
  filter: DiveStatus | null
  onDive(id: string): void
  onFilter(status: DiveStatus | null): void
  onAdd(): void
  onTrip(): void
  onSync(): void
  onPrint(): void
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0">
    <dt className="text-base text-white/85">{label}</dt>
    <dd className="text-lg font-bold leading-snug break-words">{value || 'Not set'}</dd>
  </div>
)

export function HeaderBar({ trip, diveId, filter, onDive, onFilter, onAdd, onTrip, onSync, onPrint }: Props) {
  const { vessel, diveSites, date, departureTime } = trip.details
  const count = headcount(trip.divers, diveId)
  const souls = soulsByRole(trip)
  const full = isFull(trip)
  const over = trip.divers.length > vessel.maxPassengers
  const missing = trip.divers.filter((d) => stillOutOn(d, diveSites, diveId).length)
  const onSea = 'btn border-white bg-sea text-white enabled:hover:bg-sea-bright enabled:active:bg-ink focus-visible:outline-white'

  return (
    <>
      <header className="bg-sea text-white">
        <div className="mx-auto max-w-7xl px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h1 className="text-3xl font-bold leading-tight break-words">{vessel.name || 'Unnamed boat'}</h1>
              <p className="text-lg">{longDate(date)}{departureTime && `, departs ${departureTime}`}</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              <button type="button" onClick={onAdd} disabled={full} className="btn border-white bg-white text-sea enabled:hover:bg-sea-tint enabled:active:bg-line disabled:bg-sea-tint disabled:text-ink focus-visible:outline-white">
                <UserPlus aria-hidden size={22} />{full && vessel.maxPassengers ? 'Boat full' : 'Add diver'}
              </button>
              <button type="button" onClick={onSync} className={onSea}><QrCode aria-hidden size={22} />QR and sync</button>
              <button type="button" onClick={onPrint} className={onSea}><Printer aria-hidden size={22} />Print</button>
              <button type="button" onClick={onTrip} className={onSea}><Pencil aria-hidden size={22} />Trip</button>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 md:grid-cols-3 lg:grid-cols-[1.3fr_1fr_1fr_1.4fr_0.8fr]">
            <Fact label="PCG registry / body no." value={[vessel.registryNo, vessel.bodyNo].filter(Boolean).join(' / ')} />
            <Fact label="Boat captain" value={crewNames(trip, 'Boat Captain')} />
            <Fact label="Dive master(s) / instructor" value={diveLeaders(trip.details.crew).map((c) => c.name).join(', ')} />
            <Fact label="Dive site(s)" value={diveSites.map((s) => s.name).filter(Boolean).join(', ')} />
            <Fact label="Passengers" value={vessel.maxPassengers ? `${trip.divers.length} of ${vessel.maxPassengers} max` : 'Limit not set'} />
          </dl>
        </div>
      </header>

      <section aria-label="Headcount" className="sticky top-0 z-10 border-b-2 border-line-strong bg-paper">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2 sm:px-6 lg:flex-row lg:items-stretch lg:gap-6">
          <div role="group" aria-label="Dive" className="flex shrink-0 gap-2 overflow-x-auto p-1 lg:max-w-[45%]">
            {diveSites.map((site, i) => (
              <button
                key={site.id} type="button" aria-pressed={site.id === diveId} onClick={() => onDive(site.id)}
                className={`btn min-w-0 flex-1 lg:flex-none ${site.id === diveId ? 'border-sea bg-sea text-white' : 'border-line-strong bg-paper hover:bg-sea-tint'}`}
              >
                <span><span className="block text-base font-normal">Dive {i + 1}</span>{site.name || 'Site not set'}</span>
              </button>
            ))}
          </div>
          <div role="group" aria-label={`Headcount for ${diveLabel(diveSites.find((s) => s.id === diveId) ?? diveSites[0], 0)}. Tap to filter.`} className="grid flex-1 grid-cols-3 gap-2 p-1">
            {STATUS_ORDER.map((s) => {
              const { countLabel, icon: Icon, solid, text } = STATUS[s]
              const active = filter === s
              return (
                <button
                  key={s} type="button" aria-pressed={active} onClick={() => onFilter(active ? null : s)}
                  className={`flex min-h-touch min-w-0 flex-col items-center justify-center gap-x-3 rounded-control border-2 px-1 py-1 sm:flex-row sm:px-3 ${active ? solid : `border-line bg-paper hover:bg-deck ${text}`}`}
                >
                  <span className="flex items-center gap-2 text-3xl font-bold leading-none tabular-nums"><Icon aria-hidden size={24} />{count[s]}</span>
                  <span className="text-base font-bold leading-tight">{countLabel}</span>
                </button>
              )
            })}
          </div>
        </div>
        <p aria-label="Manifest by role" className="mx-auto max-w-7xl px-5 pb-2 leading-snug tabular-nums sm:px-7">
          <b>{souls.total} on the manifest:</b> {souls.diver} certified, {souls.intro} Intro / DSD, {souls['non-diver']} snorkeler / non-diver, {souls.crew} crew
        </p>
        {(over || missing.length > 0) && (
          <div role="alert" className="bg-danger px-4 py-2 text-white sm:px-6">
            <div className="mx-auto flex max-w-7xl items-start gap-2 font-bold">
              <TriangleAlert aria-hidden size={22} className="mt-0.5 shrink-0" />
              <p>
                {over && <>Over the passenger limit: {trip.divers.length} on a boat limited to {vessel.maxPassengers}. </>}
                {missing.length > 0 && <>{missing.length} still Out from another dive: {missing.map((d) => d.name).join(', ')}.</>}
              </p>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
