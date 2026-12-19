export function Brand({ showName = true }: { showName?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-7 items-center justify-center rounded-md bg-brand text-sm font-bold text-white" aria-hidden>
        B
      </span>
      {showName && (
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-zinc-950">B2E Produtos</span>
          <span className="block text-xs text-zinc-500">Gestão de catálogo</span>
        </span>
      )}
    </span>
  )
}
