import type { ReactNode } from 'react'

export function RequiredLabel({ children }: { children: ReactNode }) {
  return (
    <span>
      {children} <span className="required-marker" aria-hidden="true">*</span>
    </span>
  )
}
