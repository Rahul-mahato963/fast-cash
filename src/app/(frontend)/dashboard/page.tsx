import type { LoanApplication, Repayment } from '@/payload-types'
import { calculateRepaymentPenalty } from '@/lib/repaymentPenalty'

import { Header } from '../components/Header'
import { PageTitle } from '../components/PageTitle'
import { PwaInstallButton } from '../components/PwaInstallButton'
import { formatCurrency, formatDate, startCase } from '../lib/format'
import { hasCompletedKyc, requireUser } from '../lib/payload'

export default async function DashboardPage() {
  const { payload, payloadConfig, user } = await requireUser()

  const [applications, repayments] = await Promise.all([
    payload
      .find({
        collection: 'loan-applications',
        depth: 1,
        limit: 5,
        overrideAccess: false,
        sort: '-createdAt',
        user,
      })
      .then((result) => result.docs as LoanApplication[]),
    payload
      .find({
        collection: 'repayments',
        depth: 1,
        limit: 5,
        overrideAccess: false,
        sort: 'dueDate',
        user,
      })
      .then((result) => result.docs as Repayment[]),
  ])

  const activeApplications = applications.filter((application) => !['closed', 'rejected'].includes(application.status))
  const requested = applications.reduce((total, application) => total + application.amountRequested, 0)
  const nextRepayment = repayments.find((repayment) => repayment.status !== 'paid')

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell py-8">
        <PageTitle
          actions={
            <>
            <a className="btn-primary" href="/repayments" style={{ backgroundColor: '#bd0505' }}>
  Pay
</a>
              <a className="btn-ghost" href="/kyc">KYC</a>
              <a className="btn-primary" href={hasCompletedKyc(user) ? '/apply' : '/kyc'}>Apply</a>
            </>
          }
          eyebrow="Applicant dashboard"
          subtitle="Your loan files and repayment schedule in one workspace."
          title={`Hello, ${user.firstName}`} 
        />
        <PwaInstallButton variant="suggestion" />




        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['Active loans', activeApplications.length, 'Files currently in progress'],
            ['Requested value', formatCurrency(requested), 'Across all applications'],
            ['KYC status', startCase(user.kycStatus), 'Profile review state'],
            ['Next due', nextRepayment ? formatCurrency(nextRepayment.totalAmountDue ?? nextRepayment.amountDue + calculateRepaymentPenalty(nextRepayment.dueDate, nextRepayment.status)) : 'None', nextRepayment ? formatDate(nextRepayment.dueDate) : 'No repayment scheduled'],
          ].map(([label, value, note]) => (
            <article className="card p-5" key={label}>
              <span className="text-sm font-bold uppercase tracking-[0.08em] text-[#738079]">{label}</span>
              <strong className="mt-3 block text-2xl font-black text-[#172033]">{value}</strong>
              <p className="mt-1 text-sm text-[#66746f]">{note}</p>
            </article>
          ))}
        </section>


 

        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="card overflow-hidden">
            <div className="border-b border-[#e4e7df] p-5">
              <h2 className="text-xl font-black text-[#172033]">Recent applications</h2>
            </div>
            <div className="divide-y divide-[#e4e7df]">
              {applications.length ? applications.map((application) => (
                <div className="grid gap-2 p-5 sm:grid-cols-[1fr_auto] sm:items-center" key={application.id}>
                  <div>
                    <strong className="text-[#172033]">{application.applicationNumber || `Application ${application.id}`}</strong>
                    <p className="text-sm text-[#66746f]">{startCase(application.loanType)} loan · {formatCurrency(application.amountRequested)} · {application.tenureDays} days</p>
                  </div>
                  <span className="w-fit rounded-full bg-[#eef3eb] px-3 py-1 text-xs font-black uppercase tracking-[0.08em] text-[#145c54]">
                    {startCase(application.status)}
                  </span>
                </div>
              )) : <p className="p-5 text-[#66746f]">No applications yet.</p>}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="text-xl font-black text-[#172033]">KYC status</h2>
            <div className="mt-5 rounded-lg border border-[#d9ded6] bg-[#fdfbf5] p-5">
              <span className="mono text-sm font-black uppercase tracking-[0.12em] text-[#145c54]">{user.kycStatus}</span>
              <p className="mt-2 text-[#66746f]">
                {hasCompletedKyc(user)
                  ? 'Your profile can open loan applications.'
                  : 'Complete KYC before submitting a loan application.'}
              </p>
            </div>
            <a className="btn-secondary mt-5 w-full" href="/kyc">Review KYC</a>
          </div>
        </section>



      </main>
    </div>
  )
}

