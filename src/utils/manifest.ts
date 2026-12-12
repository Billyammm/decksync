import type {
  CrewMember, CrewRole, Diver, DiveLog, DiveSite, DiveStatus, Headcount, PassengerKind, Stamp, Trip, TripDetails,
} from '../types/manifest.ts'

export const RENTALS = ['Mask', 'Fins', 'Wetsuit', 'BCD', 'Regulator', 'Computer', 'Weights']
export const TEAMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
export const ROLES: CrewRole[] = ['Boat Captain', 'Dive Master', 'Instructor', 'Boat Crew']
export const KINDS: Record<PassengerKind, string> = {
  diver: 'Certified diver', intro: 'Intro / DSD', 'non-diver': 'Snorkeler / non-diver',
}

/** crypto.randomUUID is missing on plain-http pages, so build ids from getRandomValues. */
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')

/** A stamp that always beats `prev`, even if this tablet's clock runs behind the one that wrote it. */
export function nextStamp(prev = ''): Stamp {
  const floor = prev ? Date.parse(prev) + 1 : 0
  return new Date(Math.max(Date.now(), floor)).toISOString()
}

export function blankDiver(): Diver {
  return {
    id: uid(), name: '', kind: 'diver', age: null, sex: '', nationality: '', phone: '',
    emergency: { name: '', relation: '', phone: '' },
    certAgency: '', certLevel: '', certNumber: '', medical: '', allergies: '', buddyTeam: '', supervisorId: '',
    tank: { mix: 'Air', count: 2, startPsi: null },
    rentals: [], pass: { status: 'unpaid', receiptNo: '' },
    updatedAt: '', waiver: { signature: null, signedBy: '', signedAt: null, updatedAt: '' }, dives: {},
  }
}

// ---------- Roll call ----------

export const statusOn = (d: Diver, diveId: string): DiveStatus => d.dives[diveId]?.status ?? 'pier'

export function headcount(divers: Diver[], diveId: string): Headcount {
  const count: Headcount = { total: divers.length, pier: 0, out: 0, returned: 0 }
  for (const d of divers) count[statusOn(d, diveId)]++
  return count
}

export function soulsByRole(trip: Trip) {
  const count = { diver: 0, intro: 0, 'non-diver': 0, crew: namedCrew(trip).length }
  for (const d of trip.divers) count[d.kind]++
  return { ...count, total: trip.divers.length + count.crew }
}

/** Dives on which this diver is still marked Out, apart from `exceptId`. */
export const stillOutOn = (d: Diver, sites: DiveSite[], exceptId = '') =>
  sites.filter((s) => s.id !== exceptId && statusOn(d, s.id) === 'out')

/** Why this diver cannot be marked Out on this dive, or null if they can. */
export function outBlocker(trip: Trip, d: Diver, diveId: string): string | null {
  const max = trip.details.vessel.maxPassengers
  if (trip.divers.length > max)
    return `${trip.divers.length} passengers on a boat limited to ${max}. Remove passengers before anyone goes out.`
  if (!d.waiver.signature) return `${d.name} has not signed the waiver.`
  const other = stillOutOn(d, trip.details.diveSites, diveId)[0]
  return other ? `${d.name} is still marked Out on ${other.name || 'another dive'}. Confirm they returned first.` : null
}

export function setStatus(trip: Trip, diverId: string, diveId: string, status: DiveStatus): Trip {
  return {
    ...trip,
    divers: trip.divers.map((d) =>
      d.id === diverId
        ? { ...d, dives: { ...d.dives, [diveId]: { status, at: nextStamp(d.dives[diveId]?.at) } } }
        : d),
  }
}

// ---------- Roster edits ----------

export const isFull = (trip: Trip) => trip.divers.length >= trip.details.vessel.maxPassengers

/** Adds or updates a diver. Returns the trip unchanged when adding would exceed the passenger limit. */
export function saveDiver(trip: Trip, diver: Diver): Trip {
  const current = trip.divers.find((d) => d.id === diver.id)
  if (!current && isFull(trip)) return trip
  const prev = [diver.updatedAt, trip.removed[diver.id] ?? ''].sort().at(-1)
  // The form never edits dive logs, so keep the roster's: they may have changed while it was open.
  const saved = { ...diver, dives: current?.dives ?? diver.dives, updatedAt: nextStamp(prev) }
  return {
    ...trip,
    divers: current ? trip.divers.map((d) => (d.id === diver.id ? saved : d)) : [...trip.divers, saved],
  }
}

