import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import config from '@/payload.config'

export const getPayloadClient = async () => {
  const payloadConfig = await config
  const payload = await getPayload({ config: payloadConfig })

  return { payload, payloadConfig }
}

export const getCurrentUser = async () => {
  const headers = await getHeaders()
  const { payload, payloadConfig } = await getPayloadClient()
  const { user } = await payload.auth({ headers })

  return { payload, payloadConfig, user }
}

export const requireUser = async () => {
  const context = await getCurrentUser()

  if (!context.user) {
    redirect('/login')
  }

  return { ...context, user: context.user }
}

export const hasCompletedKyc = (user?: { kycStatus?: string | null } | null) =>
  user?.kycStatus === 'submitted' || user?.kycStatus === 'verified'

