import QRCode from 'qrcode'
import { useMemo } from 'react'

interface Props {
  text: string
  label: string
  className?: string
  /** White margin in squares. 4 is the QR standard's minimum. */
  quiet?: number
}

/** Drawn as one SVG path in the same render, so it is always ready when printing starts. */
export function QrImage({ text, label, className = '', quiet = 4 }: Props) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: text.length > 600 ? 'L' : 'M' })
    let d = ''
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) {
        if (!modules.get(y, x)) continue
        const start = x
        while (x + 1 < modules.size && modules.get(y, x + 1)) x++
        d += `M${start} ${y}h${x - start + 1}v1H${start}z`
      }
    return { size: modules.size, path: d }
  }, [text])
  return (
    <svg role="img" aria-label={label} viewBox={`${-quiet} ${-quiet} ${size + 2 * quiet} ${size + 2 * quiet}`} shapeRendering="crispEdges" className={className}>
      <rect x={-quiet} y={-quiet} width={size + 2 * quiet} height={size + 2 * quiet} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
