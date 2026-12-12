/** All timestamps are ISO strings from Date.toISOString(), so they compare correctly as plain text. */
export type Stamp = string

export type DiveStatus = 'pier' | 'out' | 'returned'

export interface DiveLog {
  status: DiveStatus
  at: Stamp
}

export interface DiveSite {
  id: string
  name: string
}

export interface Vessel {
  name: string
  registryNo: string
  bodyNo: string
  /** Passenger limit on the vessel's safety certificate. Crew are not counted against it. */
  maxPassengers: number
}

export type CrewRole = 'Boat Captain' | 'Dive Master' | 'Instructor' | 'Boat Crew'

export interface CrewMember {
  id: string
  name: string
  role: CrewRole
  licenseNo: string
}

export interface Waiver {
  /** Signature image as a data URL, or null when unsigned. */
  signature: string | null
  signedBy: string
  signedAt: Stamp | null
  updatedAt: Stamp
}

export type GasMix = 'Air' | 'EAN32' | 'EAN36' | 'None'

export interface TankAllocation {
  mix: GasMix
  count: number
  startPsi: number | null
}

export type PassFeeStatus = 'paid' | 'unpaid' | 'exempt'

export interface DiverPass {
  status: PassFeeStatus
  receiptNo: string
}

/** 'intro' is an uncertified diver on Discover Scuba Diving (DSD) or a similar supervised dive. */
export type PassengerKind = 'diver' | 'intro' | 'non-diver'

export interface EmergencyContact {
  name: string
  relation: string
  phone: string
}

export interface Diver {
  id: string
  name: string
  kind: PassengerKind
  age: number | null
  sex: 'M' | 'F' | ''
  nationality: string
  phone: string
  emergency: EmergencyContact
  certAgency: string
  certLevel: string
  certNumber: string
  medical: string
  allergies: string
  buddyTeam: string
  /** CrewMember.id of the Dive Master or Instructor supervising an intro diver, or empty. */
  supervisorId: string
  tank: TankAllocation
  rentals: string[]
  pass: DiverPass
  /** Last change to the details above. The waiver and dive logs carry their own stamps. */
  updatedAt: Stamp
  waiver: Waiver
  /** Keyed by DiveSite.id. A missing entry means the diver is still at the pier for that dive. */
  dives: Record<string, DiveLog>
}

export interface Clearance {
  status: 'pending' | 'cleared'
  referenceNo: string
}

export interface TripDetails {
  date: string
  departureTime: string
  departurePoint: string
  vessel: Vessel
  crew: CrewMember[]
  diveSites: DiveSite[]
  coastGuard: Clearance
  tourism: Clearance
  /** Mabini diver pass fee per person in pesos, set by the shop. */
  passFee: number
  updatedAt: Stamp
}

export interface Trip {
  id: string
  isSample: boolean
  details: TripDetails
  divers: Diver[]
  /** Diver id -> when they were removed, so a sync cannot bring them back. */
  removed: Record<string, Stamp>
}

export interface Headcount {
  total: number
  pier: number
  out: number
  returned: number
}
