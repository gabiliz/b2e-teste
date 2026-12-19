import { X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { Tooltip } from './Tooltip'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md'
  /** While true (e.g. saving), Esc, backdrop click and the X button do not close it. */
  locked?: boolean
}

/**
 * Native <dialog>: the browser traps focus, closes on Esc and sets role="dialog"/aria-modal.
 * Mark the element that should receive focus on open with data-autofocus.
 */
export function Modal({ open, onClose, title, description, children, footer, width = 'md', locked = false }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: onClick only handles a backdrop click; keyboard users have Esc (onCancel)
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault() // React decides when to close
        if (!locked) onClose()
      }}
      // Click on the backdrop. The keyboard equivalent is Esc, handled by onCancel above.
      onClick={(e) => {
        if (e.target === ref.current && !locked) onClose()
      }}
      aria-labelledby="modal-title"
      className={`m-auto w-[calc(100%-2rem)] rounded-xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-zinc-950/10 ${width === 'sm' ? 'max-w-sm' : 'max-w-md'}`}
    >
      {open && (
        <>
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <div>
              <h2 id="modal-title" className="text-base font-semibold text-zinc-950">
                {title}
              </h2>
              {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
            </div>
            <Tooltip text="Fechar">
              <button
                type="button"
                onClick={onClose}
                disabled={locked}
                aria-label="Fechar"
                className="-mt-1 -mr-2 rounded-md p-1.5 text-zinc-500 enabled:hover:bg-zinc-100 enabled:hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40"
              >
                <X className="size-4" aria-hidden />
              </button>
            </Tooltip>
          </div>
          <div className="px-5 pt-4 pb-5">{children}</div>
          {footer && <div className="flex justify-end gap-2 rounded-b-xl border-t border-zinc-200 bg-zinc-50 px-5 py-3">{footer}</div>}
        </>
      )}
    </dialog>
  )
}
