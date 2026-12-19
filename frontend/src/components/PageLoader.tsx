import { LoaderCircle } from 'lucide-react'

export function PageLoader() {
  return (
    // <output> would fit the role, but it is a form element; a div with role="status" reads the same.
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Carregando">
      <LoaderCircle className="size-5 animate-spin text-zinc-500" aria-hidden />
    </div>
  )
}
