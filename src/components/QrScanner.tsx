import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { Alert } from './fields.tsx'

interface Props {
  /** What to point the camera at, e.g. "the diver's QR card". */
  target: string
  /** Throw an Error to show its message and keep scanning. */
  onText(text: string): void | Promise<void>
}

const CAMERA_ERRORS: Record<string, string> = {
  NotAllowedError: 'Camera access is blocked. Allow it in the browser’s site settings, or paste the code below.',
  NotFoundError: 'No camera found on this device. Paste the code below instead.',
}

export function QrScanner({ target, onText }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [cameraError, setCameraError] = useState('')
  const [error, setError] = useState('')
  const [pasted, setPasted] = useState('')
  const handler = useRef(onText)
  useEffect(() => { handler.current = onText })

  const submit = async (text: string) => {
    setError('')
    try { await handler.current(text) } catch (e) { setError((e as Error).message) }
  }

  useEffect(() => {
    let live = true
    let timer = 0
    let stream: MediaStream | undefined
    let lastText = ''
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!

    const look = () => {
      const v = video.current
      if (!live || !v) return
      if (v.videoWidth) {
        canvas.width = v.videoWidth
        canvas.height = v.videoHeight
        ctx.drawImage(v, 0, 0)
        const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const text = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data
        // Report each code once, so a rejected code held in view does not flash errors.
        if (text && text !== lastText) { lastText = text; void submit(text) }
      }
      timer = window.setTimeout(look, 150)
    }

    const startCamera = async () => {
      if (!navigator.mediaDevices)
        return setCameraError('The camera only works when DeckSync is opened from an https address. Paste the code below instead.')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        if (!live) return stream.getTracks().forEach((t) => t.stop())
        video.current!.srcObject = stream
        await video.current!.play()
        look()
      } catch (e) {
        if (live) setCameraError(CAMERA_ERRORS[(e as Error).name] ?? 'The camera could not start. Close other apps using it, or paste the code below.')
      }
    }
    void startCamera()
    return () => { live = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])

  return (
    <div className="space-y-4">
      {cameraError
        ? <Alert tone="info">{cameraError}</Alert>
        : <>
            <p className="text-lg font-bold">Point the camera at {target}.</p>
            <video ref={video} muted playsInline aria-label="Camera view" className="mx-auto aspect-[4/3] max-h-[50dvh] w-full max-w-xl rounded-control bg-ink object-contain" />
          </>}
      {error && <Alert>{error}</Alert>}
      <form onSubmit={(e) => { e.preventDefault(); void submit(pasted) }}>
        <label className="block">
          <span className="label">Or paste the code text</span>
          <textarea className="field h-24 break-all" value={pasted} onChange={(e) => setPasted(e.target.value)} spellCheck={false} autoComplete="off" />
        </label>
        <button className="btn-plain mt-2" disabled={!pasted.trim()}>Use pasted code</button>
      </form>
    </div>
  )
}
