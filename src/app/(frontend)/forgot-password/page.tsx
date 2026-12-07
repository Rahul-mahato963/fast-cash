import { Header } from '../components/Header'
import { ForgotPasswordForm } from '../components/PasswordResetForms'
import { getCurrentUser } from '../lib/payload'

export default async function ForgotPasswordPage() {
  const { payloadConfig, user } = await getCurrentUser()

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
        <div className="mx-auto w-full max-w-md">
          <p className="kicker mb-2">Account access</p>
          <h1 className="mb-3 text-3xl font-black text-[#172033]">Reset your password</h1>
          <p className="mb-6 text-[#66746f]">
            Enter your registered applicant email and we will send a secure reset link.
          </p>
          <ForgotPasswordForm />
          <p className="mt-5 text-center text-sm text-[#66746f]">
            Remembered it? <a className="font-extrabold text-[#145c54]" href="/login">Login</a>
          </p>
        </div>
      </main>
    </div>
  )
}
