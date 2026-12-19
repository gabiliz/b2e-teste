import { useIsMutating } from '@tanstack/react-query'
import { Button } from '@/components/Button'
import { Modal } from '@/components/Modal'
import { DiscardChangesPrompt } from './DiscardChangesPrompt'
import { saveProductKey } from './hooks'
import { ProductForm } from './ProductForm'
import type { Product } from './types'
import { useDiscardGuard } from './use-discard-guard'

interface ProductEditModalProps {
  /** The product clicked in the list; null keeps the modal closed. */
  product: Product | null
  onClose: () => void
  /** After a 409, receives the current version of the product from the API. */
  onReload: (product: Product) => void
}

const FORM_ID = 'product-edit-form'

export function ProductEditModal({ product, onClose, onReload }: ProductEditModalProps) {
  // While saving, Esc and backdrop clicks do nothing: closing would not cancel the request.
  const saving = useIsMutating({ mutationKey: saveProductKey }) > 0
  // A new form is mounted for each product and version (after "Carregar versão atual" too).
  const formKey = product ? `${product.id}-${product.version}` : 'none'
  const guard = useDiscardGuard(formKey)

  function close() {
    guard.reset()
    onClose()
  }

  // Esc, backdrop click, X and "Fechar" all land here: unsaved changes are never lost silently.
  const requestClose = () => guard.requestLeave(close)

  return (
    <Modal
      open={product !== null}
      onClose={requestClose}
      locked={saving}
      title="Editar produto"
      description="Altere o nome ou o valor e salve."
      footer={
        guard.confirming ? (
          <DiscardChangesPrompt onKeepEditing={guard.keepEditing} onDiscard={close} />
        ) : (
          <>
            <Button variant="secondary" onClick={requestClose} disabled={saving}>
              Fechar
            </Button>
            <Button type="submit" form={FORM_ID} loading={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        )
      }
    >
      {product && (
        <ProductForm
          key={formKey}
          id={FORM_ID}
          product={product}
          onSaved={close}
          onMissing={close}
          onReload={onReload}
          onDirtyChange={guard.setDirty}
        />
      )}
    </Modal>
  )
}
