import { Check, FileWarning, GraduationCap, HeartPulse, TriangleAlert, UserPlus } from 'lucide-react'
import type { Diver, DiveStatus, Trip } from '../types/manifest.ts'
import { clock, isFull, KINDS, statusOn, supervisorName } from '../utils/manifest.ts'
import { STATUS, STATUS_ORDER, TEAM_BG } from './status.ts'

interface Props {
  trip: Trip
  diveId: string
  filter: DiveStatus | null
  onStatus(diver: Diver, status: DiveStatus): void
  onOpen(diver: Diver): void
  onAdd(): void
  onTrip(): void
  onClearFilter(): void
}

// One set of markup: a table-like row on landscape tablets, two lines in portrait, a card on phones.
const COLS = 'lg:grid-cols-[minmax(0,1.35fr)_3.25rem_minmax(0,1fr)_5.5rem_4.75rem_17.5rem] xl:grid-cols-[minmax(0,1.35fr)_3.25rem_minmax(0,1fr)_5.5rem_4.75rem_21rem]'

const FEE = {
  paid: { text: 'Paid', tone: 'text-returned' },
  unpaid: { text: 'Unpaid', tone: 'text-danger' },
  exempt: { text: 'Exempt', tone: 'text-ink-soft' },
}

export function RosterTable({ trip, diveId, filter, onStatus, onOpen, onAdd, onTrip, onClearFilter }: Props) {
  if (!trip.divers.length) {
    const noLimit = trip.details.vessel.maxPassengers === 0
    return (
      <div className="rounded-xl border-2 border-line bg-paper px-6 py-12 text-center">
        <h2 className="text-2xl font-bold">No passengers yet</h2>
        <p className="mx-auto mb-5 mt-2 max-w-prose">
          {noLimit ? 'Enter the boat and its passenger limit first. Then you can check people in.' : 'Add each person as they arrive, or scan their check-in QR.'}
        </p>
        {noLimit
          ? <button type="button" className="btn-primary" onClick={onTrip}>Enter trip details</button>
          : <button type="button" className="btn-primary" onClick={onAdd} disabled={isFull(trip)}><UserPlus aria-hidden size={22} />Add diver</button>}
      </div>
    )
  }

  const shown = trip.divers.filter((d) => !filter || statusOn(d, diveId) === filter)
  return (
    <section aria-label="Passenger roster">
      {filter && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-bold">Showing {shown.length} of {trip.divers.length}: {STATUS[filter].countLabel}</p>
          <button type="button" className="btn-plain" onClick={onClearFilter}>Show everyone</button>
        </div>
      )}
      <div aria-hidden className={`hidden gap-3 px-3 pb-2 font-bold text-ink-soft lg:grid ${COLS}`}>
        <span className="pl-9">Name</span><span>Buddy</span><span>Medical / waiver</span><span>Tank</span><span>Pass</span><span>Status</span>
      </div>
      <ul className="overflow-hidden rounded-xl border-2 border-line bg-paper">
        {shown.map((d) => {
          const status = statusOn(d, diveId)
          const at = d.dives[diveId]?.at
          const alerts = d.medical || d.allergies || !d.waiver.signature
          return (
            <li
              key={d.id}
              className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 border-b-2 border-line px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1.6fr)_4rem_7rem_7rem] lg:gap-x-3 lg:px-3 lg:py-1.5 ${COLS} ${status === 'out' ? 'bg-out-tint' : ''}`}
            >
              <button type="button" onClick={() => onOpen(d)} className="col-span-3 flex min-h-touch min-w-0 items-center gap-3 rounded-control py-1 text-left hover:bg-sea-tint md:col-span-1">
                <span className="w-6 shrink-0 text-right text-lg tabular-nums text-ink-soft">{trip.divers.indexOf(d) + 1}</span>
                <span className="min-w-0">
                  <span className="block text-xl font-bold leading-tight break-words underline decoration-line-strong decoration-2 underline-offset-4">{d.name}</span>
                  <span className="mt-0.5 block leading-snug text-ink-soft">
                    {d.kind === 'diver' ? [d.certAgency, d.certLevel].filter(Boolean).join(' ') || 'No certification entered'
                      : d.kind === 'intro' ? <>
                          <span className="chip mr-2 bg-intro py-0.5 text-white"><GraduationCap aria-hidden size={20} className="shrink-0" />{KINDS.intro}</span>
                          {supervisorName(trip, d) ? `With ${supervisorName(trip, d)}` : 'No supervisor assigned'}
                        </>
                      : KINDS[d.kind]}
                  </span>
                </span>
              </button>
              <span className="flex items-center gap-2">
                <span className="md:sr-only">Buddy</span>
                {d.buddyTeam
                  ? <span className={`grid size-10 place-items-center rounded-full text-xl font-bold text-white ${TEAM_BG[d.buddyTeam]}`}>{d.buddyTeam}</span>
                  : <span>None</span>}
              </span>
              <div className={`order-5 col-span-3 flex flex-wrap gap-1.5 md:col-span-4 lg:order-none lg:col-span-1 ${alerts ? '' : 'hidden lg:flex'}`}>
                {!d.waiver.signature && <span className="chip bg-danger text-white"><FileWarning aria-hidden size={20} className="shrink-0" />Waiver not signed</span>}
                {d.medical && <span className="chip border-2 border-danger bg-danger-tint text-danger"><HeartPulse aria-hidden size={20} className="shrink-0" /><span>{d.medical}</span></span>}
                {d.allergies && <span className="chip border-2 border-danger bg-danger-tint text-danger"><TriangleAlert aria-hidden size={20} className="shrink-0" /><span>Allergy: {d.allergies}</span></span>}
                {!alerts && <span className="text-ink-soft">None reported</span>}
              </div>
              <span className="leading-tight tabular-nums">
                {d.tank.mix === 'None' ? 'No tank' : <><b>{d.tank.count} × {d.tank.mix}</b><br />{d.tank.startPsi ? `${d.tank.startPsi} PSI` : 'PSI not set'}</>}
              </span>
              <span className="leading-tight">
                <b className={`flex items-center gap-1 ${FEE[d.pass.status].tone}`}>
                  {d.pass.status === 'paid' && <Check aria-hidden size={18} strokeWidth={3} />}<span className="lg:hidden">Pass: </span>{FEE[d.pass.status].text}
                </b>
              </span>
              <div role="group" aria-label={`Status of ${d.name}`} className="order-6 col-span-3 grid grid-cols-[1fr_1fr_1.3fr] md:col-span-4 lg:order-none lg:col-span-1">
                {STATUS_ORDER.map((s, i) => {
                  const { icon: Icon, label, solid } = STATUS[s]
                  const on = status === s
                  return (
                    <button
                      key={s} type="button" aria-pressed={on} onClick={() => onStatus(d, s)}
                      className={`-ml-0.5 flex min-h-14 flex-col items-center justify-center border-2 px-1 font-bold leading-tight first:ml-0 ${i === 0 ? 'rounded-l-control' : ''} ${i === 2 ? 'rounded-r-control' : ''} ${on ? `relative ${solid}` : 'border-line-strong bg-paper text-ink hover:bg-sea-tint active:bg-line'}`}
                    >
                      <span className="flex items-center gap-1.5"><Icon aria-hidden size={20} />{label}</span>
                      {on && s !== 'pier' && <span className="text-base font-normal tabular-nums">{clock(at)}</span>}
                    </button>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
      {shown.length === 0 && filter && <p className="mt-4 text-center text-lg">Nobody is marked {STATUS[filter].countLabel} for this dive.</p>}
    </section>
  )
}
