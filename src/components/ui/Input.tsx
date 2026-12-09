import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export function inputClass(className?: string): string {
  return cn(
    'h-11 w-full rounded-[2px] border border-field-line bg-field px-3 text-[16px] text-cream placeholder:text-muted focus-lamp sm:text-[15px]',
    className
  )
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputClass(className)} {...props} />
}
