import type { LoanApplication, Repayment, User } from '@/payload-types'
import type { ServerProps } from 'payload'

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    currency: 'INR',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(value)

export async function AdminDashboardStats({ payload, user }: ServerProps) {
  if (user?.role !== 'admin') return null

  const [applicantsResult, applicationsResult, repaymentsResult] = await Promise.all([
    payload.find({
      collection: 'users',
      depth: 0,
      limit: 200,
      overrideAccess: true,
      where: {
        role: {
          equals: 'applicant',
        },
      },
    }),
    payload.find({
      collection: 'loan-applications',
      depth: 0,
      limit: 1000,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'repayments',
      depth: 0,
      limit: 1000,
      overrideAccess: true,
    }),
  ])

  const applicants = applicantsResult.docs as User[]
  const applications = applicationsResult.docs as LoanApplication[]
  const repayments = repaymentsResult.docs as Repayment[]

  const totalRequested = applications.reduce(
    (total, application) => total + (Number(application.amountRequested) || 0),
    0,
  )
  const pendingRepayments = repayments.filter((repayment) => repayment.status !== 'paid')

  const stats = [
    ['Applicants', applicantsResult.totalDocs || applicants.length, 'Visible applicant profiles'],
    ['Applications', applicationsResult.totalDocs || applications.length, 'Loan files submitted'],
    ['Requested value', formatCurrency(totalRequested), 'Across all loan files'],
    ['Pending repayments', pendingRepayments.length, 'Installments not marked paid'],
  ]

  return (
    <section className="admin-dashboard-stats">
      {stats.map(([label, value, note]) => (
        <article className="card admin-dashboard-stat" key={label}>
          <span className="admin-dashboard-stat__label">{label}</span>
          <strong className="admin-dashboard-stat__value">{value}</strong>
          <p className="admin-dashboard-stat__note">{note}</p>
        </article>
      ))}
    </section>
  )
}
