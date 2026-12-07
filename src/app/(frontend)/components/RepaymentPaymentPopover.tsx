'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { formatCurrency } from '../lib/format'

type Props = {
  align?: 'end' | 'start'
  amountDue: number
  amountLabel?: string
  amountPaid?: number | null
  buttonLabel?: string
  installmentNumber: number
  maxUpiPaymentAmount: number
  paymentOptions: PaymentOption[]
  paymentTitle?: string
  upiPaymentUrl: string
}

type PaymentOption = {
  copyLabel: string
  label: string
  value: string
}

const copyText = async (value: string) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

export function RepaymentPaymentPopover({
  align = 'end',
  amountDue,
  amountLabel = 'Loan amount',
  amountPaid,
  buttonLabel = 'Pay Now',
  installmentNumber,
  maxUpiPaymentAmount,
  paymentOptions,
  paymentTitle,
  upiPaymentUrl,
}: Props) {
  const [copiedField, setCopiedField] = useState('')
  const [isMobile, setIsMobile] = useState(false)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 16, top: 16 })
  const popoverId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const outstandingAmount = Math.max(amountDue - (amountPaid || 0), 0)
  const payableAmount = Math.min(outstandingAmount, maxUpiPaymentAmount)
  const formattedPayableAmount = formatCurrency(payableAmount)
  const title = paymentTitle || `Installment #${installmentNumber}`

  useEffect(() => {
    const updateViewport = () => {
      setIsMobile(window.matchMedia('(max-width: 640px)').matches)
    }

    updateViewport()
    window.addEventListener('resize', updateViewport)

    return () => window.removeEventListener('resize', updateViewport)
  }, [])

  useEffect(() => {
    if (!open) return

    const setPopoverPosition = () => {
      if (isMobile) return

      const button = buttonRef.current
      if (!button) return

      const rect = button.getBoundingClientRect()
      const panelWidth = Math.min(320, window.innerWidth - 32)
      const estimatedPanelHeight = 460
      const left = Math.min(Math.max(16, rect.right - panelWidth), window.innerWidth - panelWidth - 16)
      const top =
        rect.bottom + estimatedPanelHeight + 10 > window.innerHeight
          ? Math.max(16, rect.top - estimatedPanelHeight - 10)
          : rect.bottom + 10

      setPosition({
        left,
        top,
      })
    }

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node

      if (!buttonRef.current?.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false)
      }
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    setPopoverPosition()
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    window.addEventListener('resize', setPopoverPosition)
    window.addEventListener('scroll', setPopoverPosition, true)

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('resize', setPopoverPosition)
      window.removeEventListener('scroll', setPopoverPosition, true)
    }
  }, [isMobile, open])

  useEffect(() => {
    if (!copiedField) return

    const timeout = window.setTimeout(() => {
      setCopiedField('')
    }, 1800)

    return () => window.clearTimeout(timeout)
  }, [copiedField])

  const copyPaymentValue = async (field: string, value: string) => {
    await copyText(value)
    setCopiedField(field)
  }

  const paymentPanel = (
    <>
      {isMobile ? (
        <button
          aria-label="Close payment details"
          className="fixed inset-0 z-40 bg-[#172033]/45"
          onClick={() => setOpen(false)}
          type="button"
        />
      ) : null}
      <div
        className={
          isMobile
            ? 'fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-lg border border-[#d9ded6] bg-[#fffdfa] p-5 text-left shadow-[0_-18px_42px_rgba(31,43,38,0.22)]'
            : 'fixed z-50 max-h-[calc(100vh-32px)] w-[min(320px,calc(100vw-32px))] overflow-y-auto rounded-lg border border-[#d9ded6] bg-[#fffdfa] p-4 text-left shadow-[0_18px_42px_rgba(31,43,38,0.18)]'
        }
        id={popoverId}
        ref={panelRef}
        role="dialog"
        style={isMobile ? undefined : { left: position.left, top: position.top }}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="kicker">Payment details</p>
            <h2 className="text-lg font-black text-[#172033] sm:text-base">
              {title}
            </h2>
          </div>
          <button
            aria-label="Close payment details"
            className="min-h-10 rounded-md border border-[#d9ded6] bg-white px-3 text-sm font-black text-[#4b5b55]"
            onClick={() => setOpen(false)}
            type="button"
          >
            Close
          </button>
        </div>

        <div className="grid gap-3">
          <div className="rounded-md border border-[#e4e7df] bg-[#f7f5ef] p-4 sm:p-3">
            <p className="text-xs font-black uppercase tracking-[0.08em] text-[#66746f]">{amountLabel}</p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <strong className="mono text-2xl text-[#172033] sm:text-lg">{formattedPayableAmount}</strong>
              <button
                className="min-h-11 rounded-md border border-[#cbd4cc] bg-white px-4 py-2 text-sm font-black text-[#145c54] sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs"
                onClick={() => copyPaymentValue('amount', payableAmount.toFixed(2))}
                type="button"
              >
                {copiedField === 'amount' ? 'Copied' : 'Copy amount'}
              </button>
            </div>
          </div>

          {paymentOptions.map((option) => (
            <div className="rounded-md border border-[#e4e7df] bg-[#f7f5ef] p-4 sm:p-3" key={option.label}>
              <p className="text-xs font-black uppercase tracking-[0.08em] text-[#66746f]">{option.label}</p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <strong className="mono min-w-0 break-all text-base text-[#172033] sm:text-sm">
                  {option.value}
                </strong>
                <button
                  className="min-h-11 shrink-0 rounded-md border border-[#cbd4cc] bg-white px-4 py-2 text-sm font-black text-[#145c54] sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs"
                  onClick={() => copyPaymentValue(option.label, option.value)}
                  type="button"
                >
                  {copiedField === option.label ? 'Copied' : option.copyLabel}
                </button>
              </div>
            </div>
          ))}

          <a
            className="btn-primary min-h-12 w-full px-4 py-3 text-base sm:min-h-0 sm:px-3 sm:py-2 sm:text-sm"
            href={upiPaymentUrl}
          >
            Open UPI App
          </a>
        </div>
      </div>
    </>
  )

  return (
    <div className={align === 'start' ? 'inline-flex flex-col items-start' : 'inline-flex flex-col items-end'}>
      <button
        aria-controls={popoverId}
        aria-expanded={open}
        aria-label={`${buttonLabel} for installment ${installmentNumber}`}
        className="btn-secondary min-h-11 whitespace-nowrap px-4 py-2 text-sm"
        onClick={() => setOpen((visible) => !visible)}
        ref={buttonRef}
        type="button"
      >
        {buttonLabel}
      </button>
      <p className="mt-2 text-xs font-bold text-[#66746f]">
        UPI limit {formatCurrency(maxUpiPaymentAmount)}
      </p>

      {open ? createPortal(paymentPanel, document.body) : null}
    </div>
  )
}
