import { Header } from '../components/Header'
import { ResetPasswordForm } from '../components/PasswordResetForms'
import { getCurrentUser } from '../lib/payload'

type ResetPasswordPageProps = {
  searchParams?: Promise<{
    token?: string
  }>
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { payloadConfig, user } = await getCurrentUser()
  const params = await searchParams
  const token = params?.token || ''

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
        <div className="mx-auto w-full max-w-md">
          <p className="kicker mb-2">Secure reset</p>
          <h1 className="mb-3 text-3xl font-black text-[#172033]">Set a new password</h1>
          <p className="mb-6 text-[#66746f]">
            Choose a new password for your applicant account.
          </p>
          <ResetPasswordForm token={token} />
        </div>
      </main>
    </div>
  )
}
