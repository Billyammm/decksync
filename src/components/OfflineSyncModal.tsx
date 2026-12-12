import { Check, Copy, IdCard, QrCode, RotateCcw, ScanLine, TabletSmartphone } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Diver, Trip } from '../types/manifest.ts'
import { blankDiver, diveLabel, isFull, statusOn } from '../utils/manifest.ts'
import { decodeDiver, decodeTag, encodeDiver, isTag, startSync, type SyncPhase, type SyncSession } from '../utils/qrWebRtc.ts'
import { DiverFields } from './DiverFields.tsx'
import { Alert } from './fields.tsx'
import { Modal } from './Modal.tsx'
import { QrImage } from './QrImage.tsx'
import { QrScanner } from './QrScanner.tsx'
import { STATUS } from './status.ts'

interface Props {
  trip: Trip
  getTrip(): Trip
  receive(trip: Trip): Promise<Trip>
  onScanned(diver: Diver): void
  onClose(): void
}

export function OfflineSyncModal(props: Props) {
  const [mode, setMode] = useState<'card' | 'sync'>('card')
  const tab = (id: typeof mode, icon: ReactNode, text: string) => (
    <button type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={mode === id ? 'btn-primary' : 'btn-plain'}>{icon}{text}</button>
  )
  return (
    <Modal title="QR and sync" onClose={props.onClose}>
      <div className="mb-6 grid gap-2 sm:grid-cols-2">
        {tab('card', <IdCard aria-hidden size={22} />, 'Diver check-in QR')}
        {tab('sync', <TabletSmartphone aria-hidden size={22} />, 'Tablet-to-tablet sync')}
      </div>
      {mode === 'card' ? <CardPanel {...props} /> : <SyncPanel {...props} />}
    </Modal>
  )
}

const Choice = ({ icon, title, text, onClick }: { icon: ReactNode; title: string; text: string; onClick(): void }) => (
  <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-control border-2 border-line-strong p-4 text-left hover:bg-sea-tint active:bg-line">
    <span className="text-sea">{icon}</span>
    <span><span className="block text-xl font-bold">{title}</span>{text}</span>
  </button>
)

function CodeView({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState<'ok' | 'blocked' | null>(null)
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied('ok'), () => setCopied('blocked'))
  return (
    <div>
      <QrImage text={text} label={label} quiet={6} className="mx-auto w-full max-w-[min(36rem,68dvh)]" />
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        <button type="button" className="btn-plain" onClick={copy}><Copy aria-hidden size={20} />Copy code text</button>
        <span role="status" className="font-bold">{copied === 'ok' ? 'Copied' : copied === 'blocked' ? 'Copy blocked. Select the text below.' : ''}</span>
      </div>
      {copied === 'blocked' && <textarea readOnly className="field mt-3 h-24 break-all" value={text} aria-label="Code text" onFocus={(e) => e.target.select()} />}
    </div>
  )
}

// ---------- Express diver check-in ----------

function CardPanel({ trip, onScanned }: Props) {
  const [view, setView] = useState<'menu' | 'scan' | 'make' | 'show'>('menu')
  const [draft, setDraft] = useState(blankDiver)
  const [verified, setVerified] = useState('')
  const [error, setError] = useState('')

  const scanned = (text: string) => {
    setVerified('')
    if (isTag(text)) {
      const { tripId, diverId } = decodeTag(text)
      if (tripId !== trip.id) throw new Error('This boarding tag is for a different trip.')
      const d = trip.divers.find((x) => x.id === diverId)
      if (!d) throw new Error('This person is no longer on the manifest.')
      const dives = trip.details.diveSites.map((s, i) => `${diveLabel(s, i)}: ${STATUS[statusOn(d, s.id)].label}`).join('. ')
      return setVerified(`${d.name} is on this manifest. ${dives}.`)
    }
    const diver = decodeDiver(text)
    if (isFull(trip) && !trip.divers.some((d) => d.id === diver.id))
      throw new Error(`${diver.name} cannot be added. The boat has reached its passenger limit.`)
    onScanned(diver)
  }

  if (view === 'menu') return (
    <div className="space-y-3">
      <Choice icon={<ScanLine aria-hidden size={36} />} title="Scan a card" text="Check in a diver from their QR, or verify a boarding tag." onClick={() => setView('scan')} />
      <Choice icon={<QrCode aria-hidden size={36} />} title="Make a card" text="Fill in details on any phone, then show the QR at the pier." onClick={() => setView('make')} />
    </div>
  )
  const back = <button type="button" className="btn-plain" onClick={() => setView(view === 'show' ? 'make' : 'menu')}>Back</button>
  if (view === 'scan') return (
    <div className="space-y-4">
      {verified && <Alert tone="ok">{verified}</Alert>}
      <QrScanner target="the diver’s QR card or boarding tag" onText={scanned} />
      {back}
    </div>
  )
  if (view === 'make') return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault()
      if (!draft.name.trim()) return setError('Enter the full name first.')
      setError('')
      setView('show')
    }}>
      <DiverFields cardOnly diver={draft} set={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
      <p className="mt-6">The waiver is signed on the pier tablet after scanning.</p>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-3">{back}<button className="btn-primary">Create QR</button></div>
    </form>
  )
  return (
    <div className="space-y-4">
      <p className="text-center text-xl font-bold">{draft.name}</p>
      <CodeView text={encodeDiver(draft)} label={`Check-in QR for ${draft.name}`} />
      <p className="text-center">This code contains personal and medical details. Show it only to dive shop staff.</p>
      <div className="flex flex-wrap gap-3">
        {back}
        <button type="button" className="btn-plain" onClick={() => { setDraft(blankDiver()); setView('make') }}>Make another</button>
      </div>
    </div>
  )
}