const lastTouched = (d: Diver): Stamp =>
  [d.updatedAt, d.waiver.updatedAt, ...Object.values(d.dives).map((l) => l.at)].sort().at(-1) ?? ''

export function removeDiver(trip: Trip, id: string): Trip {
  const diver = trip.divers.find((d) => d.id === id)
  if (!diver) return trip
  return {
    ...trip,
    divers: trip.divers.filter((d) => d.id !== id),
    removed: { ...trip.removed, [id]: nextStamp(lastTouched(diver)) },
  }
}

export function saveDetails(trip: Trip, details: TripDetails): Trip {
  return { ...trip, details: { ...details, updatedAt: nextStamp(trip.details.updatedAt) } }
}

// ---------- Merge ----------

/** Later stamp wins. Ties break on content, so both tablets pick the same side. */
function newer<T>(a: T, b: T, stamp: (x: T) => Stamp): T {
  if (stamp(a) !== stamp(b)) return stamp(a) > stamp(b) ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

function mergeDiver(a: Diver, b: Diver): Diver {
  // Details, waiver and each dive merge separately: fixing a phone number on one tablet
  // must never undo a "Returned" or a signature captured on the other.
  const detailsOf = (d: Diver) => ({ ...d, waiver: null, dives: null })
  const base = newer(detailsOf(a), detailsOf(b), (d) => d.updatedAt)
  const dives: Record<string, DiveLog> = { ...a.dives }
  for (const [id, log] of Object.entries(b.dives))
    dives[id] = dives[id] ? newer(dives[id], log, (l) => l.at) : log
  return { ...base, waiver: newer(a.waiver, b.waiver, (w) => w.updatedAt), dives }
}

/** Combines two copies of the same trip. Argument order only affects roster order, never content. */
export function mergeTrips(a: Trip, b: Trip): Trip {
  const removed = { ...a.removed }
  for (const [id, at] of Object.entries(b.removed)) if (at > (removed[id] ?? '')) removed[id] = at

  const byId = new Map(a.divers.map((d) => [d.id, d]))
  for (const d of b.divers) {
    const mine = byId.get(d.id)
    byId.set(d.id, mine ? mergeDiver(mine, d) : d)
  }
  return {
    id: a.id,
    isSample: a.isSample && b.isSample,
    details: newer(a.details, b.details, (d) => d.updatedAt),
    divers: [...byId.values()].filter((d) => !removed[d.id] || lastTouched(d) > removed[d.id]),
    removed,
  }
}

// ---------- Validation of data from files, QR codes and other tablets ----------

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {})
const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback
/** Rejects far-future stamps too: one of those would win every later merge. */
const stamp = (v: unknown): Stamp => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isNaN(t) || t > Date.now() + 2 * 86_400_000 ? '' : new Date(t).toISOString()
}
const signature = (v: unknown) =>
  typeof v === 'string' && /^data:image\/(png|svg\+xml)[;,]/.test(v) && v.length < 2_000_000 ? v : null

