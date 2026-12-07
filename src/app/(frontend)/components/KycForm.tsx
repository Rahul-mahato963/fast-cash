'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import type { Media, User } from '@/payload-types'
import { IMAGE_UPLOAD_ACCEPT } from '@/lib/imageUploadRules'

import { RequiredLabel } from './RequiredLabel'
import { prepareApplicantImage } from '../lib/imageUploads'

const relationshipId = (value?: number | Media | null) =>
  typeof value === 'object' && value ? value.id : value

const getMediaPreviewUrl = (value?: number | Media | null) => {
  if (typeof value !== 'object' || !value) return null

  return value.thumbnailURL || value.cloudinaryUrl || value.url || null
}

type ImagePreview = {
  name: string
  status: 'Selected' | 'Uploaded'
  url: string
}

const MIN_CONTACTS = 3
const lockedKycStatuses = ['submitted', 'verified']

const getSubmitButtonLabel = (status?: string | null, loading?: boolean) => {
  if (loading) return 'Submitting...'
  if (status === 'submitted') return 'KYC Submitted'
  if (status === 'verified') return 'KYC Verified'
  if (status === 'rejected') return 'Resubmit KYC'
  return 'Submit KYC'
}

export function KycForm({ user }: { user: User }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [contactRows, setContactRows] = useState(
    Math.max(MIN_CONTACTS, user.kyc?.emergencyContacts?.length || 0),
  )
  const [selectedPanCardPreview, setSelectedPanCardPreview] = useState<ImagePreview | null>(null)
  const [selectedAadhaarCardPreview, setSelectedAadhaarCardPreview] = useState<ImagePreview | null>(null)
  const savedPanCardPreviewUrl = getMediaPreviewUrl(user.kyc?.panCard)
  const savedAadhaarCardPreviewUrl = getMediaPreviewUrl(user.kyc?.aadhaarCard)
  const panCardPreview =
    selectedPanCardPreview ||
    (savedPanCardPreviewUrl
      ? { name: 'PAN card image', status: 'Uploaded' as const, url: savedPanCardPreviewUrl }
      : null)
  const aadhaarCardPreview =
    selectedAadhaarCardPreview ||
    (savedAadhaarCardPreviewUrl
      ? { name: 'Aadhaar card image', status: 'Uploaded' as const, url: savedAadhaarCardPreviewUrl }
      : null)
  const isKycLocked = lockedKycStatuses.includes(user.kycStatus)

  useEffect(
    () => () => {
      if (selectedPanCardPreview) URL.revokeObjectURL(selectedPanCardPreview.url)
      if (selectedAadhaarCardPreview) URL.revokeObjectURL(selectedAadhaarCardPreview.url)
    },
    [selectedAadhaarCardPreview, selectedPanCardPreview],
  )

  const updateSelectedDocumentPreview =
    (setPreview: React.Dispatch<React.SetStateAction<ImagePreview | null>>) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0]

      setPreview((currentPreview) => {
        if (currentPreview) URL.revokeObjectURL(currentPreview.url)

        return file
          ? {
              name: file.name,
              status: 'Selected',
              url: URL.createObjectURL(file),
            }
          : null
      })
    }

  const uploadKycImage = async (file: File, alt: string) => {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please upload image files for Aadhaar card and PAN card.')
    }

    const preparedFile = await prepareApplicantImage(file, alt)
    const upload = new FormData()
    upload.append('file', preparedFile)
    upload.append('_payload', JSON.stringify({ alt }))

    const response = await fetch('/api/media', {
      body: upload,
      credentials: 'include',
      method: 'POST',
    })

    const result = await response.json().catch(() => null)

    if (!response.ok) {
      throw new Error(result?.errors?.[0]?.message || `${alt} upload failed.`)
    }

    return Number(result?.doc?.id || result?.id)
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isKycLocked) {
      setError(
        user.kycStatus === 'verified'
          ? 'Your KYC is already verified.'
          : 'Your KYC is already submitted and waiting for admin verification.',
      )
      return
    }

    setError('')
    setLoading(true)

    try {
      const form = new FormData(event.currentTarget)
      const panCardFile = form.get('panCard')
      const aadhaarCardFile = form.get('aadhaarCard')
      let panCard = relationshipId(user.kyc?.panCard)
      let aadhaarCard = relationshipId(user.kyc?.aadhaarCard)

      if (panCardFile instanceof File && panCardFile.size > 0) {
        panCard = await uploadKycImage(panCardFile, 'PAN card photo')
      }

      if (aadhaarCardFile instanceof File && aadhaarCardFile.size > 0) {
        aadhaarCard = await uploadKycImage(aadhaarCardFile, 'Aadhaar card photo')
      }

      if (!panCard || !aadhaarCard) {
        throw new Error('Please upload both Aadhaar card and PAN card images.')
      }

      const emergencyContacts = Array.from({ length: contactRows }, (_, index) => ({
        name: String(form.get(`emergencyContacts.${index}.name`) || '').trim(),
        phone: String(form.get(`emergencyContacts.${index}.phone`) || '').trim(),
        relation: String(form.get(`emergencyContacts.${index}.relation`) || '').trim(),
      })).filter((contact) => contact.name || contact.phone || contact.relation)

      if (
        emergencyContacts.length < MIN_CONTACTS ||
        emergencyContacts.some((contact) => !contact.name || !contact.phone || !contact.relation)
      ) {
        throw new Error(`Please add at least ${MIN_CONTACTS} complete emergency contacts.`)
      }

      const response = await fetch(`/api/users/${user.id}`, {
        body: JSON.stringify({
          address: {
            city: String(form.get('city') || ''),
            country: 'India',
            line1: String(form.get('line1') || ''),
            postalCode: String(form.get('postalCode') || ''),
            state: String(form.get('state') || ''),
          },
          dateOfBirth: String(form.get('dateOfBirth') || ''),
          kyc: {
            aadhaarCard,
            emergencyContacts,
            panCard,
            submittedAt: new Date().toISOString(),
          },
          kycStatus: 'submitted',
          phone: String(form.get('phone') || ''),
        }),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'PATCH',
      })

      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.errors?.[0]?.message || 'KYC could not be submitted.')
      }

      router.push('/apply')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC could not be submitted.')
      setLoading(false)
    }
  }

  return (
    <form className="card grid gap-5 p-5 sm:p-7" onSubmit={submit}>
      <section className="grid gap-4">
        <h2 className="text-base font-black text-[#172033]">Personal details</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="field">
            <RequiredLabel>Date of birth</RequiredLabel>
            <input defaultValue={user.dateOfBirth?.slice(0, 10) || ''} name="dateOfBirth" required type="date" />
          </label>
          <label className="field">
            <RequiredLabel>Phone number</RequiredLabel>
            <input
              defaultValue={user.phone || ''}
              inputMode="numeric"
              maxLength={10}
              name="phone"
              pattern="[6-9][0-9]{9}"
              required
              title="Enter a valid 10-digit Indian mobile number"
              type="tel"
            />
          </label>
        </div>
      </section>

      <section className="grid gap-4 border-t border-[#d9ded6] pt-5">
        <h2 className="text-base font-black text-[#172033]">Identity documents</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="field">
            <RequiredLabel>PAN card image</RequiredLabel>
            {panCardPreview ? (
              <figure className="w-32 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-2">
                <Image
                  alt={panCardPreview.name}
                  className="h-20 w-full rounded-md border border-[#d9ded6] bg-white object-cover"
                  height={80}
                  src={panCardPreview.url}
                  unoptimized
                  width={128}
                />
              </figure>
            ) : null}
            <input
              accept={IMAGE_UPLOAD_ACCEPT}
              name="panCard"
              onChange={updateSelectedDocumentPreview(setSelectedPanCardPreview)}
              required={!user.kyc?.panCard}
              type="file"
            />
          </label>
          <label className="field">
            <RequiredLabel>Aadhaar card image</RequiredLabel>
            {aadhaarCardPreview ? (
              <figure className="w-32 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-2">
                <Image
                  alt={aadhaarCardPreview.name}
                  className="h-20 w-full rounded-md border border-[#d9ded6] bg-white object-cover"
                  height={80}
                  src={aadhaarCardPreview.url}
                  unoptimized
                  width={128}
                />
              </figure>
            ) : null}
            <input
              accept={IMAGE_UPLOAD_ACCEPT}
              name="aadhaarCard"
              onChange={updateSelectedDocumentPreview(setSelectedAadhaarCardPreview)}
              required={!user.kyc?.aadhaarCard}
              type="file"
            />
          </label>
        </div>
      </section>

      <section className="grid gap-4 border-t border-[#d9ded6] pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-black text-[#172033]">
            Emergency contacts <span className="required-marker" aria-hidden="true">*</span>
          </h2>
          <button
            className="btn-ghost w-full sm:w-fit"
            onClick={() => setContactRows((rows) => rows + 1)}
            type="button"
          >
            Add contact
          </button>
        </div>
        {Array.from({ length: contactRows }, (_, index) => {
          const contact = user.kyc?.emergencyContacts?.[index]

          return (
            <div className="soft-card grid gap-4 p-4 md:grid-cols-3" key={contact?.id || index}>
              <label className="field">
                <RequiredLabel>Name</RequiredLabel>
                <input defaultValue={contact?.name || ''} name={`emergencyContacts.${index}.name`} required />
              </label>
              <label className="field">
                <RequiredLabel>Relation</RequiredLabel>
                <input defaultValue={contact?.relation || ''} name={`emergencyContacts.${index}.relation`} required />
              </label>
              <label className="field">
                <RequiredLabel>Phone number</RequiredLabel>
                <input
                  defaultValue={contact?.phone || ''}
                  inputMode="numeric"
                  maxLength={10}
                  name={`emergencyContacts.${index}.phone`}
                  pattern="[6-9][0-9]{9}"
                  required
                  title="Enter a valid 10-digit Indian mobile number"
                  type="tel"
                />
              </label>
            </div>
          )
        })}
      </section>

      <section className="grid gap-4 border-t border-[#d9ded6] pt-5">
        <h2 className="text-base font-black text-[#172033]">Address</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="field md:col-span-2">
            <RequiredLabel>Address line</RequiredLabel>
            <input defaultValue={user.address?.line1 || ''} name="line1" required />
          </label>
          <label className="field">
            <RequiredLabel>City</RequiredLabel>
            <input defaultValue={user.address?.city || ''} name="city" required />
          </label>
          <label className="field">
            <RequiredLabel>State</RequiredLabel>
            <input defaultValue={user.address?.state || ''} name="state" required />
          </label>
          <label className="field">
            <RequiredLabel>Postal code</RequiredLabel>
            <input defaultValue={user.address?.postalCode || ''} name="postalCode" required />
          </label>
        </div>
      </section>

      {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

      <button className="btn-primary w-full sm:w-fit" disabled={loading || isKycLocked} type="submit">
        {getSubmitButtonLabel(user.kycStatus, loading)}
      </button>
    </form>
  )
}
