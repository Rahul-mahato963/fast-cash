import { Header } from '../components/Header'
import { AuthForm } from '../components/AuthForms'
import { getCurrentUser } from '../lib/payload'

export default async function RegisterPage() {
  const { payloadConfig, user } = await getCurrentUser()

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
        <div className="mx-auto w-full max-w-xl">
          <p className="kicker mb-2">Applicant onboarding</p>
          <h1 className="mb-3 text-3xl font-black text-[#172033]">Create your loan profile</h1>
          <p className="mb-6 text-[#66746f]">After signup, you will complete KYC before applying for a loan.</p>
          <AuthForm mode="register" />
        </div>
      </main>
    </div>
  )
}

