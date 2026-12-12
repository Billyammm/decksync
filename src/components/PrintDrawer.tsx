import { Printer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Trip } from '../types/manifest.ts'
import { diveLabel } from '../utils/manifest.ts'
import { CoastGuardManifest } from './CoastGuardManifest.tsx'
import { Select } from './fields.tsx'
import { Modal } from './Modal.tsx'
import { ThermalStrip } from './ThermalStrip.tsx'

type Output = 'a4' | '80' | '58'

const A4_PX = 794 // 210 mm at 96 dpi

export function PrintDrawer({ trip, diveId, onClose }: { trip: Trip; diveId: string; onClose(): void }) {
  const [output, setOutput] = useState<Output>('a4')
  const [dive, setDive] = useState(diveId)
  const [stripMm, setStripMm] = useState(0)
  const [scale, setScale] = useState(1)
  const frame = useRef<HTMLDivElement>(null)
  const { diveSites } = trip.details
  const thermal = output !== 'a4'
  const mode = thermal ? 'print-mode-thermal' : 'print-mode-a4'

  useEffect(() => {
    document.body.classList.add(mode)
    return () => document.body.classList.remove(mode)
  }, [mode])

  useEffect(() => {
    const box = frame.current!
    const strip = box.querySelector('.pos-strip')
    const measure = () => {
      setScale(Math.min(1, box.clientWidth / A4_PX))
      if (strip) setStripMm(Math.ceil((strip.getBoundingClientRect().height * 25.4) / 96) + 2)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    if (strip) watch.observe(strip)
    return () => watch.disconnect()
  }, [output])

  const doc = thermal
    ? <ThermalStrip trip={trip} width={output === '58' ? 58 : 80} dive={diveSites.find((s) => s.id === dive) ?? diveSites[0]} />
    : <CoastGuardManifest trip={trip} />

  return (
    <>
      <Modal wide title="Print" onClose={onClose} footer={
        <button type="button" className="btn-primary min-w-48" onClick={() => window.print()}><Printer aria-hidden size={22} />Print or save as PDF</button>
      }>
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <Select<Output> label="Document" value={output} onChange={setOutput}
            options={[['a4', 'Coast Guard and tourism manifest (A4)'], ['80', 'Deck checklist and tags (80 mm)'], ['58', 'Deck checklist and tags (58 mm)']]} />
          {thermal && <Select label="Checklist for" value={dive} onChange={setDive} options={diveSites.map((s, i): [string, string] => [s.id, `Dive ${i + 1}${s.name && `: ${diveLabel(s, i)}`}`])} />}
        </div>
        <p className="mb-4">{thermal ? 'In the print dialog, choose the thermal printer, set margins to None and scale to 100%.' : 'In the print dialog, choose A4 paper, or choose “Save as PDF” to keep or send a copy.'}</p>
        <div ref={frame} aria-label="Print preview" role="region" className="overflow-x-auto rounded-control border-2 border-line bg-deck">
          <div className={`mx-auto w-fit bg-white ${thermal ? 'my-4 shadow-md' : 'a4-sheet'}`} style={{ zoom: thermal ? 1 : scale }}>{doc}</div>
        </div>
      </Modal>
      {createPortal(
        <div id="print-root">
          {/* CSS has no "80mm auto" page size, so the strip's measured length is set here. */}
          {thermal && stripMm > 0 && <style>{`@page { size: ${output}mm ${stripMm}mm; margin: 0; @bottom-right { content: none } }`}</style>}
          {doc}
        </div>, document.body)}
    </>
  )
}
