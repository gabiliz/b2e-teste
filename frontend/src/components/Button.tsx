import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'md' | 'sm' | 'icon'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white shadow-xs enabled:hover:bg-brand-dark',
  secondary: 'border border-zinc-300 bg-white text-zinc-800 shadow-xs enabled:hover:bg-zinc-50',
  danger: 'bg-red-600 text-white shadow-xs enabled:hover:bg-red-700',
  ghost: 'text-zinc-600 enabled:hover:bg-zinc-100 enabled:hover:text-zinc-900',
}

const sizes: Record<Size, string> = {
  md: 'h-9 px-3.5 gap-2',
  sm: 'h-8 px-2.5 gap-1.5',
  icon: 'size-8',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
