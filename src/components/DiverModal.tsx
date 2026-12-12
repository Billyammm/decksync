import { PenLine, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { WAIVER_TEXT } from '../data/waiver.ts'
import type { Diver, Trip } from '../types/manifest.ts'
import { dateTime, nextStamp, stillOutOn } from '../utils/manifest.ts'
import { DiverFields } from './DiverFields.tsx'
import { Alert, Text } from './fields.tsx'
import { Modal } from './Modal.tsx'
import { SignaturePad } from './SignaturePad.tsx'

interface Props {
  trip: Trip
  diver: Diver
  onSave(diver: Diver): void
  onRemove(id: string): void
  onClose(): void
}

export function DiverModal({ trip, diver, onSave, onRemove, onClose }: Props) {
  const [draft, setDraft] = useState(diver)
  const [error, setError] = useState('')
  const [signing, setSigning] = useState(!diver.waiver.signature)
  const saved = trip.divers.find((d) => d.id === diver.id)
  const minor = draft.age !== null && draft.age < 18
  const newlySigned = draft.waiver.updatedAt !== diver.waiver.updatedAt
  const set = (patch: Partial<Diver>) => setDraft((d) => ({ ...d, ...patch }))

  const sign = (image: string | null) => setDraft((d) => {
    const { signedBy } = d.waiver
    if (!image) return { ...d, waiver: { ...diver.waiver, signedBy } }
    const at = nextStamp(diver.waiver.updatedAt)
    return { ...d, waiver: { signature: image, signedBy, signedAt: at, updatedAt: at } }
  })

  const save = () => {
    const name = draft.name.trim()
    if (!name) return setError('Enter the passenger’s full name.')
    let waiver = diver.waiver
    if (newlySigned) {
      const signedBy = draft.waiver.signedBy.trim() || (minor ? '' : name)
      if (!signedBy) return setError(`${name} is under 18. Enter the name of the parent or guardian who signed.`)
      waiver = { ...draft.waiver, signedBy }
    }
    onSave({ ...draft, name, waiver })
  }

  const close = () => {
    const scannedIn = !saved && diver.name !== ''
    const changed = scannedIn || JSON.stringify(draft) !== JSON.stringify(diver)
    if (!changed || confirm('Close without saving this check-in?')) onClose()
  }

  const remove = () => {
    const out = stillOutOn(saved!, trip.details.diveSites)[0]
    if (out) return setError(`${diver.name} is marked Out on ${out.name || 'a dive'}. Confirm they returned before removing them.`)
    if (confirm(`Remove ${diver.name} from this trip? Their details and signature will be deleted.`)) onRemove(diver.id)
  }

  return (
    <Modal
      title={saved ? saved.name : 'Check in a passenger'}
      onClose={close}
      footer={<>
        {error && <div className="w-full"><Alert>{error}</Alert></div>}
        {saved && <button type="button" className="btn-danger mr-auto" onClick={remove}><Trash2 aria-hidden size={20} />Remove</button>}
        <button type="button" className="btn-primary min-w-40" onClick={save}>{saved ? 'Save changes' : 'Check in'}</button>
      </>}
    >
      <DiverFields diver={draft} set={set} passFee={trip.details.passFee} crew={trip.details.crew} />

      <h3 className="section-title">Waiver</h3>
      <div className="mb-4 max-w-prose space-y-3">{WAIVER_TEXT.map((p) => <p key={p}>{p}</p>)}</div>
      {signing ? (
        <>
          <Text
            label={minor ? 'Name of parent or guardian signing (required)' : 'Name of person signing'} placeholder={minor ? '' : draft.name}
            value={draft.waiver.signedBy} maxLength={120} className="mb-4"
            onChange={(signedBy) => setDraft((d) => ({ ...d, waiver: { ...d.waiver, signedBy } }))}
          />
          <SignaturePad onChange={sign} />
          <p className="mt-3 font-bold" role="status">
            {newlySigned ? `Signed ${dateTime(draft.waiver.signedAt)}`
              : diver.waiver.signature ? 'The earlier signature is kept until you sign again.'
              : 'Not signed yet. They can be checked in now, but cannot be marked Out until they sign.'}
          </p>
        </>
      ) : (
        <div className="flex flex-wrap items-end gap-4">
          <img src={diver.waiver.signature!} alt={`Signature of ${diver.waiver.signedBy}`} className="h-28 max-w-full rounded-control border-2 border-line bg-white object-contain p-2" />
          <div>
            <p className="mb-3">Signed by <b>{diver.waiver.signedBy}</b><br />{dateTime(diver.waiver.signedAt)}</p>
            <button type="button" className="btn-plain" onClick={() => setSigning(true)}><PenLine aria-hidden size={20} />Sign again</button>
          </div>
        </div>
      )}
    </Modal>
  )
}
