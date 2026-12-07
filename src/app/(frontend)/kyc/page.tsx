import { Header } from '../components/Header'
import { KycForm } from '../components/KycForm'
import { PageTitle } from '../components/PageTitle'
import { requireUser } from '../lib/payload'

export default async function KycPage() {
  const { payloadConfig, user } = await requireUser()

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell py-8">
        <PageTitle
          // actions={<a className="btn-ghost" href="/dashboard">Dashboard</a>}
          eyebrow="Identity verification"
          subtitle="Complete your profile once."
          title="KYC profile"
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <KycForm user={user} />
          <aside className="soft-card order-first h-fit p-5 lg:order-none">
            <h2 className="text-lg font-black text-[#172033]">Current status</h2>
            <span className="mt-4 inline-flex rounded-full bg-[#e9f3ee] px-3 py-1 text-sm font-black uppercase tracking-[0.08em] text-[#145c54]">
              {user.kycStatus}
            </span>
            
          </aside>
        </div>
      </main>
    </div>
  )
}

