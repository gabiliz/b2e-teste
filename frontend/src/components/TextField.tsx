import { type InputHTMLAttributes, type ReactNode, useId } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  /** Helper text below the field, replaced by the error when there is one. */
  hint?: string
  /** Element on the left, inside the field (e.g. currency symbol). */
  leading?: ReactNode
  /** Element on the right, inside the field (e.g. show password button). */
  trailing?: ReactNode
}

export function TextField({ label, error, hint, leading, trailing, id, className = '', ...props }: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const descriptionId = `${inputId}-description`
  const description = error ?? hint

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <div
        className={`flex h-9 items-center rounded-md border bg-white shadow-xs transition-[border-color,box-shadow] focus-within:ring-3 ${
          error ? 'border-red-500 focus-within:ring-red-500/15' : 'border-zinc-300 focus-within:border-brand focus-within:ring-brand/15'
        }`}
      >
        {leading && <span className="pl-3 text-zinc-500">{leading}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={description ? descriptionId : undefined}
          className="h-full w-full min-w-0 rounded-md bg-transparent px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-500"
          {...props}
        />
        {trailing}
      </div>
      {description && (
        <p id={descriptionId} className={`mt-1.5 text-[13px] ${error ? 'text-red-600' : 'text-zinc-500'}`}>
          {description}
        </p>
      )}
    </div>
  )
}
