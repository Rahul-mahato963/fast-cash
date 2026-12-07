import { Header } from '../components/Header'
import { AuthForm } from '../components/AuthForms'
import { getCurrentUser } from '../lib/payload'

export default async function LoginPage() {
  const { payloadConfig, user } = await getCurrentUser()

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
        <div className="mx-auto w-full max-w-md">
          <p className="kicker mb-2">Welcome back</p>
          <h1 className="mb-3 text-3xl font-black text-[#172033]">Login to Fast Cash</h1>
          <p className="mb-6 text-[#66746f]">Continue your KYC, loan applications, and repayment tracking.</p>
          <AuthForm mode="login" />
          <p className="mt-5 text-center text-sm text-[#66746f]">
            New here? <a className="font-extrabold text-[#145c54]" href="/register">Create an account</a>
          </p>
        </div>
      </main>
    </div>
  )
}

