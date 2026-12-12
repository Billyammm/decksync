import { Fragment } from 'react'
import type { DiveSite, Trip } from '../types/manifest.ts'
import { crewNames, diveLabel, diveLeaders, longDate } from '../utils/manifest.ts'
import { encodeTag } from '../utils/qrWebRtc.ts'
import { QrImage } from './QrImage.tsx'

interface Props {
  trip: Trip
  dive: DiveSite
  width: 58 | 80
}

export function ThermalStrip({ trip, dive, width }: Props) {
  const { vessel, diveSites, date, departureTime } = trip.details
  const index = diveSites.indexOf(dive)
  const when = `${longDate(date)} ${departureTime}`
  const sample = trip.isSample && <p className="pos-sample">SAMPLE DATA</p>
  return (
    <div className="pos-strip" data-width={width} style={{ width: `${width}mm` }}>
      <h1>{vessel.name || 'Unnamed boat'}</h1>
      <p>{vessel.bodyNo}</p>
      <p>{when}</p>
      <p>Captain: {crewNames(trip, 'Boat Captain') || '—'}</p>
      <p>DM: {diveLeaders(trip.details.crew).map((c) => c.name).join(', ') || '—'}</p>
      {sample}
      <h2>Dive {index + 1}{dive.name && `: ${diveLabel(dive, index)}`}</h2>
      <table>
        <thead><tr><th>#</th><th className="pos-name">Name</th><th>Tank</th><th>Buddy</th><th>OUT</th><th>IN</th></tr></thead>
        <tbody>
          {trip.divers.map((d, i) => (
            <tr key={d.id}>
              <td>{i + 1}</td>
              <td className="pos-name">{d.name}{d.kind === 'intro' && ' (DSD)'}{(d.medical || d.allergies) && ' (!)'}</td>
              <td>{d.tank.mix === 'None' ? '—' : d.tank.mix}</td>
              <td>{d.buddyTeam || '—'}</td>
              <td><span className="pos-box" /></td>
              <td><span className="pos-box" /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>(!) Medical or allergy note, see tablet</p>
      <p className="pos-total">TOTAL {trip.divers.length} &nbsp; OUT ____ &nbsp; IN ____</p>
      {trip.divers.map((d, i) => (
        <Fragment key={d.id}>
          <p className="pos-cut">--- CUT HERE ---</p>
          <section className="pos-tag">
            <h2>#{i + 1} {d.name}</h2>
            <div>
              <QrImage text={encodeTag(trip.id, d.id)} label={`Verification QR for ${d.name}`} />
              <div>
                <p><b>{vessel.name}</b></p>
                <p>{when}</p>
                <p>Buddy team: <b>{d.buddyTeam || '—'}</b></p>
                <p>Tank: <b>{d.tank.mix === 'None' ? 'None' : `${d.tank.count} × ${d.tank.mix}`}</b></p>
                {sample}
              </div>
            </div>
          </section>
        </Fragment>
      ))}
      <p className="pos-cut">--- CUT HERE ---</p>
    </div>
  )
}
