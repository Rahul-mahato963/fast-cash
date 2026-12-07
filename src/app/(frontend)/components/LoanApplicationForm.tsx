'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { IMAGE_UPLOAD_ACCEPT, IMAGE_UPLOAD_HELP_TEXT } from '@/lib/imageUploadRules'
import { LOAN_AMOUNT_OPTIONS } from '@/lib/loanEligibility'

import { RequiredLabel } from './RequiredLabel'
import { prepareApplicantImage } from '../lib/imageUploads'

const PAYMENT_IDENTIFIER_PATTERN = /^(?:[6-9][0-9]{9}|[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64})$/
const PAYMENT_IDENTIFIER_PATTERN_SOURCE =
  '(?:[6-9][0-9]{9}|[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64})'

type LoanApplicationFormProps = {
  amountOptions?: number[]
}

export function LoanApplicationForm({
  amountOptions = LOAN_AMOUNT_OPTIONS,
}: LoanApplicationFormProps) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const uploadMediaFile = async (file: File, alt: string, fallbackError: string) => {
    const preparedFile = file.type.startsWith('image/') ? await prepareApplicantImage(file, alt) : file
    const upload = new FormData()
    upload.append('file', preparedFile)
    upload.append('_payload', JSON.stringify({ alt }))

    const response = await fetch('/api/media', {
      body: upload,
      credentials: 'include',
      method: 'POST',
    })

    if (!response.ok) {
      const result = await response.json().catch(() => null)
      throw new Error(result?.errors?.[0]?.message || fallbackError)
    }

    const uploaded = await response.json()
    return uploaded.doc?.id || uploaded.id
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(event.currentTarget)
    const paymentIdentifier = String(form.get('upiOrMobileNumber') || '').trim()
    const facePhoto = form.get('facePhoto')

    if (!PAYMENT_IDENTIFIER_PATTERN.test(paymentIdentifier)) {
      setError('Please enter a valid UPI ID or 10-digit Google Pay/PhonePe mobile number.')
      setLoading(false)
      return
    }

    if (!(facePhoto instanceof File) || facePhoto.size === 0) {
      setError('Please upload a clear face photo to apply for a new loan.')
      setLoading(false)
      return
    }

    if (!facePhoto.type.startsWith('image/')) {
      setError('Please upload a photo image file for your face photo.')
      setLoading(false)
      return
    }

    let facePhotoId: number | string

    try {
      facePhotoId = await uploadMediaFile(
        facePhoto,
        'Applicant face photo',
        'Face photo could not be uploaded.',
      )
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Face photo upload failed.')
      setLoading(false)
      return
    }

    const response = await fetch('/api/loan-applications', {
      body: JSON.stringify({
        amountRequested: Number(form.get('amountRequested') || 0),
        employment: {
          employerName: String(form.get('employerName') || ''),
          status: String(form.get('employmentStatus') || 'salaried'),
          yearsAtJob: Number(form.get('yearsAtJob') || 0),
        },
        disbursementDetails: {
          paymentApp: String(form.get('paymentApp') || 'upi'),
          upiOrMobileNumber: paymentIdentifier,
        },
        loanType: String(form.get('loanType') || 'personal'),
        purpose: String(form.get('purpose') || ''),
        status: 'submitted',
        tenureDays: Number(form.get('tenureDays') || 1),
        userPhotos: [{ photo: facePhotoId }],
      }),
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    })

    if (!response.ok) {
      const result = await response.json().catch(() => null)
      setError(result?.errors?.[0]?.message || 'Your application could not be submitted.')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <form className="card grid gap-5 p-5 sm:p-7" onSubmit={submit}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="field">
          <RequiredLabel>Loan type</RequiredLabel>
          <select name="loanType" required>
            <option value="personal">Personal loan</option>
           
            <option value="auto">Auto loan</option>
            <option value="education">Education loan</option>
            <option value="business">Business loan</option>
          </select>
        </label>
        <label className="field">
          <RequiredLabel>Amount Requested</RequiredLabel>
          <select name="amountRequested" required>
            {amountOptions.map((amount) => (
              <option key={amount} value={amount}>
                {amount.toLocaleString('en-IN')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <RequiredLabel>Tenure days</RequiredLabel>
          <select name="tenureDays" required>

            <option value="8">8 days</option>
            <option value="9">9 days</option>
            <option value="10">10 days</option>
            <option value="11">11 days</option>           
            <option value="12">12 days</option>
            <option value="13">13 days</option>
            <option value="14">14 days</option>
            <option value="15">15 days</option>
          </select>
        </label>
        <label className="field">
          <RequiredLabel>Employment status</RequiredLabel>
          <select name="employmentStatus" required>
            <option value="salaried">Salaried</option>
            <option value="selfEmployed">Self-employed</option>
            <option value="unemployed">Unemployed</option>
            <option value="retired">Retired</option>
          </select>
        </label>
       
        
        
      </div>
      <label className="field">
        <RequiredLabel>Purpose</RequiredLabel>
        <textarea defaultValue="Debt consolidation and home improvement expenses." name="purpose" required />
      </label>

      <section className="grid gap-4">
        <div>
          <h2 className="text-base font-black text-[#172033]">
            Disbursement details <span className="required-marker" aria-hidden="true">*</span>
          </h2>
          <p className="mt-1 text-sm text-[#66746f]">
            Provide the payment account where approved loan funds should be sent.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="field">
            <RequiredLabel>Payment app</RequiredLabel>
            <select name="paymentApp" required>
             
              <option value="googlePay">Google Pay</option>
              <option value="phonePe">PhonePe</option>
            </select>
          </label>
          <label className="field">
            <RequiredLabel>PhonePe or GPay number</RequiredLabel>
            <input
              autoComplete="off"
              inputMode="text"
              name="upiOrMobileNumber"
              pattern={PAYMENT_IDENTIFIER_PATTERN_SOURCE}
              placeholder="9876543210"
              required
              title="Enter a valid UPI ID or 10-digit Indian mobile number"
            />
          </label>
        </div>
        <label className="field">
          
          <RequiredLabel>Upload clear face photo</RequiredLabel>
          
          <span className="field-hint">For images, {IMAGE_UPLOAD_HELP_TEXT.toLowerCase()}</span>
          <input accept={IMAGE_UPLOAD_ACCEPT} name="facePhoto" required type="file" />
        </label>
      </section>

     
            {error ? <p className="rounded-md bg-[#fff0ec] p-3 text-sm font-semibold text-[#b42318]">{error}</p> : null}

            <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb] p-4 text-sm text-[#92400e]">
        <p className="mb-2 font-semibold">Loan Terms &amp; Penalty Policy</p>
        <ul className="list-disc space-y-1 pl-5">
<li>If your loan amount is above <strong>₹10,000</strong> and you choose to pay via the <strong>Defer</strong> option <strong>3 times</strong>, your loan will be automatically closed.</li>
          <li>A penalty of <strong>₹200</strong> is charged on the due date itself. Starting the following day, an additional penalty of <strong>₹300 per day</strong> is charged until the repayment is marked paid.</li>
          <li>Continued eligibility for higher loans depends on your repayment track record.</li>
        </ul>
      </div>

      {/* <label className="flex items-start gap-2 text-sm">
        <input required name="acceptTerms" type="checkbox" className="mt-1" />
        <span>I have read and agree to the loan terms and penalty policy stated above.</span>
      </label> */}

      <button className="btn-primary w-full sm:w-fit" disabled={loading} type="submit">
        {loading ? 'Submitting...' : 'Submit application'}
      </button>
    </form>
  )
}

