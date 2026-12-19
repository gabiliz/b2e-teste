import { useEffect, useState } from 'react'

/**
 * Becomes true only if `active` stays true for longer than `ms`, so loading
 * indicators do not flash on fast responses.
 */
export function useDelayedFlag(active: boolean, ms = 300) {
  const [elapsed, setElapsed] = useState(false)

  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setElapsed(true), ms)
    return () => {
      clearTimeout(timer)
      setElapsed(false)
    }
  }, [active, ms])

  return active && elapsed
}
