import type { Diver, DiveStatus, GasMix, PassFeeStatus, Trip } from '../types/manifest.ts'
import { blankDiver, uid } from '../utils/manifest.ts'

const localDate = () => new Date().toLocaleDateString('en-CA')

export function blankTrip(): Trip {
  return {
    id: uid(), isSample: false, divers: [], removed: {},
    details: {
      date: localDate(), departureTime: '08:00', departurePoint: 'Anilao, Mabini, Batangas',
      vessel: { name: '', registryNo: '', bodyNo: '', maxPassengers: 0 },
      crew: [
        { id: uid(), name: '', role: 'Boat Captain', licenseNo: '' },
        { id: uid(), name: '', role: 'Dive Master', licenseNo: '' },
      ],
      diveSites: [{ id: 'dive-1', name: '' }, { id: 'dive-2', name: '' }],
      coastGuard: { status: 'pending', referenceNo: '' }, tourism: { status: 'pending', referenceNo: '' },
      passFee: 0, updatedAt: '',
    },
  }
}

/** A pen-like scrawl that differs per person, standing in for a canvas signature. */
function sampleSignature(seed: number): string {
  let x = 12
  let path = `M${x} 62`
  for (let i = 0; i < 8; i++) {
    const lift = 14 + ((seed * 37 + i * 53) % 46)
    path += ` C${x + 6} ${78 - lift} ${x + 20} ${70 - lift} ${x + 17} ${58 + ((seed + i) % 3) * 5} S${x + 22} 68 ${x + 28} ${56 + ((seed * i) % 12)}`
    x += 28
  }
  path += ` M20 ${80 + (seed % 5)} Q140 ${68 + (seed % 9)} 262 78`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="96" viewBox="0 0 280 96"><path d="${path}" fill="none" stroke="#0b1b26" stroke-width="3" stroke-linecap="round"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

type Row = {
  name: string; age: number; sex: 'M' | 'F'; nat: string; phone: string
  em: [name: string, relation: string, phone: string]
  cert?: [agency: string, level: string, number: string]
  /** Crew id of the supervisor. Marks the person as an intro diver. */
  intro?: string
  team: string; mix?: GasMix; psi?: number; rentals?: string[]
  medical?: string; allergies?: string; pass: PassFeeStatus; unsigned?: true; dive1?: DiveStatus
}

const rows: Row[] = [
  { name: 'Andrea Villanueva', age: 34, sex: 'F', nat: 'Filipino', phone: '0917 555 0101', em: ['Paolo Villanueva', 'Spouse', '0917 555 0151'], cert: ['PADI', 'Rescue Diver', 'SAMPLE-1001'], team: 'A', mix: 'EAN32', psi: 3000, pass: 'paid', dive1: 'returned' },
  { name: 'Kenji Morita', age: 41, sex: 'M', nat: 'Japanese', phone: '+81 90 5550 0102', em: ['Yuko Morita', 'Spouse', '+81 90 5550 0152'], cert: ['SSI', 'Advanced Adventurer', 'SAMPLE-1002'], team: 'A', mix: 'EAN32', psi: 2950, pass: 'paid', allergies: 'Shellfish', dive1: 'returned' },
  { name: 'Miguel Santos', age: 29, sex: 'M', nat: 'Filipino', phone: '0918 555 0103', em: ['Teresa Santos', 'Mother', '0918 555 0153'], cert: ['PADI', 'Advanced Open Water', 'SAMPLE-1003'], team: 'B', psi: 3000, rentals: ['BCD', 'Regulator', 'Weights'], pass: 'paid', dive1: 'out' },
  { name: 'Claire Dubois', age: 37, sex: 'F', nat: 'French', phone: '+33 6 55 50 01 04', em: ['Luc Dubois', 'Brother', '+33 6 55 50 01 54'], cert: ['CMAS', '2-Star Diver', 'SAMPLE-1004'], team: 'B', psi: 3050, pass: 'paid', medical: 'Mild asthma, cleared by doctor, carries inhaler', dive1: 'out' },
  { name: 'Jose Ramon Aquino', age: 52, sex: 'M', nat: 'Filipino', phone: '0919 555 0105', em: ['Liza Aquino', 'Spouse', '0919 555 0155'], cert: ['NAUI', 'Master Scuba Diver', 'SAMPLE-1005'], team: 'C', mix: 'EAN36', psi: 2900, pass: 'paid', medical: 'Controlled hypertension, takes amlodipine', dive1: 'out' },
  { name: 'Hannah Schmidt', age: 26, sex: 'F', nat: 'German', phone: '+49 155 5550 0106', em: ['Karl Schmidt', 'Father', '+49 155 5550 0156'], cert: ['SSI', 'Open Water Diver', 'SAMPLE-1006'], team: 'C', psi: 3000, rentals: ['Mask', 'Fins', 'Wetsuit'], pass: 'unpaid', dive1: 'out' },
  { name: 'Park Ji-woo', age: 31, sex: 'F', nat: 'South Korean', phone: '+82 10 5550 0107', em: ['Park Min-ho', 'Brother', '+82 10 5550 0157'], cert: ['PADI', 'Open Water', 'SAMPLE-1007'], team: 'D', psi: 2980, rentals: ['Wetsuit', 'Computer'], pass: 'paid', allergies: 'Penicillin', dive1: 'returned' },
  { name: 'Daniel Okafor', age: 44, sex: 'M', nat: 'British', phone: '+44 7700 900108', em: ['Grace Okafor', 'Spouse', '+44 7700 900158'], cert: ['BSAC', 'Sports Diver', 'SAMPLE-1008'], team: 'D', psi: 3020, pass: 'paid', dive1: 'returned' },
  { name: 'Bianca Reyes', age: 23, sex: 'F', nat: 'Filipino', phone: '0920 555 0109', em: ['Ramon Reyes', 'Father', '0920 555 0159'], intro: 'crew-3', team: 'E', psi: 3000, rentals: ['Mask', 'Fins', 'Wetsuit', 'BCD', 'Regulator', 'Weights'], pass: 'unpaid' },
  { name: 'Thomas Lindqvist', age: 48, sex: 'M', nat: 'Swedish', phone: '+46 70 555 01 10', em: ['Eva Lindqvist', 'Spouse', '+46 70 555 01 60'], cert: ['SDI', 'Advanced Adventure', 'SAMPLE-1010'], team: 'E', mix: 'EAN32', psi: 2970, pass: 'paid', unsigned: true },
  { name: 'Carmela Bautista', age: 39, sex: 'F', nat: 'Filipino', phone: '0921 555 0111', em: ['Noel Bautista', 'Spouse', '0921 555 0161'], cert: ['PADI', 'Advanced Open Water', 'SAMPLE-1011'], team: 'F', psi: 3000, pass: 'paid', allergies: 'Bee and jellyfish stings' },
  { name: 'Lucas Bautista', age: 14, sex: 'M', nat: 'Filipino', phone: '0921 555 0111', em: ['Carmela Bautista', 'Mother', '0921 555 0111'], team: 'F', mix: 'None', rentals: ['Mask', 'Fins'], pass: 'exempt' },
]

/** Fictional people. Ids and stamps are fixed per day so two tablets showing the sample can sync. */
export function sampleTrip(): Trip {
  const date = localDate()
  const at = (time: string) => new Date(`${date}T${time}:00`).toISOString()
  const seeded = new Date(Date.parse(`${date}T00:00:00`) - 86_400_000).toISOString()

  const divers = rows.map((r, i): Diver => ({
    ...blankDiver(),
    id: `sample-${i + 1}`, name: r.name, kind: r.cert ? 'diver' : r.intro ? 'intro' : 'non-diver', age: r.age, sex: r.sex,
    nationality: r.nat, phone: r.phone, emergency: { name: r.em[0], relation: r.em[1], phone: r.em[2] },
    certAgency: r.cert?.[0] ?? '', certLevel: r.cert?.[1] ?? '', certNumber: r.cert?.[2] ?? '',
    medical: r.medical ?? '', allergies: r.allergies ?? '', buddyTeam: r.team, supervisorId: r.intro ?? '',
    tank: { mix: r.mix ?? 'Air', count: r.mix === 'None' ? 0 : 2, startPsi: r.psi ?? null },
    rentals: r.rentals ?? [], pass: { status: r.pass, receiptNo: r.pass === 'paid' ? `SAMPLE-${240 + i}` : '' },
    updatedAt: seeded,
    waiver: r.unsigned
      ? { signature: null, signedBy: '', signedAt: null, updatedAt: seeded }
      : { signature: sampleSignature(i + 1), signedBy: r.age < 18 ? r.em[0] : r.name, signedAt: at(`06:${30 + i}`), updatedAt: seeded },
    dives: r.dive1 ? { 'dive-1': { status: r.dive1, at: at(r.dive1 === 'out' ? '08:20' : '09:05') } } : {},
  }))

  return {
    id: `sample-${date}`, isSample: true, divers, removed: {},
    details: {
      date, departureTime: '07:30', departurePoint: 'Anilao Pier, Mabini, Batangas',
      vessel: { name: 'MB Amihan Explorer', registryNo: 'SAMPLE-REG-0417', bodyNo: 'MAB-SAMPLE-088', maxPassengers: 16 },
      crew: [
        { id: 'crew-1', name: 'Rodel Magsino', role: 'Boat Captain', licenseNo: 'SAMPLE-BC-01' },
        { id: 'crew-2', name: 'Joy Panopio', role: 'Dive Master', licenseNo: 'SAMPLE-DM-02' },
        { id: 'crew-3', name: 'Arvin Castillo', role: 'Instructor', licenseNo: 'SAMPLE-IN-03' },
        { id: 'crew-4', name: 'Nestor Abante', role: 'Boat Crew', licenseNo: '' },
      ],
      diveSites: [{ id: 'dive-1', name: 'Twin Rocks' }, { id: 'dive-2', name: 'Cathedral Rock' }],
      coastGuard: { status: 'pending', referenceNo: '' }, tourism: { status: 'cleared', referenceNo: 'SAMPLE-MT-031' },
      passFee: 200, updatedAt: seeded,
    },
  }
}