// ---------- Serverless tablet-to-tablet sync ----------

const PHASES: [SyncPhase, string][] = [
  ['generating', 'Generating Offer'], ['awaiting', 'Awaiting Answer Scan'], ['connected', 'P2P Connected'], ['synced', 'Manifest Synced'],
]

/** WebRTC errors are DOMExceptions with text meant for developers. Our own messages pass through. */
const friendly = (e: unknown) =>
  e instanceof Error && !(e instanceof DOMException) ? e : new Error('That code could not be used. Start over on both tablets.')

function SyncPanel({ trip, getTrip, receive }: Props) {
  const [role, setRole] = useState<'host' | 'guest' | null>(null)
  const [phase, setPhase] = useState<SyncPhase | null>(null)
  const [code, setCode] = useState('')
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const session = useRef<SyncSession | null>(null)
  const attempt = useRef(0)

  const stop = () => { attempt.current++; session.current?.close(); session.current = null }
  useEffect(() => stop, [])

  const reset = () => { stop(); setRole(null); setPhase(null); setCode(''); setScanning(false); setError('') }

  const start = async (offer?: string) => {
    stop()
    const mine = attempt.current
    const isCurrent = () => mine === attempt.current
    if (offer === undefined) setPhase('generating')
    const s = await startSync({
      onPhase: (p) => { if (isCurrent()) setPhase(p) },
      onError: (message) => { if (isCurrent()) setError(message) },
      getTrip, receive,
    }, offer)
    if (!isCurrent()) return s.close()
    session.current = s
    setCode(s.code)
    setPhase('awaiting')
  }

  if (!role) return (
    <div className="space-y-3">
      <p className="max-w-prose">Both tablets must be on the same Wi-Fi or phone hotspot. Internet is not needed. Edits from both tablets are combined, and the newest change wins.</p>
      <Choice icon={<QrCode aria-hidden size={36} />} title="Start from this tablet" text={`Share “${trip.details.vessel.name || 'Unnamed boat'}”, ${trip.divers.length} passengers.`}
        onClick={() => { setRole('host'); start().catch(() => setError('This browser could not start a connection. Use a current version of Chrome, Edge or Safari.')) }} />
      <Choice icon={<ScanLine aria-hidden size={36} />} title="Join the other tablet" text="Scan its Offer QR. If it has a different trip, yours stays in Saved trips." onClick={() => setRole('guest')} />
    </div>
  )

  const step = PHASES.findIndex(([p]) => p === phase)
  const heading = (text: string) => <p role="status" className="py-8 text-center text-xl font-bold">{text}</p>
  return (
    <div className="space-y-5">
      <ol className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {PHASES.map(([id, label], i) => {
          const complete = i < step || phase === 'synced'
          return (
            <li key={id} aria-current={i === step ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-control border-2 p-2 font-bold leading-tight ${complete ? 'border-returned bg-returned-tint text-returned' : i === step && !error ? 'border-sea bg-sea text-white' : 'border-line text-ink-soft'}`}>
              {complete && <Check aria-label="Done:" size={20} className="shrink-0" />}{label}
            </li>
          )
        })}
      </ol>

      {error ? <Alert>{error}</Alert>
        : phase === 'synced' ? <Alert tone="ok">Manifest synced. Both tablets now have {trip.divers.length} passengers for {trip.details.vessel.name || 'this boat'}.</Alert>
        : phase === 'connected' ? heading('Connected. Copying the manifest…')
        : phase === 'generating' ? heading('Preparing the Offer QR…')
        : role === 'guest' && !code ? <QrScanner target="the Offer QR on the other tablet" onText={(text) => start(text).catch((e) => { throw friendly(e) })} />
        : scanning ? <>
            <QrScanner target="the Answer QR on the other tablet" onText={(text) => session.current!.acceptAnswer(text).catch((e) => { throw friendly(e) })} />
            <button type="button" className="btn-plain" onClick={() => setScanning(false)}>Show the Offer QR again</button>
          </>
        : <>
            <p className="text-center text-lg font-bold">
              {role === 'host' ? 'On the other tablet, choose “Join the other tablet” and scan this Offer QR.' : 'On the first tablet, press “Scan Answer QR” and scan this code.'}
            </p>
            {role === 'host' && <button type="button" className="btn-primary w-full" onClick={() => setScanning(true)}><ScanLine aria-hidden size={22} />Scan Answer QR</button>}
            <CodeView text={code} label={role === 'host' ? 'Offer QR' : 'Answer QR'} />
          </>}
      <button type="button" className="btn-plain" onClick={reset}><RotateCcw aria-hidden size={20} />{phase === 'synced' ? 'Sync again' : 'Start over'}</button>
    </div>
  )
}
