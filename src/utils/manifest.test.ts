import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleTrip } from '../data/sampleManifest.ts'
import type { Trip } from '../types/manifest.ts'
import {
  blankDiver, headcount, mergeTrips, outBlocker, parseTrip, removeDiver, saveDetails, saveDiver, setStatus, soulsByRole, statusOn, supervisorName,
} from './manifest.ts'
import { compactSdp, decodeDiver, encodeDiver, expandSdp, messageReader } from './qrWebRtc.ts'

const D1 = 'dive-1', D2 = 'dive-2'
const find = (t: Trip, id: string) => t.divers.find((d) => d.id === id)!

test('headcount is per dive and always adds up', () => {
  const t = sampleTrip()
  assert.deepEqual(headcount(t.divers, D1), { total: 12, pier: 4, out: 4, returned: 4 })
  assert.deepEqual(headcount(t.divers, D2), { total: 12, pier: 12, out: 0, returned: 0 })
})

test('nobody goes out unsigned, over capacity, or while still out on another dive', () => {
  const t = sampleTrip()
  assert.equal(outBlocker(t, find(t, 'sample-1'), D2), null)
  assert.match(outBlocker(t, find(t, 'sample-10'), D1)!, /waiver/)
  assert.match(outBlocker(t, find(t, 'sample-3'), D2)!, /still marked Out on Twin Rocks/)
  t.details.vessel.maxPassengers = 11
  assert.match(outBlocker(t, find(t, 'sample-1'), D2)!, /limited to 11/)
})

test('capacity stops new passengers but not edits, and ignores crew', () => {
  const t = sampleTrip()
  t.details.vessel.maxPassengers = 12
  assert.equal(saveDiver(t, { ...blankDiver(), name: 'Extra' }).divers.length, 12)
  assert.equal(saveDiver(t, { ...find(t, 'sample-1'), name: 'Renamed' }).divers[0].name, 'Renamed')
  t.details.vessel.maxPassengers = 13
  assert.equal(saveDiver(t, { ...blankDiver(), name: 'Extra' }).divers.length, 13)
})

test('merge keeps a details edit, a return and a signature made on different tablets', () => {
  const base = sampleTrip()
  const returned = setStatus(base, 'sample-3', D1, 'returned')
  const a = {
    ...returned,
    divers: returned.divers.map((d) => d.id === 'sample-3'
      ? { ...d, waiver: { ...d.waiver, signedBy: 'On A', updatedAt: new Date().toISOString() } } : d),
  }
  const b = saveDiver(base, { ...find(base, 'sample-3'), phone: '0999' })
  for (const m of [mergeTrips(a, b), mergeTrips(b, a)]) {
    const d = find(m, 'sample-3')
    assert.equal(d.phone, '0999')
    assert.equal(statusOn(d, D1), 'returned')
    assert.equal(d.waiver.signedBy, 'On A')
  }
})

test('merge gives the same result from either side, and is repeatable', () => {
  const base = sampleTrip()
  const a = saveDiver(base, { ...blankDiver(), name: 'Added on A' })
  const b = saveDetails(setStatus(base, 'sample-9', D1, 'out'), { ...base.details, departureTime: '09:00' })
  const ab = mergeTrips(a, b), ba = mergeTrips(b, a)
  const sorted = (t: Trip) => ({ ...t, divers: [...t.divers].sort((x, y) => x.id.localeCompare(y.id)) })
  assert.deepEqual(sorted(ab), sorted(ba))
  assert.deepEqual(mergeTrips(ab, ba), ab)
  assert.equal(ab.divers.length, 13)
  assert.equal(ab.details.departureTime, '09:00')
})

test('a removed diver stays removed, unless touched later on the other tablet', () => {
  const base = sampleTrip()
  const removed = removeDiver(base, 'sample-9')
  assert.equal(mergeTrips(base, removed).divers.length, 11)
  const at = new Date(Date.now() + 60_000).toISOString()
  const later = {
    ...base,
    divers: base.divers.map((d) => d.id === 'sample-9' ? { ...d, dives: { [D1]: { status: 'out' as const, at } } } : d),
  }
  assert.equal(mergeTrips(removed, later).divers.length, 12)
})

