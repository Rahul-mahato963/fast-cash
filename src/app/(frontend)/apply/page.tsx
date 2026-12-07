import { redirect } from 'next/navigation'
import type { LoanApplication } from '@/payload-types'
import { hasLoanApplicationBeenSettled } from '@/lib/loanEligibility'

import { Header } from '../components/Header'
import { LoanApplicationForm } from '../components/LoanApplicationForm'
import { PageTitle } from '../components/PageTitle'
import { hasCompletedKyc, requireUser } from '../lib/payload'

export default async function ApplyPage() {
  const { payload, payloadConfig, user } = await requireUser()

  if (!hasCompletedKyc(user)) {
    redirect('/kyc')
  }

  const applicantApplications = await payload.find({
    collection: 'loan-applications',
    depth: 0,
    limit: 1,
    overrideAccess: false,
    sort: '-createdAt',
    user,
    where: {
      and: [
        {
          applicant: {
            equals: user.id,
          },
        },
      ],
    },
  })
  const applicantApplicationDocs = applicantApplications.docs as LoanApplication[]
  const latestApplication = applicantApplicationDocs[0]
  const previousApplicationSettled = latestApplication
    ? await hasLoanApplicationBeenSettled({
        applicationId: latestApplication.id,
        applicationStatus: latestApplication.status,
        payload,
        user,
      })
    : true
  const waitRequired = Boolean(latestApplication && !previousApplicationSettled)

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell py-8">
        <PageTitle
          actions={<a className="btn-ghost" href="/dashboard">Dashboard</a>}
          eyebrow="Loan application"
          subtitle="Submit a complete loan file for officer review. Your verified profile is attached automatically."
          title="Apply for a loan"
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          {waitRequired ? (
            <section className="card grid h-fit gap-4 p-5 sm:p-7">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.08em] text-[#b42318]">
                  Next application locked
                </p>
                <h2 className="mt-2 text-2xl font-black text-[#172033]">
                  You can apply again after your previous loan repayment is marked paid.
                </h2>
              </div>
              <p className="text-[#66746f]">
                Once the latest repayment is marked paid, the new loan application opens immediately.
              </p>
              <a className="btn-primary w-fit" href="/dashboard">Go to dashboard</a>
            </section>
          ) : (
            <LoanApplicationForm />
          )}
          <aside className="soft-card h-fit p-5">
            <h2 className="text-lg font-black text-[#172033]">Before you submit</h2>
            <ul className="mt-4 grid gap-3 pl-5 text-sm text-[#66746f]">
              <li>KYC must be submitted or verified.</li>
              <li>After the latest repayment is marked paid, the next application opens immediately.</li>
              <li>Choose the loan amount that matches your requirement.</li>
              <li>Old loan applications stay saved for review and history.</li>
              <li>Officers can set the final interest rate in Payload Admin.</li>
            </ul>
          </aside>
        </div>
      </main>
    </div>
  )
}

