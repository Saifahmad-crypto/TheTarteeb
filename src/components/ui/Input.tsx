import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export function inputClass(className?: string): string {
  return cn(
    'h-11 w-full rounded-xs border border-field-line bg-field px-3 text-base text-ink placeholder:text-placeholder focus-ring sm:text-[0.9375rem]',
    className
  )
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputClass(className)} {...props} />
}
