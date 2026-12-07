import Image from 'next/image'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import type { LoanApplication, Media, Repayment, User } from '@/payload-types'
import { calculateRepaymentPenalty } from '@/lib/repaymentPenalty'

import { Header } from '../../../components/Header'
import { PageTitle } from '../../../components/PageTitle'
import { formatCurrency, formatDate, startCase } from '../../../lib/format'
import { getCurrentUser } from '../../../lib/payload'
import { OfficerApplicationData } from '../../components/OfficerApplicationData'

type PageProps = {
  params: Promise<{
    id: string
  }>
  searchParams: Promise<{
    addData?: string
  }>
}

type MediaFile = {
  label: string
  media: Media
}

const fullName = (user: User) => `${user.firstName} ${user.lastName}`.trim()

const isMedia = (value?: number | Media | null): value is Media =>
  typeof value === 'object' && value !== null

const Detail = ({ label, value }: { label: string; value?: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs font-black uppercase tracking-[0.08em] text-[#738079]">{label}</dt>
    <dd className="mt-1 break-words font-semibold text-[#172033]">{value || 'Not set'}</dd>
  </div>
)

const addMedia = (files: MediaFile[], label: string, value?: number | Media | null) => {
  if (isMedia(value)) {
    files.push({ label, media: value })
  }
}

const canReviewApplicants = (role?: string | null) => role === 'admin' || role === 'loanOfficer'

export default async function OfficerApplicantPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const { addData } = await searchParams
  const applicantId = Number(id)
  const addDataApplicationId = Number(addData)

  if (!Number.isFinite(applicantId)) {
    notFound()
  }

  const { payload, payloadConfig, user } = await getCurrentUser()

  if (!canReviewApplicants(user?.role)) {
    redirect('/officer')
  }

  let applicant: User

  try {
    applicant = (await payload.findByID({
      collection: 'users',
      depth: 2,
      id: applicantId,
      overrideAccess: false,
      user,
    })) as User
  } catch {
    notFound()
  }

  if (applicant.role !== 'applicant') {
    notFound()
  }

  const applications = await payload
    .find({
      collection: 'loan-applications',
      depth: 2,
      limit: 100,
      overrideAccess: false,
      sort: '-createdAt',
      user,
      where: {
        applicant: {
          equals: applicant.id,
        },
      },
    })
    .then((result) => result.docs as LoanApplication[])

  const applicationIds = applications.map((application) => application.id)
  const repayments = applicationIds.length
    ? await payload
        .find({
          collection: 'repayments',
          depth: 2,
          limit: 500,
          overrideAccess: false,
          sort: 'dueDate',
          user,
          where: {
            application: {
              in: applicationIds,
            },
          },
        })
        .then((result) => result.docs as Repayment[])
    : []

  const mediaFiles: MediaFile[] = []
  const applicantEmergencyContacts = applicant.kyc?.emergencyContacts || []
  const legacyEmergencyContacts = applications.flatMap((application) => application.emergencyContacts || [])
  const emergencyContacts = applicantEmergencyContacts.length
    ? applicantEmergencyContacts
    : legacyEmergencyContacts

  addMedia(mediaFiles, 'PAN card', applicant.kyc?.panCard)
  addMedia(mediaFiles, 'Aadhaar card', applicant.kyc?.aadhaarCard)

  applications.forEach((application) => {
    const applicationLabel = application.applicationNumber || `Application ${application.id}`
    addMedia(mediaFiles, `${applicationLabel} passbook`, application.disbursementDetails.passbookDetailsPage)
    application.userPhotos?.forEach((photo, index) => {
      addMedia(mediaFiles, `${applicationLabel} legacy applicant photo ${index + 1}`, photo.photo)
    })
  })

  repayments.forEach((repayment) => {
    addMedia(mediaFiles, `Installment ${repayment.installmentNumber} payment proof`, repayment.paymentSuccessScreenshot)
  })

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell py-8">
        <PageTitle
          actions={
            <Link className="btn-ghost" href="/officer">
              Back to applicants
            </Link>
          }
          eyebrow="Applicant file"
          subtitle="Full profile, loan application, repayment, and media review."
          title={fullName(applicant)}
        />

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['KYC', startCase(applicant.kycStatus), 'Identity status'],
            ['Applications', applications.length, 'Loan files'],
            ['Repayments', repayments.length, 'Installments'],
            [
              'Outstanding',
              formatCurrency(
                repayments.reduce(
                  (total, repayment) =>
                    repayment.status === 'paid'
                      ? total
                      : total + Math.max(
                          (repayment.totalAmountDue ?? repayment.amountDue + calculateRepaymentPenalty(repayment.dueDate, repayment.status)) -
                            (repayment.amountPaid || 0),
                          0,
                        ),
                  0,
                ),
              ),
              'Unpaid scheduled amount',
            ],
          ].map(([label, value, note]) => (
            <article className="card p-5" key={label}>
              <span className="text-sm font-bold uppercase tracking-[0.08em] text-[#738079]">{label}</span>
              <strong className="mt-3 block text-2xl font-black text-[#172033]">{value}</strong>
              <p className="mt-1 text-sm text-[#66746f]">{note}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <article className="card p-5">
            <h2 className="text-xl font-black text-[#172033]">Applicant data</h2>
            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail label="Email" value={applicant.email} />
              <Detail label="Phone" value={applicant.phone} />
              <Detail label="Date of birth" value={formatDate(applicant.dateOfBirth)} />
              <Detail label="KYC submitted" value={formatDate(applicant.kyc?.submittedAt)} />
            </dl>
          </article>

          <article className="card p-5">
            <h2 className="text-xl font-black text-[#172033]">Address</h2>
            <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Detail label="Line 1" value={applicant.address?.line1} />
              <Detail label="Line 2" value={applicant.address?.line2} />
              <Detail label="City" value={applicant.address?.city} />
              <Detail label="State" value={applicant.address?.state} />
              <Detail label="Postal code" value={applicant.address?.postalCode} />
              <Detail label="Country" value={applicant.address?.country} />
            </dl>
          </article>
        </section>

        <section className="card mt-6 p-4 sm:p-5">
          <h2 className="text-xl font-black text-[#172033]">Emergency contacts</h2>
          {emergencyContacts.length ? (
            <>
              <div className="mt-4 grid gap-3 sm:hidden">
                {emergencyContacts.map((contact) => (
                  <article
                    className="rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-3"
                    key={contact.id || `${contact.name}-${contact.phone}-mobile`}
                  >
                    <p className="break-words font-black text-[#172033]">{contact.name}</p>
                    <dl className="mt-2 grid grid-cols-1 gap-2 text-sm">
                      <Detail label="Relation" value={contact.relation} />
                      <Detail label="Phone" value={contact.phone} />
                    </dl>
                  </article>
                ))}
              </div>
              <div className="mt-4 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-[#f7f5ef] text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                    <tr>
                      <th className="p-3">Name</th>
                      <th className="p-3">Relation</th>
                      <th className="p-3">Phone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e4e7df]">
                    {emergencyContacts.map((contact) => (
                      <tr key={contact.id || `${contact.name}-${contact.phone}`}>
                        <td className="p-3 font-semibold text-[#172033]">{contact.name}</td>
                        <td className="p-3 text-[#4b5b55]">{contact.relation}</td>
                        <td className="p-3 text-[#4b5b55]">{contact.phone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-[#66746f]">No emergency contacts saved.</p>
          )}
        </section>

        <section className="mt-6 grid gap-6">
          {applications.length ? (
            applications.map((application) => {
              const applicationRepayments = repayments.filter((repayment) => {
                const repaymentApplication =
                  typeof repayment.application === 'object' ? repayment.application.id : repayment.application

                return repaymentApplication === application.id
              })

              return (
                <article className="card overflow-hidden" key={application.id}>
                  <div className="border-b border-[#d9ded6] p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="text-xl font-black text-[#172033]">
                          {application.applicationNumber || `Application ${application.id}`}
                        </h2>
                        <p className="text-sm font-semibold text-[#66746f]">
                          Created {formatDate(application.createdAt)} - Updated {formatDate(application.updatedAt)}
                        </p>
                      </div>
                      <span className="w-fit rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                        {startCase(application.status)}
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
                    <div className="min-w-0">
                      <h3 className="font-black text-[#172033]">Loan application</h3>
                      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Detail label="Loan type" value={startCase(application.loanType)} />
                        <Detail label="Requested amount" value={formatCurrency(application.amountRequested)} />
                        <Detail
                          label="Repayment schedule total"
                          value={
                            applicationRepayments.length
                              ? formatCurrency(
                                  applicationRepayments.reduce(
                                    (total, repayment) =>
                                      total +
                                      (repayment.totalAmountDue ??
                                        repayment.amountDue +
                                          calculateRepaymentPenalty(repayment.dueDate, repayment.status)),
                                    0,
                                  ),
                                )
                              : 'No repayment schedule'
                          }
                        />
                        <Detail label="Tenure" value={`${application.tenureDays} days`} />
                        <Detail label="Interest rate" value={application.interestRate ? `${application.interestRate}%` : undefined} />
                        <Detail label="Credit score" value={application.creditScore} />
                      </dl>
                      <div className="mt-4">
                        <Detail label="Purpose" value={application.purpose} />
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-black text-[#172033]">Disbursement and employment</h3>
                      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Detail label="Payment app" value={startCase(application.disbursementDetails.paymentApp)} />
                        <Detail label="UPI or mobile" value={application.disbursementDetails.upiOrMobileNumber} />
                        <Detail label="Employment" value={startCase(application.employment?.status)} />
                        <Detail label="Employer" value={application.employment?.employerName} />
                        <Detail label="Years at job" value={application.employment?.yearsAtJob} />
                      </dl>
                    </div>
                  </div>

                  <div className="border-t border-[#e4e7df] p-4 sm:p-5">
                    <OfficerApplicationData
                      applicationId={application.id}
                      autoOpen={addDataApplicationId === application.id}
                      initialData={application.reviewNotes}
                      sectionId={`officer-added-data-${application.id}`}
                    />
                  </div>

                  <div className="border-t border-[#e4e7df] p-4 sm:p-5">
                    <h3 className="font-black text-[#172033]">Repayments for this application</h3>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[720px] text-left text-sm">
                        <thead className="bg-[#f7f5ef] text-xs font-black uppercase tracking-[0.08em] text-[#738079]">
                          <tr>
                            <th className="p-3">Installment</th>
                            <th className="p-3">Due date</th>
                            <th className="p-3">Amount due</th>
                            <th className="p-3">Paid</th>
                            <th className="p-3">Paid on</th>
                            <th className="p-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e4e7df]">
                          {applicationRepayments.length ? (
                            applicationRepayments.map((repayment) => (
                              <tr key={repayment.id}>
                                <td className="p-3 mono font-black text-[#172033]">#{repayment.installmentNumber}</td>
                                <td className="p-3 text-[#4b5b55]">{formatDate(repayment.dueDate)}</td>
                                <td className="p-3 mono font-black text-[#172033]">{formatCurrency(repayment.totalAmountDue ?? repayment.amountDue + calculateRepaymentPenalty(repayment.dueDate, repayment.status))}</td>
                                <td className="p-3 mono text-[#4b5b55]">{formatCurrency(repayment.amountPaid || 0)}</td>
                                <td className="p-3 text-[#4b5b55]">{formatDate(repayment.paidOn)}</td>
                                <td className="p-3 text-right">
                                  <span className="rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                                    {startCase(repayment.status)}
                                  </span>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="p-4 text-[#66746f]" colSpan={6}>
                                No repayment schedule for this application.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </article>
              )
            })
          ) : (
            <article className="card p-5 text-[#66746f]">No loan applications found for this applicant.</article>
          )}
        </section>

        <section className="card mt-6 p-4 sm:p-5">
          <h2 className="text-xl font-black text-[#172033]">Associated media files</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {mediaFiles.length ? (
              mediaFiles.map(({ label, media }) => {
                const href = media.cloudinaryUrl || media.url
                const isIdentityDocument = label === 'PAN card' || label === 'Aadhaar card'
                const isImage =
                  media.mimeType?.startsWith('image/') ||
                  media.cloudinaryResourceType === 'image' ||
                  /\.(avif|gif|jpe?g|png|webp)$/i.test(href || '')

                return (
                  <article className="overflow-hidden rounded-lg border border-[#d9ded6] bg-[#fdfbf5]" key={`${label}-${media.id}`}>
                    <div className="relative grid h-28 place-items-center border-b border-[#d9ded6] bg-white sm:h-32">
                      {href && isImage ? (
                        <Image
                          alt={media.alt || label}
                          className="object-contain"
                          fill
                          sizes="(min-width: 1280px) 260px, (min-width: 768px) 33vw, 50vw"
                          src={href}
                          unoptimized
                        />
                      ) : (
                        <span className="px-4 text-center text-sm font-semibold text-[#66746f]">
                          Preview unavailable
                        </span>
                      )}
                    </div>
                    {isIdentityDocument ? null : (
                      <div className="p-3">
                        <p className="break-words text-sm font-black text-[#172033]">{label}</p>
                        <p className="mt-1 break-words text-sm text-[#66746f]">{media.filename || media.alt}</p>
                        <p className="mt-1 break-words text-xs font-semibold text-[#738079]">{media.mimeType || 'Uploaded media'}</p>
                      </div>
                    )}
                  </article>
                )
              })
            ) : (
              <p className="text-[#66746f]">No associated media files found.</p>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
