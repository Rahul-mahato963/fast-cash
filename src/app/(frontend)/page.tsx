import { redirect } from 'next/navigation'

import { getCurrentUser } from './lib/payload'

export default async function HomePage() {
  const { user } = await getCurrentUser()

  if (!user) {
    redirect('/login')
  }

  redirect(user.role === 'admin' || user.role === 'loanOfficer' ? '/officer' : '/dashboard')
}
