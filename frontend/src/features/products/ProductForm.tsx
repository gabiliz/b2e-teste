import { AlertTriangle } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/Button'
import { TextField } from '@/components/TextField'
import { ApiError } from '@/lib/api-client'
import { productsApi } from './api'
import { CurrencyField } from './CurrencyField'
import { useCreateProduct, useUpdateProduct } from './hooks'
import type { Product } from './types'

const NAME_MAX_LENGTH = 150

interface FieldErrors {
  name?: string
  price?: string
}

interface ProductFormProps {
  /** Lets the Salvar button live outside the form (modal or page footer) with `form={id}`. */
  id: string
  /** Without a product the form creates one; with a product it edits it. */
  product?: Product
  /** Focuses the name field on mount (on the page; the modal focuses it itself). */
  autoFocus?: boolean
  onSaved: () => void
  /** The product was deleted by someone else while being edited. */
  onMissing?: () => void
  /** After a 409, receives the current version of the product from the API. */
  onReload?: (product: Product) => void
  onDirtyChange: (dirty: boolean) => void
}

/** Name and price with the same validation as the API, used by the create page and the edit modal. */
export function ProductForm({ id, product, autoFocus, onSaved, onMissing, onReload, onDirtyChange }: ProductFormProps) {
  const [name, setName] = useState(product?.name ?? '')
  const [price, setPrice] = useState<number | null>(product?.price ?? null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const [reloading, setReloading] = useState(false)

  // Reported from the change handlers, not from an effect: the parent learns about it in the same event.
  const isDirty = (nextName: string, nextPrice: number | null) =>
    nextName !== (product?.name ?? '') || nextPrice !== (product?.price ?? null)
  function changeName(value: string) {
    setName(value)
    onDirtyChange(isDirty(value, price))
  }
  function changePrice(value: number | null) {
    setPrice(value)
    onDirtyChange(isDirty(name, value))
  }

  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()

  // Same rules as the API, which validates again.
  function validate(): FieldErrors {
    const found: FieldErrors = {}
    if (!name.trim()) found.name = 'Informe o nome do produto.'
    else if (name.trim().length > NAME_MAX_LENGTH) found.name = `O nome pode ter no máximo ${NAME_MAX_LENGTH} caracteres.`
    if (price === null) found.price = 'Informe o valor.'
    else if (price <= 0) found.price = 'O valor deve ser maior que zero.'
    return found
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0 || price === null) return

    const input = { name: name.trim(), price }
    setApiError(null)
    setConflict(false)
    try {
      if (product) {
        await updateProduct.mutateAsync({ id: product.id, input, version: product.version })
        toast.success('Produto atualizado')
      } else {
        await createProduct.mutateAsync(input)
        toast.success('Produto cadastrado')
      }
      onSaved()
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        toast.error(err.message)
        onMissing?.()
        return
      }
      if (err instanceof ApiError && err.status === 409) {
        setConflict(true)
        return
      }
      setApiError(err instanceof ApiError ? err.message : 'Não foi possível salvar o produto.')
    }
  }

  async function loadCurrentVersion() {
    if (!product || !onReload) return
    setReloading(true)
    try {
      onReload(await productsApi.get(product.id))
      toast.info('Dados atualizados com a versão mais recente.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível carregar o produto.')
      if (err instanceof ApiError && err.status === 404) onMissing?.()
    } finally {
      setReloading(false)
    }
  }

  return (
    <form id={id} onSubmit={handleSubmit} noValidate className="space-y-4">
      {conflict && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
          <div className="flex gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <div>
              <p className="font-medium">Este produto foi alterado por outra pessoa</p>
              <p className="mt-0.5 text-amber-800">Para não apagar a alteração dela, carregue a versão atual e refaça a sua edição.</p>
              <Button variant="secondary" size="sm" className="mt-2.5" onClick={loadCurrentVersion} loading={reloading}>
                Carregar versão atual
              </Button>
            </div>
          </div>
        </div>
      )}

      <TextField
        label="Nome"
        data-autofocus
        autoFocus={autoFocus}
        maxLength={NAME_MAX_LENGTH}
        placeholder="Ex.: Teclado mecânico"
        value={name}
        error={errors.name}
        onChange={(e) => {
          changeName(e.target.value)
          if (errors.name) setErrors((current) => ({ ...current, name: undefined }))
        }}
      />
      <CurrencyField
        label="Valor"
        value={price}
        error={errors.price}
        hint="Digite só os números: a vírgula se ajusta sozinha."
        onChange={(value) => {
          changePrice(value)
          if (errors.price) setErrors((current) => ({ ...current, price: undefined }))
        }}
      />

      {apiError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-red-700">
          {apiError}
        </p>
      )}
    </form>
  )
}
