import { Button } from '@/components/Button'

interface DiscardChangesPromptProps {
  onKeepEditing: () => void
  onDiscard: () => void
}

/** Replaces the Fechar/Salvar buttons while asking, so the question appears where the user clicked. */
export function DiscardChangesPrompt({ onKeepEditing, onDiscard }: DiscardChangesPromptProps) {
  return (
    <div role="alert" className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="font-medium text-zinc-900">Descartar as alterações?</p>
      <div className="flex gap-2">
        {/* The button that was focused ("Fechar") just left the page: focus must move somewhere useful. */}
        <Button variant="secondary" onClick={onKeepEditing} autoFocus>
          Continuar editando
        </Button>
        <Button variant="danger" onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </div>
  )
}
