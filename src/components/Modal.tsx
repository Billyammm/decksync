import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  onClose(): void
  children: ReactNode
  /** Buttons pinned to the bottom edge. */
  footer?: ReactNode
  wide?: boolean
}

export function Modal({ title, onClose, children, footer, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose() } }}
      className={`m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink sm:m-auto sm:h-auto sm:max-h-[94dvh] sm:rounded-xl ${wide ? 'sm:max-w-6xl' : 'sm:max-w-3xl'} sm:w-[calc(100%-2rem)] open:flex open:flex-col`}
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-2 sm:px-6">
        <h2 id={titleId} className="text-2xl font-bold leading-tight">{title}</h2>
        <button type="button" className="btn-plain shrink-0" onClick={onClose}><X aria-hidden size={22} />Close</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
      {footer && <footer className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-line px-4 py-3 sm:px-6">{footer}</footer>}
    </dialog>
  )
}
