import type { ReactNode } from 'react'

type PageTitleProps = {
  actions?: ReactNode
  eyebrow: string
  subtitle: string
  title: string
}

export function PageTitle({ actions, eyebrow, subtitle, title }: PageTitleProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="kicker mb-2">{eyebrow}</p>
        <h1 className="mb-2 text-3xl font-black tracking-tight text-green-800 md:text-4xl">{title}</h1>
        <p className="max-w-2xl text-[#66746f]">{subtitle}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}