export function parseDiver(input: unknown): Diver {
  const d = obj(input)
  const name = str(d.name, 120).trim()
  if (!name || !str(d.id, 64)) throw new Error('A passenger record has no name or ID.')
  const e = obj(d.emergency), t = obj(d.tank), p = obj(d.pass), w = obj(d.waiver)
  const image = signature(w.signature)
  const dives: Record<string, DiveLog> = {}
  for (const [id, raw] of Object.entries(obj(d.dives))) {
    const at = stamp(obj(raw).at)
    if (at) dives[id] = { status: oneOf(obj(raw).status, ['pier', 'out', 'returned'], 'pier'), at }
  }
  return {
    id: str(d.id, 64), name,
    kind: oneOf(d.kind, ['diver', 'intro', 'non-diver'], 'diver'),
    age: num(d.age), sex: oneOf(d.sex, ['M', 'F', ''], ''),
    nationality: str(d.nationality, 60), phone: str(d.phone, 40),
    emergency: { name: str(e.name, 120), relation: str(e.relation, 60), phone: str(e.phone, 40) },
    certAgency: str(d.certAgency, 40), certLevel: str(d.certLevel, 60), certNumber: str(d.certNumber, 40),
    medical: str(d.medical), allergies: str(d.allergies), buddyTeam: oneOf(d.buddyTeam, TEAMS, ''), supervisorId: str(d.supervisorId, 64),
    tank: { mix: oneOf(t.mix, ['Air', 'EAN32', 'EAN36', 'None'], 'Air'), count: num(t.count) ?? 0, startPsi: num(t.startPsi) },
    rentals: list(d.rentals).filter((r): r is string => RENTALS.includes(r as string)),
    pass: { status: oneOf(p.status, ['paid', 'unpaid', 'exempt'], 'unpaid'), receiptNo: str(p.receiptNo, 60) },
    updatedAt: stamp(d.updatedAt),
    waiver: {
      signature: image, signedBy: str(w.signedBy, 120),
      signedAt: image ? stamp(w.signedAt) || null : null, updatedAt: stamp(w.updatedAt),
    },
    dives,
  }
}

export function parseTrip(input: unknown): Trip {
  const t = obj(input), d = obj(t.details), v = obj(d.vessel)
  const id = str(t.id, 64)
  if (!id || !t.details || !Array.isArray(t.divers)) throw new Error('This is not a DeckSync trip.')
  const clearance = (raw: unknown) => ({
    status: oneOf(obj(raw).status, ['pending', 'cleared'], 'pending'), referenceNo: str(obj(raw).referenceNo, 60),
  })
  const sites = list(d.diveSites).map(obj).filter((s) => str(s.id)).map((s) => ({ id: str(s.id, 64), name: str(s.name, 80) }))
  return {
    id, isSample: t.isSample === true,
    details: {
      date: str(d.date, 10), departureTime: str(d.departureTime, 5), departurePoint: str(d.departurePoint, 120),
      vessel: {
        name: str(v.name, 80), registryNo: str(v.registryNo, 60), bodyNo: str(v.bodyNo, 60),
        maxPassengers: Math.floor(num(v.maxPassengers) ?? 0),
      },
      crew: list(d.crew).map(obj).map((c) => ({
        id: str(c.id, 64) || uid(), name: str(c.name, 120), role: oneOf(c.role, ROLES, 'Boat Crew'), licenseNo: str(c.licenseNo, 60),
      })),
      diveSites: sites.length ? sites : [{ id: 'dive-1', name: '' }],
      coastGuard: clearance(d.coastGuard), tourism: clearance(d.tourism),
      passFee: num(d.passFee) ?? 0, updatedAt: stamp(d.updatedAt),
    },
    divers: t.divers.map(parseDiver),
    removed: Object.fromEntries(Object.entries(obj(t.removed)).map(([k, at]) => [k, stamp(at)]).filter(([, at]) => at)),
  }
}

// ---------- Display ----------

export const namedCrew = (trip: Trip) => trip.details.crew.filter((c) => c.name.trim())

export const crewNames = (trip: Trip, role: CrewRole) =>
  namedCrew(trip).filter((c) => c.role === role).map((c) => c.name).join(', ')

/** Crew who may lead or supervise divers. */
export const diveLeaders = (crew: CrewMember[]) =>
  crew.filter((c) => c.name.trim() && (c.role === 'Dive Master' || c.role === 'Instructor'))

/** Empty when nobody is assigned, or when that person has since left the crew list. */
export const supervisorName = (trip: Trip, d: Diver) =>
  (d.kind === 'intro' && diveLeaders(trip.details.crew).find((c) => c.id === d.supervisorId)?.name) || ''

export const diveLabel = (site: DiveSite, index: number) => site.name || `Dive ${index + 1}`

export const clock = (at: Stamp | null | undefined) =>
  at ? new Date(at).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''

export const dateTime = (at: Stamp | null | undefined) =>
  at ? new Date(at).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : ''

export const longDate = (date: string) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-PH', { dateStyle: 'long' }) : 'No date set'
