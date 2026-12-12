import LZString from 'lz-string'
import type { Diver, Trip } from '../types/manifest.ts'
import { parseDiver, parseTrip, uid } from './manifest.ts'

// ---------- QR text: "DS1" + kind letter + ":" + compressed JSON ----------

const pack = (kind: string, data: unknown) => `DS1${kind}:${LZString.compressToEncodedURIComponent(JSON.stringify(data))}`

function unpack(kind: string, text: string): unknown {
  const clean = text.trim()
  if (!clean.startsWith('DS1')) throw new Error('That is not a DeckSync code.')
  if (!clean.startsWith(`DS1${kind}:`)) throw new Error('That DeckSync code belongs to a different step.')
  try {
    return JSON.parse(LZString.decompressFromEncodedURIComponent(clean.slice(5)) || '')
  } catch {
    throw new Error('The code is incomplete. Scan or copy it again.')
  }
}

/** Check-in details only. Signatures are too large for a QR code, so divers sign on the pier tablet. */
export const encodeDiver = (d: Diver) => pack('D', [
  d.id, d.name, d.kind, d.age, d.sex, d.nationality, d.phone, d.emergency.name, d.emergency.relation, d.emergency.phone,
  d.certAgency, d.certLevel, d.certNumber, d.medical, d.allergies, d.rentals,
])

export function decodeDiver(text: string): Diver {
  const r = unpack('D', text)
  if (!Array.isArray(r)) throw new Error('The code is incomplete. Scan or copy it again.')
  return parseDiver({
    id: r[0] || uid(), name: r[1], kind: r[2], age: r[3], sex: r[4], nationality: r[5], phone: r[6],
    emergency: { name: r[7], relation: r[8], phone: r[9] },
    certAgency: r[10], certLevel: r[11], certNumber: r[12], medical: r[13], allergies: r[14], rentals: r[15],
    tank: r[2] === 'non-diver' ? { mix: 'None', count: 0 } : { mix: 'Air', count: 2 },
  })
}

/** Boarding-tag QR: ids only, so a lost tag reveals nothing about the diver. */
export const encodeTag = (tripId: string, diverId: string) => `DS1T:${tripId}|${diverId}`
export const isTag = (text: string) => text.trim().startsWith('DS1T:')
export function decodeTag(text: string) {
  const [tripId, diverId] = text.trim().slice(5).split('|')
  return { tripId, diverId }
}

// ---------- SDP compaction: fewer characters make a QR with larger squares ----------

const SDP_KEEP = /^(v=|o=|s=|t=|m=|c=|a=(group|ice-ufrag|ice-pwd|fingerprint|setup|mid|sctp-port):)/
/**
 * Text that repeats in every SDP, each swapped for one control character. Order matters: if this list
 * changes, change the "DS1" prefix too, so tablets on different versions refuse each other's codes.
 */
const SDP_PHRASES = [
  '\r\no=- ', ' IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n', 'a=group:BUNDLE 0\r\n',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\n', 'a=candidate:', ' 1 udp ', '.local ',
  ' typ host\r\n', 'a=ice-ufrag:', '\r\na=ice-pwd:', '\r\na=fingerprint:sha-256 ', '\r\na=setup:', 'a=mid:0\r\n', 'a=sctp-port:5000\r\n',
]
const token = (i: number) => String.fromCharCode(14 + i)

/** Keeps only the lines a data channel needs, and only UDP addresses without their optional extras. */
export function compactSdp(sdp: string): string {
  const lines = sdp.split('\r\n').flatMap((line) => {
    if (!line.startsWith('a=candidate:')) return SDP_KEEP.test(line) ? [line] : []
    return /^a=candidate:\S+ \d+ udp \d+ \S+ \d+ typ \S+/i.exec(line)?.[0] ?? []
  })
  const short = `${lines.join('\r\n')}\r\n`.replace(/(a=fingerprint:sha-256 )(\S+)/g, (_, label, hex) => label + hex.replaceAll(':', ''))
  return SDP_PHRASES.reduce((text, phrase, i) => text.replaceAll(phrase, token(i)), short)
}

export const expandSdp = (compact: string) =>
  SDP_PHRASES.reduce((text, phrase, i) => text.replaceAll(token(i), phrase), compact)
    .replace(/(a=fingerprint:sha-256 )(\S+)/g, (_, label, hex) => label + hex.match(/.{1,2}/g).join(':'))

// ---------- Tablet-to-tablet sync ----------

const ICE_TIMEOUT = 2000
const CHUNK = 16_000
const MAX_TRANSFER = 60_000_000

