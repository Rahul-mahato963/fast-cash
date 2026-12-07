import Link from 'next/link'

import type { LoanApplication, Repayment, User } from '@/payload-types'
import { calculateRepaymentPenalty } from '@/lib/repaymentPenalty'

import { Header } from '../components/Header'
import { LogoutButton } from '../components/LogoutButton'
import { formatCurrency, formatDate, startCase } from '../lib/format'
import { getCurrentUser } from '../lib/payload'
import { OfficerAuthForms } from './components/OfficerAuthForms'

type OfficerPageProps = {
  searchParams?: Promise<{
    repayments?: string
    status?: string
  }>
}

const fullName = (user: User) => `${user.firstName} ${user.lastName}`.trim()

const getApplicantId = (application: LoanApplication) => {
  if (!application.applicant) return null
  return typeof application.applicant === 'object' ? application.applicant.id : application.applicant
}

const getApplicationId = (repayment: Repayment) =>
  typeof repayment.application === 'object' ? repayment.application.id : repayment.application

const canReviewApplicants = (role?: string | null) => role === 'admin' || role === 'loanOfficer'

const sortByDueDate = (a: Repayment, b: Repayment) =>
  new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()

const getDueDateTime = (repayment?: Repayment) =>
  repayment ? new Date(repayment.dueDate).getTime() : Number.POSITIVE_INFINITY

