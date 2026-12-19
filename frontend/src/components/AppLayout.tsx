import { LogOut, Package } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { useAuth } from '@/features/auth/auth-context'
import { Brand } from './Brand'
import { Tooltip } from './Tooltip'

/** Signed-in shell: sidebar (top bar on small screens) and the content area. */
export function AppLayout({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth()
  const initial = session?.username.charAt(0).toUpperCase() ?? '?'

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:border-r lg:border-b-0 lg:px-3 lg:py-4">
        <div className="lg:px-2 lg:pb-6">
          <Brand />
        </div>

        <nav aria-label="Principal" className="hidden flex-1 lg:block">
          <p className="px-2 pb-1.5 text-xs font-medium text-zinc-500">Catálogo</p>
          <NavLink
            to="/produtos"
            className={({ isActive }) =>
              `flex h-8 items-center gap-2 rounded-md px-2 font-medium ${isActive ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-600 hover:bg-zinc-50'}`
            }
          >
            <Package className="size-4 text-zinc-500" aria-hidden />
            Produtos
          </NavLink>
        </nav>

        <div className="flex items-center gap-2 lg:border-t lg:border-zinc-200 lg:px-1 lg:pt-3">
          <span
            className="flex size-7 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700"
            aria-hidden
          >
            {initial}
          </span>
          <span className="hidden min-w-0 flex-1 truncate font-medium text-zinc-800 sm:block">{session?.username}</span>
          <Tooltip text="Sair">
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sair"
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </Tooltip>
        </div>
      </aside>

      <main className="min-w-0">{children}</main>
    </div>
  )
}