export type SyncPhase = 'generating' | 'awaiting' | 'connected' | 'synced'

export interface SyncEvents {
  onPhase(phase: SyncPhase): void
  onError(message: string): void
  getTrip(): Trip
  /** Merges the received trip into this tablet, saves it, and returns the merged trip. */
  receive(trip: Trip): Promise<Trip>
}

export interface SyncSession {
  /** Offer text (host) or answer text (guest), ready to show as a QR code. */
  code: string
  acceptAnswer(text: string): Promise<void>
  close(): void
}

/** The QR is our only signalling message, so it must already contain every local network address. */
function iceGathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => { if (pc.iceGatheringState === 'complete') done() }
    const timer = setTimeout(done, ICE_TIMEOUT)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

async function sendText(channel: RTCDataChannel, text: string) {
  channel.send(`#${text.length}`)
  for (let i = 0; i < text.length; i += CHUNK) {
    if (channel.bufferedAmount > 1_000_000)
      await new Promise<void>((resolve) => {
        channel.bufferedAmountLowThreshold = 250_000
        channel.addEventListener('bufferedamountlow', () => resolve(), { once: true })
      })
    channel.send(text.slice(i, i + CHUNK))
  }
}

/** Reassembles "#length" followed by chunks into whole messages. */
export function messageReader(onMessage: (text: string) => void) {
  let expected = -1
  let got = 0
  let parts: string[] = []
  return (chunk: string) => {
    if (expected < 0) {
      const length = /^#\d+$/.test(chunk) ? Number(chunk.slice(1)) : NaN
      if (!(length <= MAX_TRANSFER)) throw new Error('The other tablet sent data this app does not understand.')
      expected = length
      return
    }
    parts.push(chunk)
    got += chunk.length
    if (got < expected) return
    const text = parts.join('')
    expected = -1
    got = 0
    parts = []
    onMessage(text)
  }
}

/**
 * The host sends its trip, the guest merges it and sends the result back, the host applies that and
 * sends "done". Pass the host's `offer` to act as the guest, or omit it to act as the host.
 */
export async function startSync(events: SyncEvents, offer?: string): Promise<SyncSession> {
  const isHost = offer === undefined
  const remote = isHost ? '' : expandSdp(String(unpack('O', offer)))
  // No STUN or TURN servers: only addresses on the local Wi-Fi or hotspot are gathered.
  const pc = new RTCPeerConnection({ iceServers: [] })
  let finished = false

  const close = () => { finished = true; pc.close() }
  const fail = (message: string) => {
    if (finished) return
    close()
    events.onError(message)
  }
  const finish = () => { finished = true; events.onPhase('synced') }

  const attach = (channel: RTCDataChannel) => {
    const send = (data: unknown) => sendText(channel, JSON.stringify(data))
    const handle = async (text: string) => {
      const message: unknown = JSON.parse(text)
      if (message === 'done') return finish()
      const merged = await events.receive(parseTrip(message))
      await send(isHost ? 'done' : merged)
      if (isHost) finish()
    }
    const report = (e: unknown) =>
      fail(e instanceof Error && !(e instanceof DOMException) ? e.message : 'The connection dropped. Start the sync again.')
    const read = messageReader((text) => void handle(text).catch(report))

    channel.onmessage = (e) => { try { read(String(e.data)) } catch (err) { report(err) } }
    channel.onclose = () => fail('The other tablet disconnected before the sync finished. Start again.')
    const opened = () => {
      events.onPhase('connected')
      if (isHost) send(events.getTrip()).catch(report)
    }
    if (channel.readyState === 'open') opened()
    else channel.onopen = opened
  }

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed')
      fail('The tablets could not reach each other. Put both on the same Wi-Fi or phone hotspot, then start again.')
  }

  try {
    if (isHost) {
      attach(pc.createDataChannel('manifest'))
      await pc.setLocalDescription(await pc.createOffer())
    } else {
      pc.ondatachannel = (e) => attach(e.channel)
      await pc.setRemoteDescription({ type: 'offer', sdp: remote })
      await pc.setLocalDescription(await pc.createAnswer())
    }
    await iceGathered(pc)
  } catch (e) {
    close()
    throw e
  }

  return {
    code: pack(isHost ? 'O' : 'A', compactSdp(pc.localDescription!.sdp)),
    acceptAnswer: (text) => pc.setRemoteDescription({ type: 'answer', sdp: expandSdp(String(unpack('A', text))) }),
    close,
  }
}
