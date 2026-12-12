import type { CrewMember, Diver, GasMix, PassengerKind, PassFeeStatus } from '../types/manifest.ts'
import { diveLeaders, KINDS, RENTALS, TEAMS } from '../utils/manifest.ts'
import { Num, Select, Text } from './fields.tsx'

interface Props {
  diver: Diver
  set(patch: Partial<Diver>): void
  /** Check-in cards leave out what only the shop fills in: tanks, buddy team and pass receipt. */
  cardOnly?: boolean
  passFee?: number
  crew?: CrewMember[]
}

const grid = 'grid gap-4 sm:grid-cols-2'
const agencies = ['PADI', 'SSI', 'NAUI', 'CMAS', 'SDI', 'TDI', 'BSAC', 'RAID', 'GUE']
const kindOptions = Object.entries(KINDS) as [PassengerKind, string][]
const teamOptions: [string, string][] = [['', 'None'], ...TEAMS.map((t): [string, string] => [t, `Team ${t}`])]

export function DiverFields({ diver: d, set, cardOnly, passFee = 0, crew = [] }: Props) {
  const leaders = diveLeaders(crew)
  return (
    <>
      <h3 className="section-title">Passenger</h3>
      <div className={grid}>
        <Text label="Full name (required)" value={d.name} maxLength={120} required onChange={(name) => set({ name })} className="sm:col-span-2" />
        <Select label="Type" value={d.kind} options={kindOptions}
          onChange={(kind) => set({ kind, tank: kind === 'non-diver' ? { mix: 'None', count: 0, startPsi: null } : d.tank.mix === 'None' ? { ...d.tank, mix: 'Air', count: 2 } : d.tank })} />
        <Text label="Nationality" value={d.nationality} maxLength={60} onChange={(nationality) => set({ nationality })} />
        <div className="grid grid-cols-2 gap-4">
          <Num label="Age" value={d.age} max={120} onChange={(age) => set({ age })} />
          <Select label="Sex" value={d.sex} options={[['', 'Not set'], ['F', 'Female'], ['M', 'Male']]} onChange={(sex) => set({ sex })} />
        </div>
        <Text label="Mobile number" type="tel" value={d.phone} maxLength={40} onChange={(phone) => set({ phone })} />
      </div>

      <h3 className="section-title">Emergency contact</h3>
      <div className={grid}>
        <Text label="Contact name" value={d.emergency.name} maxLength={120} onChange={(name) => set({ emergency: { ...d.emergency, name } })} className="sm:col-span-2" />
        <Text label="Relationship" value={d.emergency.relation} maxLength={60} onChange={(relation) => set({ emergency: { ...d.emergency, relation } })} />
        <Text label="Contact number" type="tel" value={d.emergency.phone} maxLength={40} onChange={(phone) => set({ emergency: { ...d.emergency, phone } })} />
      </div>

      {d.kind === 'intro' && !cardOnly && <>
        <h3 className="section-title">Supervision</h3>
        <Select label="Supervising Dive Master or Instructor (optional)" value={leaders.some((c) => c.id === d.supervisorId) ? d.supervisorId : ''}
          options={[['', 'Not assigned'], ...leaders.map((c): [string, string] => [c.id, `${c.name} (${c.role})`])]} onChange={(supervisorId) => set({ supervisorId })} />
        {!leaders.length && <p className="mt-2">Add a Dive Master or Instructor under Trip to assign one.</p>}
      </>}

      {d.kind === 'diver' && <>
        <h3 className="section-title">Certification</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Text label="Agency" list="agencies" value={d.certAgency} maxLength={40} onChange={(certAgency) => set({ certAgency })} />
          <datalist id="agencies">{agencies.map((a) => <option key={a} value={a} />)}</datalist>
          <Text label="Level" value={d.certLevel} maxLength={60} onChange={(certLevel) => set({ certLevel })} />
          <Text label="Card number" value={d.certNumber} maxLength={40} onChange={(certNumber) => set({ certNumber })} />
        </div>
      </>}

      <h3 className="section-title">Medical and allergies</h3>
      <div className={grid}>
        <Text label="Medical conditions" placeholder="Leave blank if none" value={d.medical} maxLength={300} onChange={(medical) => set({ medical })} />
        <Text label="Allergies" placeholder="Leave blank if none" value={d.allergies} maxLength={300} onChange={(allergies) => set({ allergies })} />
      </div>

      <h3 className="section-title">{cardOnly ? 'Rental gear needed' : 'Tank, buddy and rental gear'}</h3>
      {!cardOnly && (
        <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Select<GasMix> label="Tank mix" value={d.tank.mix} options={[['Air', 'Air'], ['EAN32', 'EAN32'], ['EAN36', 'EAN36'], ['None', 'No tank']]}
            onChange={(mix) => set({ tank: mix === 'None' ? { mix, count: 0, startPsi: null } : { ...d.tank, mix, count: d.tank.count || 2 } })} />
          <Num label="Tanks" value={d.tank.count} onChange={(count) => set({ tank: { ...d.tank, count: count ?? 0 } })} />
          <Num label="Start PSI" value={d.tank.startPsi} onChange={(startPsi) => set({ tank: { ...d.tank, startPsi } })} />
          <Select label="Buddy team" value={d.buddyTeam} options={teamOptions} onChange={(buddyTeam) => set({ buddyTeam })} />
        </div>
      )}
      <div role="group" aria-label="Rental gear" className="flex flex-wrap gap-2">
        {RENTALS.map((r) => {
          const on = d.rentals.includes(r)
          return (
            <label key={r} className={`btn has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sea-bright ${on ? 'border-sea bg-sea text-white' : 'border-line-strong bg-paper hover:bg-sea-tint'}`}>
              <input type="checkbox" className="size-5" checked={on} onChange={() => set({ rentals: on ? d.rentals.filter((x) => x !== r) : [...d.rentals, r] })} />
              {r}
            </label>
          )
        })}
      </div>

      {!cardOnly && <>
        <h3 className="section-title">Mabini diver pass</h3>
        <div className={grid}>
          <Select<PassFeeStatus> label={passFee ? `Fee status (₱${passFee.toLocaleString()} per person)` : 'Fee status'} value={d.pass.status}
            options={[['unpaid', 'Unpaid'], ['paid', 'Paid'], ['exempt', 'Exempt']]} onChange={(status) => set({ pass: { ...d.pass, status } })} />
          <Text label="Receipt number" value={d.pass.receiptNo} maxLength={60} onChange={(receiptNo) => set({ pass: { ...d.pass, receiptNo } })} />
        </div>
      </>}
    </>
  )
}
