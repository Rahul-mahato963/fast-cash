'use client'

import type { DefaultCellComponentProps } from 'payload'

import { calculateRepaymentPenalty } from '@/lib/repaymentPenalty'

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    currency: 'INR',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(amount)

export function RepaymentAmountDueCell({ cellData, rowData }: DefaultCellComponentProps) {
  const amountDue = typeof cellData === 'number' ? cellData : 0
  const dueDate = typeof rowData.dueDate === 'string' ? rowData.dueDate : null
  const status = typeof rowData.status === 'string' ? rowData.status : null
  const penaltyAmount = calculateRepaymentPenalty(dueDate, status)

  return (
    <div>
      <span>{formatCurrency(amountDue + penaltyAmount)}</span>
    
    </div>
  )
}
