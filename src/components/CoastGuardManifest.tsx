import type { Trip } from '../types/manifest.ts'
import { crewNames, dateTime, KINDS, longDate, namedCrew, soulsByRole, supervisorName } from '../utils/manifest.ts'

const dash = (v: string | number | null) => v || '—'
const PASS = { paid: 'PAID', unpaid: 'UNPAID', exempt: 'EXEMPT' }
const COLUMNS = ['5%', '17%', '6%', '10%', '17%', '19%', '12%', '14%']

export function CoastGuardManifest({ trip }: { trip: Trip }) {
  const { vessel, diveSites, coastGuard, tourism, passFee, date, departureTime, departurePoint } = trip.details
  const crew = namedCrew(trip)
  const souls = soulsByRole(trip)
  const passes = (status: keyof typeof PASS) => trip.divers.filter((p) => p.pass.status === status).length
  const clearance = (c: typeof coastGuard) => `${c.status === 'cleared' ? 'CLEARED' : 'PENDING'}${c.referenceNo && `, ref. ${c.referenceNo}`}`

  return (
    <article className="a4-doc">
      {trip.isSample && <p className="a4-sample">SAMPLE DATA. NOT FOR SUBMISSION.</p>}
      <header>
        <h1>Passenger and Crew Manifest</h1>
        <p>For Philippine Coast Guard, port and Mabini municipal tourism clearance</p>
      </header>

      <dl className="a4-facts">
        <div><dt>Vessel</dt><dd>{dash(vessel.name)}</dd></div>
        <div><dt>PCG registry no.</dt><dd>{dash(vessel.registryNo)}</dd></div>
        <div><dt>Body no.</dt><dd>{dash(vessel.bodyNo)}</dd></div>
        <div><dt>Date and departure</dt><dd>{longDate(date)}{departureTime && `, ${departureTime}`}</dd></div>
        <div><dt>Departure point</dt><dd>{dash(departurePoint)}</dd></div>
        <div><dt>Destination / dive sites</dt><dd>{dash(diveSites.map((s) => s.name).filter(Boolean).join(', '))}</dd></div>
      </dl>

      <table className="a4-souls">
        <caption>Souls on board</caption>
        <thead><tr><th>Crew</th><th>Certified divers</th><th>Intro / DSD (uncertified)</th><th>Snorkelers / non-divers</th><th>Total souls on board</th><th>Passengers / authorized limit</th></tr></thead>
        <tbody><tr><td>{souls.crew}</td><td>{souls.diver}</td><td>{souls.intro}</td><td>{souls['non-diver']}</td><td><b>{souls.total}</b></td><td>{trip.divers.length} / {vessel.maxPassengers}</td></tr></tbody>
      </table>

      <table>
        <caption>Crew</caption>
        <thead><tr><th style={{ width: '5%' }}>No.</th><th>Name</th><th>Role</th><th>Licence no.</th></tr></thead>
        <tbody>{crew.map((c, i) => <tr key={c.id}><td>{i + 1}</td><td>{c.name}</td><td>{c.role}</td><td>{dash(c.licenseNo)}</td></tr>)}</tbody>
      </table>

      <table className="a4-passengers">
        <caption>Passengers</caption>
        <colgroup>{COLUMNS.map((width, i) => <col key={i} style={{ width }} />)}</colgroup>
        <thead><tr><th>No.</th><th>Name and mobile</th><th>Age / sex</th><th>Nationality</th><th>Type and certification</th><th>Emergency contact</th><th>Mabini diver pass</th><th>Waiver</th></tr></thead>
        <tbody>
          {trip.divers.map((p, i) => (
            <tr key={p.id}>
              <td>{i + 1}</td>
              <td><b>{p.name}</b><br />{p.phone}</td>
              <td>{dash(p.age)} / {p.sex || '—'}</td>
              <td>{dash(p.nationality)}</td>
              <td>{KINDS[p.kind]}{p.kind === 'diver' && <><br />{[p.certAgency, p.certLevel].filter(Boolean).join(' ')}<br />{p.certNumber}</>}{p.kind === 'intro' && <><br />Supervisor: {supervisorName(trip, p) || 'not assigned'}</>}</td>
              <td>{p.emergency.name ? <>{p.emergency.name}{p.emergency.relation && ` (${p.emergency.relation})`}<br />{p.emergency.phone}</> : '—'}</td>
              <td><b>{PASS[p.pass.status]}</b><br />{p.pass.receiptNo}</td>
              <td>
                {p.waiver.signature
                  ? <><img src={p.waiver.signature} alt={`Signature of ${p.waiver.signedBy}`} />{p.waiver.signedBy !== p.name && <>By {p.waiver.signedBy}<br /></>}{dateTime(p.waiver.signedAt)}</>
                  : <b>NOT SIGNED</b>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="a4-keep">
        <table>
          <caption>Mabini environmental fee and clearances</caption>
          <tbody>
            <tr><th>Diver pass</th><td>{passes('paid')} paid, {passes('unpaid')} unpaid, {passes('exempt')} exempt{passFee > 0 && `. ₱${passFee.toLocaleString()} per person, ₱${(passes('paid') * passFee).toLocaleString()} for paid passes`}</td></tr>
            <tr><th>Mabini Tourism / Bantay Dagat</th><td>{clearance(tourism)}</td></tr>
            <tr><th>Philippine Coast Guard</th><td>{clearance(coastGuard)}</td></tr>
          </tbody>
        </table>
        <p className="a4-certify">I certify that this manifest lists every person on board and that the details are true to the best of my knowledge.</p>
        <div className="a4-signatures">
          {[
            ['Boat Captain', crewNames(trip, 'Boat Captain')], ['Dive Master', crewNames(trip, 'Dive Master')],
            ['Mabini Tourism / Bantay Dagat', ''], ['Philippine Coast Guard (PCG) Clearance', ''],
          ].map(([role, who]) => (
            <div key={role}>
              <div className="a4-sign-space">{!who && 'Stamp'}</div>
              <p><b>{who || ' '}</b></p><p>{role}</p><p>Signature, date and time</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  )
}