export default async function OfficerPage({ searchParams }: OfficerPageProps) {
  const params = await searchParams
  const statusFilter = params?.status === 'notStarted' ? 'notStarted' : undefined
  const repaymentFilter = params?.repayments === 'paid' ? 'paid' : undefined
  const { payload, payloadConfig, user } = await getCurrentUser()

  if (!canReviewApplicants(user?.role)) {
    return (
      <div className="app-bg">
        <Header adminPath={payloadConfig.routes.admin} user={user} />
        <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
          <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <section>
              <p className="kicker mb-2">Officer workspace</p>
              <h1 className="text-3xl font-black text-[#172033] sm:text-4xl">
                Review applicants, loan files, repayments, and media.
              </h1>
              <p className="mt-4 text-[#5d6d67]">
                Create a loan officer account with an admin invite token, or login with an existing
                officer account to open the applicant review dashboard.
              </p>
              {user ? (
                <div className="mt-5 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-4 text-sm font-semibold text-[#4b5b55]">
                  You are currently signed in as {user.email}. Logout first if you want to use a
                  different officer account.
                  <div className="mt-3">
                    <LogoutButton />
                  </div>
                </div>
              ) : null}
            </section>
            <OfficerAuthForms />
          </div>
        </main>
      </div>
    )
  }

  const [applicants, applications, repayments] = await Promise.all([
    payload
      .find({
        collection: 'users',
        depth: 1,
        limit: 200,
        overrideAccess: false,
        sort: '-createdAt',
        user,
        where: {
          kycStatus: statusFilter
            ? {
                equals: statusFilter,
              }
            : {
                not_equals: 'notStarted',
              },
          role: {
            equals: 'applicant',
          },
        },
      })
      .then((result) => result.docs as User[]),
    payload
      .find({
        collection: 'loan-applications',
        depth: 2,
        limit: 500,
        overrideAccess: false,
        sort: '-createdAt',
        user,
      })
      .then((result) => result.docs as LoanApplication[]),
    payload
      .find({
        collection: 'repayments',
        depth: 1,
        limit: 1000,
        overrideAccess: false,
        sort: 'dueDate',
        user,
      })
      .then((result) => result.docs as Repayment[]),
  ])

  const applicationsByApplicant = applications.reduce<Map<number, LoanApplication[]>>((map, application) => {
    const applicantId = getApplicantId(application)
    if (!applicantId) return map

    const nextApplications = map.get(applicantId) || []
    nextApplications.push(application)
    map.set(applicantId, nextApplications)
    return map
  }, new Map())

  const repaymentsByApplication = repayments.reduce<Map<number, Repayment[]>>((map, repayment) => {
    const applicationId = getApplicationId(repayment)
    const nextRepayments = map.get(applicationId) || []
    nextRepayments.push(repayment)
    map.set(applicationId, nextRepayments)
    return map
  }, new Map())

  const applicantRows = applicants
    .map((applicant) => {
      const applicantApplications = applicationsByApplicant.get(applicant.id) || []
      const latestApplication = applicantApplications[0]
      const applicantRepayments = applicantApplications.flatMap(
        (application) => repaymentsByApplication.get(application.id) || [],
      )
      const unpaidRepayments = applicantRepayments
        .filter((repayment) => repayment.status !== 'paid')
        .sort(sortByDueDate)
      const nextDueRepayment = unpaidRepayments[0]

      return {
        applicant,
        applicantApplications,
        applicantRepayments,
        latestApplication,
        nextDueRepayment,
        unpaidRepayments,
      }
    })
    .filter(({ unpaidRepayments }) => {
      if (statusFilter === 'notStarted') return true
      if (repaymentFilter === 'paid') return unpaidRepayments.length === 0
      return unpaidRepayments.length > 0
    })
    .sort(
      (a, b) =>
        getDueDateTime(a.nextDueRepayment) - getDueDateTime(b.nextDueRepayment) ||
        new Date(b.applicant.createdAt).getTime() - new Date(a.applicant.createdAt).getTime(),
    )

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="mx-auto w-[calc(100%_-_32px)] max-w-[1420px]  max-sm:w-[calc(100%_-_20px)] max-sm:max-w-[560px]">
        {/* <PageTitle
          eyebrow="Officer dashboard"
          subtitle="Column view of every applicant with linked loan files and repayment state."
          title="Applicant Review"
        />

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['Applicants', applicants.length, 'Visible applicant profiles'],
            ['Applications', applications.length, 'Loan files submitted'],
            ['Requested value', formatCurrency(totalRequested), 'Across all loan files'],
            ['Pending repayments', pendingRepayments.length, 'Installments not marked paid'],
          ].map(([label, value, note]) => (
            <article className="card p-5" key={label}>
              <span className="text-sm font-bold uppercase tracking-[0.08em] text-[#738079]">{label}</span>
              <strong className="mt-3 block text-2xl font-black text-[#172033]">{value}</strong>
              <p className="mt-1 text-sm text-[#66746f]">{note}</p>
            </article>
          ))}
        </section> */}

        <section className="card mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-collapse text-left">
              <thead className="bg-[#f7f5ef]">
                <tr className="border-b border-[#e4e7df] text-xs font-black uppercase tracking-[0.08em] text-green-900">
                  <th className="p-4">Applicant</th>
                  <th className="p-4">Contact</th>
                  <th className="p-4">KYC</th>
                  <th className="p-4">Applications</th>
                  <th className="p-4">Latest loan</th>
                  <th className="p-4">Repayments</th>
                  <th className="p-4">Next due date</th>
                  <th className="w-[230px] p-4 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e7df]">
                {applicantRows.length ? (
                  applicantRows.map(({ applicant, applicantApplications, applicantRepayments, latestApplication, nextDueRepayment, unpaidRepayments }) => {
                    return (
                      <tr key={applicant.id}>
                        <td className="p-4">
                          <Link className="font-black text-[#145c54]" href={`/officer/applicants/${applicant.id}`}>
                            {fullName(applicant)}
                          </Link>
                          <p className="text-xs font-semibold text-[#66746f]">Joined {formatDate(applicant.createdAt)}</p>
                        </td>
                        <td className="p-4 text-sm text-[#4b5b55]">
                          <strong className="block text-[#172033]">{applicant.email}</strong>
                          <span>{applicant.phone || 'No phone'}</span>
                        </td>
                        <td className="p-4">
                          <span className="rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                            {startCase(applicant.kycStatus)}
                          </span>
                        </td>
                        <td className="p-4 mono font-black text-[#172033]">{applicantApplications.length}</td>
                        <td className="p-4 text-sm text-[#4b5b55]">
                          {latestApplication ? (
                            <>
                              <strong className="block text-[#172033]">
                                {latestApplication.applicationNumber || `Application ${latestApplication.id}`}
                              </strong>
                              {startCase(latestApplication.loanType)} - {formatCurrency(latestApplication.amountRequested)}
                            </>
                          ) : (
                            'No loan file'
                          )}
                        </td>
                        <td className="p-4 text-sm text-[#4b5b55]">
                          <strong className="block text-[#172033]">{applicantRepayments.length} scheduled</strong>
                          {unpaidRepayments.length} pending
                        </td>
                        <td className="p-4 text-sm text-[#4b5b55]">
                          {nextDueRepayment ? (
                            <>
                              <strong className="block text-[#172033]">
                                {formatDate(nextDueRepayment.dueDate)}
                              </strong>
                              <span className="mt-1 block font-semibold text-[#172033]">
                                {formatCurrency(
                                  nextDueRepayment.totalAmountDue ??
                                    nextDueRepayment.amountDue +
                                      calculateRepaymentPenalty(nextDueRepayment.dueDate, nextDueRepayment.status),
                                )}
                                {' due'}
                              </span>
                            </>
                          ) : applicantRepayments.length ? (
                            'No pending dues'
                          ) : (
                            'No repayment schedule'
                          )}
                        </td>
                        <td className="w-[230px] p-4 text-right">
                          <div className="flex flex-col justify-end gap-2 xl:flex-row xl:items-center">
                            <Link
                              className="btn-secondary min-h-0 min-w-[96px] whitespace-nowrap px-3 py-2 text-sm"
                              href={`/officer/applicants/${applicant.id}`}
                            >
                              View file
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td className="p-5 text-[#66746f]" colSpan={8}>
                      {statusFilter === 'notStarted'
                        ? 'No not started applicants found.'
                        : repaymentFilter === 'paid'
                          ? 'No paid applicants found.'
                          : 'No applicants with pending repayments found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}
