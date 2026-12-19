import { toast } from 'sonner'
import { Button } from '@/components/Button'
import { Modal } from '@/components/Modal'
import { ApiError } from '@/lib/api-client'
import { formatCurrency } from '@/lib/format'
import { useDeleteProduct } from './hooks'
import type { Product } from './types'

interface DeleteProductModalProps {
  product: Product | null
  onClose: () => void
}

export function DeleteProductModal({ product, onClose }: DeleteProductModalProps) {
  const deleteProduct = useDeleteProduct()

  async function confirm() {
    if (!product) return
    try {
      await deleteProduct.mutateAsync(product.id)
      toast.success('Produto excluído')
      onClose()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Não foi possível excluir o produto.')
      if (err instanceof ApiError && err.status === 404) onClose() // already gone
    }
  }

  return (
    <Modal
      open={product !== null}
      onClose={onClose}
      title="Excluir produto"
      width="sm"
      locked={deleteProduct.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleteProduct.isPending} data-autofocus>
            Não
          </Button>
          <Button variant="danger" onClick={confirm} loading={deleteProduct.isPending}>
            {deleteProduct.isPending ? 'Excluindo…' : 'Sim'}
          </Button>
        </>
      }
    >
      <p className="text-zinc-700">Realmente deseja excluir este produto?</p>
      {product && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5">
          <p className="truncate font-medium text-zinc-900">{product.name}</p>
          <p className="shrink-0 text-zinc-500 tabular-nums">{formatCurrency(product.price)}</p>
        </div>
      )}
      <p className="mt-3 text-[13px] text-zinc-500">Essa ação não pode ser desfeita.</p>
    </Modal>
  )
}
