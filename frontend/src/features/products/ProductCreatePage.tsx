import { useIsMutating } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AppLayout } from '@/components/AppLayout'
import { Button } from '@/components/Button'
import { DiscardChangesPrompt } from './DiscardChangesPrompt'
import { saveProductKey } from './hooks'
import { ProductForm } from './ProductForm'
import { type CreatePageState, LIST_PATH } from './routes'
import { useDiscardGuard } from './use-discard-guard'

const FORM_ID = 'product-create-form'

/** "Página de cadastro de produto" from the specification: Nome, Valor, [Fechar] and [Salvar]. */
export function ProductCreatePage() {
  const navigate = useNavigate()
  const state = useLocation().state as CreatePageState | null
  const listUrl = { pathname: LIST_PATH, search: state?.listSearch ?? '' }

  const saving = useIsMutating({ mutationKey: saveProductKey }) > 0
  const guard = useDiscardGuard('new')

  // The list query was invalidated by the mutation, so it reloads by itself when shown again.
  const backToList = () => void navigate(listUrl)

  return (
    <AppLayout>
      <div className="mx-auto max-w-xl px-4 py-6 sm:px-8 sm:py-8">
        <nav aria-label="Navegação estrutural" className="mb-3">
          <ol className="flex items-center gap-1 text-zinc-500">
            <li>
              <Link to={listUrl} className="rounded hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand">
                Produtos
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="size-3.5" />
            </li>
            <li aria-current="page" className="text-zinc-900">
              Novo produto
            </li>
          </ol>
        </nav>

        <header className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950">Novo produto</h1>
          <p className="mt-1 text-zinc-500">Preencha os dados do produto.</p>
        </header>

        <section className="rounded-lg border border-zinc-200 bg-white shadow-xs">
          <div className="p-5 sm:p-6">
            <ProductForm id={FORM_ID} autoFocus onSaved={backToList} onDirtyChange={guard.setDirty} />
          </div>
          <div className="flex justify-end gap-2 rounded-b-lg border-t border-zinc-200 bg-zinc-50 px-5 py-3 sm:px-6">
            {guard.confirming ? (
              <DiscardChangesPrompt
                onKeepEditing={guard.keepEditing}
                onDiscard={() => {
                  guard.reset()
                  backToList()
                }}
              />
            ) : (
              <>
                <Button variant="secondary" onClick={() => guard.requestLeave(backToList)} disabled={saving}>
                  Fechar
                </Button>
                <Button type="submit" form={FORM_ID} loading={saving}>
                  {saving ? 'Salvando…' : 'Salvar'}
                </Button>
              </>
            )}
          </div>
        </section>
      </div>
    </AppLayout>
  )
}