test('imported data is validated', () => {
  const t = sampleTrip()
  assert.deepEqual(parseTrip(JSON.parse(JSON.stringify(t))), t)
  assert.throws(() => parseTrip({ hello: 1 }))
  const bad = JSON.parse(JSON.stringify(t))
  bad.divers[0].waiver.signature = 'https://example.com/x.png'
  bad.divers[0].updatedAt = '2999-01-01T00:00:00.000Z'
  assert.equal(parseTrip(bad).divers[0].waiver.signature, null)
  assert.equal(parseTrip(bad).divers[0].updatedAt, '')
})

test('diver QR round-trips and rejects foreign or cut-off codes', () => {
  const d = { ...find(sampleTrip(), 'sample-4'), name: 'Zoë Peña' }
  const back = decodeDiver(encodeDiver(d))
  assert.equal(back.name, 'Zoë Peña')
  assert.equal(back.medical, d.medical)
  assert.equal(back.waiver.signature, null)
  assert.throws(() => decodeDiver('https://example.com'), /not a DeckSync/)
  assert.throws(() => decodeDiver(encodeDiver(d).slice(0, 30)), /incomplete/)
})

test('intro divers are counted apart, need a waiver, and can have a supervisor', () => {
  const t = sampleTrip()
  assert.deepEqual(soulsByRole(t), { diver: 10, intro: 1, 'non-diver': 1, crew: 4, total: 16 })
  const intro = find(t, 'sample-9')
  assert.equal(intro.kind, 'intro')
  assert.equal(supervisorName(t, intro), 'Arvin Castillo')
  assert.equal(supervisorName(t, { ...intro, supervisorId: 'left-the-crew' }), '')
  assert.equal(outBlocker(t, intro, D1), null)
  const unsigned = { ...intro, waiver: { ...intro.waiver, signature: null } }
  assert.match(outBlocker(t, unsigned, D1)!, /waiver/)
  assert.equal(decodeDiver(encodeDiver(intro)).kind, 'intro')
})

test('SDP compaction keeps what a data channel needs and drops the rest', () => {
  const needed = [
    'v=0', 'o=- 906673046857784 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    'a=candidate:3078437898 1 udp 2113937151 163b5c6a-a5a5-4335-8191-d72f8ed6b276.local 53657 typ host',
    'a=candidate:1 1 UDP 2122187007 192.168.43.1 50866 typ host',
    'a=ice-ufrag:jZyZ', 'a=ice-pwd:TY37Y68BevzxLiZpWV8ZdA7c',
    'a=fingerprint:sha-256 ' + Array(32).fill('8A').join(':'), 'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000',
  ]
  const full = needed.map((l) => l.includes('163b5c6a') ? `${l} generation 0 network-cost 999` : l)
  full.splice(5, 0, 'a=extmap-allow-mixed', 'a=extmap:1 urn:ietf:params:rtp-hdrext:ssrc-audio-level', 'a=msid-semantic: WMS')
  full.push('a=candidate:2 1 TCP 2105524479 192.168.43.1 9 typ host tcptype active', 'a=end-of-candidates', 'a=max-message-size:262144')
  const compact = compactSdp(full.join('\r\n') + '\r\n')
  assert.equal(expandSdp(compact), needed.join('\r\n') + '\r\n')
  assert.ok(compact.length < full.join('\r\n').length / 2)
})

test('chunked messages reassemble in order', () => {
  const got: string[] = []
  const read = messageReader((m) => got.push(m))
  for (const c of ['#6', 'abc', 'def', '#2', 'hi']) read(c)
  assert.deepEqual(got, ['abcdef', 'hi'])
  assert.throws(() => read('junk'))
})
