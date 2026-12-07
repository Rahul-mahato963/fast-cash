import { redirect } from 'next/navigation'

import { AdminSetupForm } from '../components/AdminSetupForm'
import { Header } from '../components/Header'
import { getCurrentUser } from '../lib/payload'

export default async function AdminSetupPage() {
  const { payload, payloadConfig, user } = await getCurrentUser()

  const existingAdmins = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      role: {
        equals: 'admin',
      },
    },
  })

  if (existingAdmins.docs.length) {
    redirect('/admin')
  }

  return (
    <div className="app-bg">
      <Header adminPath={payloadConfig.routes.admin} user={user} />
      <main className="page-shell grid min-h-[calc(100vh-72px)] items-center py-10">
        <div className="mx-auto w-full max-w-xl">
          <p className="kicker mb-2">One-time setup</p>
          <h1 className="mb-3 text-3xl font-black text-[#172033]">Create super admin</h1>
          <p className="mb-6 text-[#66746f]">
            Use this only once. If the Gmail already belongs to your applicant account, it will be promoted to admin.
          </p>
          <AdminSetupForm />
        </div>
      </main>
    </div>
  )
}
