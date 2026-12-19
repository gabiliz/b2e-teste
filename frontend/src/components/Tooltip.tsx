import {
  cloneElement,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

type TriggerProps = {
  ref?: Ref<HTMLElement>
  onPointerEnter?: (e: PointerEvent<HTMLElement>) => void
  onPointerLeave?: (e: PointerEvent<HTMLElement>) => void
  onFocus?: (e: FocusEvent<HTMLElement>) => void
  onBlur?: (e: FocusEvent<HTMLElement>) => void
  'aria-describedby'?: string
}

interface TooltipProps {
  /** On an icon-only button, use the same text as its aria-label. */
  text: string
  children: ReactElement<TriggerProps>
  /**
   * "label" (default): the text repeats the button's aria-label, so it is hidden from screen readers.
   * "description": extra information, linked to the button through aria-describedby.
   */
  kind?: 'label' | 'description'
}

const OPEN_DELAY_MS = 400
const CLOSE_GRACE_MS = 100
const GAP = 8

/**
 * Accessible tooltip (WCAG 1.4.13): opens on mouse hover (after a short delay) and on keyboard
 * focus, closes on Esc without moving focus, stays open while hovered and never opens on touch.
 * Rendered with the Popover API, so it lives in the browser's top layer: above modals and never
 * clipped by overflow containers.
 */
export function Tooltip({ text, children, kind = 'label' }: TooltipProps) {
  const id = useId()
  const [trigger, setTrigger] = useState<HTMLElement | null>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    setOpen(false)
    setPosition(null)
  }, [])
  const show = (immediately: boolean) => {
    clearTimeout(timer.current)
    if (immediately) setOpen(true)
    else timer.current = setTimeout(() => setOpen(true), OPEN_DELAY_MS)
  }
  const hideSoon = () => {
    clearTimeout(timer.current)
    // Lets the pointer travel from the button to the tooltip without closing it.
    timer.current = setTimeout(hide, CLOSE_GRACE_MS)
  }

  // Above the trigger, or below when there is no room; always inside the viewport.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new text changes the bubble's size, so it must be measured again
  useLayoutEffect(() => {
    if (!open || !trigger || !bubble.current) return
    if (!bubble.current.matches(':popover-open')) bubble.current.showPopover?.() // jsdom has no Popover API
    const target = trigger.getBoundingClientRect()
    const box = bubble.current.getBoundingClientRect()
    const fitsAbove = target.top - box.height - GAP >= 0
    const top = fitsAbove ? target.top - box.height - GAP : target.bottom + GAP
    const centered = target.left + target.width / 2 - box.width / 2
    const left = Math.min(Math.max(GAP, centered), window.innerWidth - box.width - GAP)
    setPosition({ top, left })
  }, [open, text, trigger])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Capture phase: the first Esc closes only the tooltip, not the modal around it.
      e.preventDefault()
      e.stopPropagation()
      hide()
    }
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [open, hide])

  useEffect(() => () => clearTimeout(timer.current), [])

  const props = children.props
  // The handlers only touch refs when events fire, not during render; the rule cannot see that through cloneElement.
  const triggerWithHandlers = cloneElement(children, {
    ref: setTrigger,
    onPointerEnter: (e) => {
      props.onPointerEnter?.(e)
      if (e.pointerType === 'mouse') show(false)
    },
    onPointerLeave: (e) => {
      props.onPointerLeave?.(e)
      hideSoon()
    },
    onFocus: (e) => {
      props.onFocus?.(e)
      if (e.currentTarget.matches(':focus-visible')) show(true) // keyboard focus only
    },
    onBlur: (e) => {
      props.onBlur?.(e)
      hide()
    },
    ...(kind === 'description' ? { 'aria-describedby': id } : {}),
  })

  return (
    <>
      {triggerWithHandlers}
      {kind === 'description' && (
        <span id={id} hidden>
          {text}
        </span>
      )}
      {open &&
        createPortal(
          <div
            ref={bubble}
            popover="manual"
            aria-hidden // screen readers get the text from aria-label or aria-describedby
            onPointerEnter={() => clearTimeout(timer.current)}
            onPointerLeave={hideSoon}
            style={{
              position: 'fixed',
              inset: 'auto', // resets the popover's default "inset: 0; margin: auto"
              margin: 0,
              top: position?.top ?? 0,
              left: position?.left ?? 0,
              visibility: position ? 'visible' : 'hidden', // measured first, then shown in place
            }}
            className="tooltip max-w-xs overflow-visible rounded-md border-0 bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg"
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  )
}
