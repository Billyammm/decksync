import { Eraser } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'

interface Props {
  /** Called after each stroke with a PNG data URL, or null when cleared. */
  onChange(image: string | null): void
}

const W = 1200
const H = 400

export function SignaturePad({ onChange }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(true)

  const point = (e: { clientX: number; clientY: number }) => {
    const box = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * W, y: ((e.clientY - box.top) / box.height) * H }
  }

  const lineTo = (to: { x: number; y: number }) => {
    const ctx = canvas.current!.getContext('2d')!
    ctx.strokeStyle = '#0b1b26'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(last.current!.x, last.current!.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
    last.current = to
  }

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    // One pointer at a time, so a resting palm cannot draw across the signature.
    if (last.current || !e.isPrimary) return
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = point(e)
    lineTo(last.current)
    setEmpty(false)
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!last.current || !e.isPrimary) return
    const steps = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const step of steps.length ? steps : [e.nativeEvent]) lineTo(point(step))
  }
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!last.current || !e.isPrimary) return
    last.current = null
    onChange(canvas.current!.toDataURL('image/png'))
  }
  const clear = () => {
    canvas.current!.getContext('2d')!.clearRect(0, 0, W, H)
    setEmpty(true)
    onChange(null)
  }

  return (
    <div>
      <div className="relative">
        <canvas
          ref={canvas} width={W} height={H} aria-label="Signature area. Sign with a finger or stylus."
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="block aspect-[3/1] w-full touch-none rounded-control border-2 border-ink bg-white"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-[22%] border-b-2 border-line-strong" />
        {empty && <p aria-hidden className="pointer-events-none absolute inset-x-0 top-[30%] text-center text-lg text-ink-soft">Sign here</p>}
      </div>
      <button type="button" className="btn-plain mt-3" onClick={clear} disabled={empty}><Eraser aria-hidden size={20} />Clear signature</button>
    </div>
  )
}
