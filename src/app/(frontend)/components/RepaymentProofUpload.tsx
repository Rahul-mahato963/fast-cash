'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import type { ChangeEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

import type { Repayment } from '@/payload-types'
import { IMAGE_UPLOAD_ACCEPT } from '@/lib/imageUploadRules'

import { prepareApplicantImage } from '../lib/imageUploads'

type Props = {
  align?: 'end' | 'start'
  repayment: Repayment
}

const getStartOfToday = () => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return today
}

const getDaysLeft = (dueDate?: string | null) => {
  if (!dueDate) return null

  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)

  const millisecondsPerDay = 24 * 60 * 60 * 1000
  return Math.ceil((due.getTime() - getStartOfToday().getTime()) / millisecondsPerDay)
}

const formatDaysLeft = (daysLeft: number | null) => {
  if (daysLeft === null) return 'Not scheduled'
  if (daysLeft < 0) return `${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} overdue`
  if (daysLeft === 0) return 'Due today'
  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`
}

const getMillisecondsUntilNextDay = () => {
  const now = new Date()
  const nextDay = new Date(now)
  nextDay.setHours(24, 0, 0, 0)

  return nextDay.getTime() - now.getTime()
}

const getPaymentProofUrl = (repayment: Repayment) => {
  const proof = repayment.paymentSuccessScreenshot

  if (!proof || typeof proof === 'number') return null

  return proof.thumbnailURL || proof.url || proof.cloudinaryUrl || null
}

export function RepaymentProofUpload({ align = 'end', repayment }: Props) {
  const router = useRouter()
  const [daysLeft, setDaysLeft] = useState(() => getDaysLeft(repayment.dueDate))
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedProofPreview, setSelectedProofPreview] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState('')

  const hasPaymentProof = useMemo(
    () => Boolean(repayment.paymentSuccessScreenshot),
    [repayment.paymentSuccessScreenshot],
  )
  const paymentProofUrl = getPaymentProofUrl(repayment)
  const visibleProofUrl = selectedProofPreview || paymentProofUrl

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>

    const timeout = setTimeout(() => {
      setDaysLeft(getDaysLeft(repayment.dueDate))
      interval = setInterval(() => {
        setDaysLeft(getDaysLeft(repayment.dueDate))
      }, 24 * 60 * 60 * 1000)
    }, getMillisecondsUntilNextDay())

    return () => {
      clearTimeout(timeout)
      clearInterval(interval)
    }
  }, [repayment.dueDate])

  useEffect(() => {
    if (!successMessage) return

    const timeout = window.setTimeout(() => {
      setSuccessMessage('')
    }, 3200)

    return () => window.clearTimeout(timeout)
  }, [successMessage])

  useEffect(
    () => () => {
      if (selectedProofPreview) URL.revokeObjectURL(selectedProofPreview)
    },
    [selectedProofPreview],
  )

  const uploadProof = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return

    const previewUrl = URL.createObjectURL(file)
    setSelectedProofPreview((currentPreview) => {
      if (currentPreview) URL.revokeObjectURL(currentPreview)

      return previewUrl
    })
    setError('')
    setSuccessMessage('')
    setLoading(true)

    try {
      const preparedFile = await prepareApplicantImage(
        file,
        `Payment proof for installment ${repayment.installmentNumber}`,
      )
      const upload = new FormData()
      upload.append('file', preparedFile)
      upload.append('_payload', JSON.stringify({ alt: `Payment proof for installment ${repayment.installmentNumber}` }))

      const mediaResponse = await fetch('/api/media', {
        body: upload,
        credentials: 'include',
        method: 'POST',
      })

      if (!mediaResponse.ok) {
        const result = await mediaResponse.json().catch(() => null)
        throw new Error(result?.errors?.[0]?.message || 'Payment screenshot could not be uploaded.')
      }

      const uploaded = await mediaResponse.json()
      const mediaId = uploaded.doc?.id || uploaded.id

      const repaymentResponse = await fetch(`/api/repayments/${repayment.id}`, {
        body: JSON.stringify({ paymentSuccessScreenshot: mediaId }),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'PATCH',
      })

      if (!repaymentResponse.ok) {
        const result = await repaymentResponse.json().catch(() => null)
        throw new Error(result?.errors?.[0]?.message || 'Payment proof could not be attached.')
      }

      setSuccessMessage('Proof submitted successfully.')
      router.refresh()
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Payment proof upload failed.')
    } finally {
      setLoading(false)
      event.target.value = ''
    }
  }

  return (
    <div className={align === 'start' ? 'grid gap-2 justify-items-start' : 'grid gap-2 justify-items-end'}>
      <span className="rounded-full bg-[#fff5df] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#815a16]">
        {formatDaysLeft(daysLeft)}
      </span>
      <label className="btn-secondary min-h-0 cursor-pointer whitespace-nowrap px-3 py-2 text-sm">
        {loading ? 'Uploading...' : hasPaymentProof ? 'Replace proof' : 'Upload proof'}
        <input
          accept={IMAGE_UPLOAD_ACCEPT}
          className="sr-only"
          disabled={loading}
          onChange={uploadProof}
          type="file"
        />
      </label>
      {visibleProofUrl ? (
        <a
          className="block overflow-hidden rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-2"
          href={visibleProofUrl}
          rel="noreferrer"
          target="_blank"
        >
          <Image
            alt={`Payment proof for installment ${repayment.installmentNumber}`}
            className="h-20 w-28 rounded-md border border-[#d9ded6] bg-white object-cover"
            height={80}
            src={visibleProofUrl}
            unoptimized
            width={112}
          />
        </a>
      ) : hasPaymentProof ? (
        <span className="text-xs font-bold text-[#145c54]">Proof uploaded</span>
      ) : null}
      {error ? (
        <span className={`max-w-48 text-xs font-bold text-[#b42318] ${align === 'start' ? 'text-left' : 'text-right'}`}>
          {error}
        </span>
      ) : null}
      {successMessage
        ? createPortal(
            <div
              aria-live="polite"
              className="fixed bottom-5 left-1/2 z-50 w-[min(92vw,360px)] -translate-x-1/2 rounded-lg border border-[#b8d7c6] bg-[#f0fbf4] px-4 py-3 text-center text-sm font-black text-[#145c36] shadow-[0_18px_42px_rgba(31,43,38,0.18)] sm:bottom-auto sm:left-auto sm:right-5 sm:top-5 sm:translate-x-0"
              role="status"
            >
              {successMessage}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
