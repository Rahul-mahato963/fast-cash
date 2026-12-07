import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'

import { getPayloadClient } from '../../lib/payload'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const firstName = typeof body?.firstName === 'string' ? body.firstName.trim() : ''
  const lastName = typeof body?.lastName === 'string' ? body.lastName.trim() : ''
  const setupToken = typeof body?.setupToken === 'string' ? body.setupToken : ''

  const configuredToken = process.env.ADMIN_SETUP_TOKEN || ''
  if (!configuredToken) {
    return NextResponse.json({ error: 'Admin setup is not configured.' }, { status: 503 })
  }

  const submittedBytes = Buffer.from(setupToken)
  const configuredBytes = Buffer.from(configuredToken)
  if (
    submittedBytes.length !== configuredBytes.length ||
    !timingSafeEqual(submittedBytes, configuredBytes)
  ) {
    return NextResponse.json({ error: 'Invalid admin setup token.' }, { status: 403 })
  }

  if (!email || !password || !firstName || !lastName) {
    return NextResponse.json({ error: 'All fields are required.' }, { status: 400 })
  }

  if (!email.endsWith('@gmail.com')) {
    return NextResponse.json({ error: 'Please use a Gmail address.' }, { status: 400 })
  }

  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
  }

  const { payload } = await getPayloadClient()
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
    return NextResponse.json({ error: 'Admin already exists. Login at /admin.' }, { status: 403 })
  }

  const existingUsers = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      email: {
        equals: email,
      },
    },
  })

  const existingUser = existingUsers.docs[0]

  if (existingUser) {
    await payload.update({
      collection: 'users',
      context: {
        allowAdminSetup: true,
      },
      data: {
        firstName,
        kycStatus: existingUser.kycStatus || 'notStarted',
        lastName,
        password,
        role: 'admin',
      },
      id: existingUser.id,
      overrideAccess: true,
    })
  } else {
    await payload.create({
      collection: 'users',
      context: {
        allowAdminSetup: true,
      },
      data: {
        email,
        firstName,
        kycStatus: 'notStarted',
        lastName,
        password,
        role: 'admin',
      },
      overrideAccess: true,
    })
  }

  return NextResponse.json({ ok: true })
}
