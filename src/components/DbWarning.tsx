import { WarningOctagon } from '@phosphor-icons/react'

export function DbWarning({ message }: { message: string }) {
  return (
    <div className="border-b border-danger/30 bg-danger/[0.07]">
      <div className="mx-auto flex max-w-2xl items-start gap-2.5 px-5 py-2.5 text-[12px] leading-relaxed text-ink">
        <WarningOctagon size={16} className="mt-0.5 shrink-0 text-danger" weight="fill" />
        <p>{message}</p>
      </div>
    </div>
  )
}
