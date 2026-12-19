import { useState } from 'react'

/**
 * Keeps unsaved changes from being lost silently. `formKey` names the form instance: when it changes
 * (another product, or a reloaded version) the new form starts clean, with nothing to reset.
 */
export function useDiscardGuard(formKey: string) {
  const [dirtyForm, setDirtyForm] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const dirty = dirtyForm === formKey

  return {
    confirming,
    setDirty: (isDirty: boolean) => setDirtyForm(isDirty ? formKey : null),
    /** Leaves right away when nothing changed; otherwise asks. Asking again goes back to editing (Esc). */
    requestLeave(leave: () => void) {
      if (confirming) setConfirming(false)
      else if (dirty) setConfirming(true)
      else leave()
    },
    keepEditing: () => setConfirming(false),
    reset() {
      setConfirming(false)
      setDirtyForm(null)
    },
  }
}
