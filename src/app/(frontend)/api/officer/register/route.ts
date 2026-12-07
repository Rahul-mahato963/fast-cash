import { NextResponse, type NextRequest } from 'next/server'

import { getPayloadClient } from '../../../lib/payload'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  const firstName = typeof body?.firstName === 'string' ? body.firstName.trim() : ''
  const lastName = typeof body?.lastName === 'string' ? body.lastName.trim() : ''
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : ''
  const officerToken = typeof body?.officerToken === 'string' ? body.officerToken.trim() : ''

  if (!email || !password || !firstName || !lastName) {
    return NextResponse.json({ error: 'First name, last name, email, and password are required.' }, { status: 400 })
  }

  const { payload } = await getPayloadClient()
  const officerTokens = await payload.find({
    collection: 'officer-tokens',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    sort: '-updatedAt',
  })
  const adminOfficerToken = officerTokens.docs[0]?.token?.trim() || ''
  const configuredOfficerToken = adminOfficerToken || process.env.OFFICER_REGISTRATION_TOKEN?.trim() || ''

  if (!configuredOfficerToken) {
    return NextResponse.json({ error: 'Officer registration is not configured.' }, { status: 503 })
  }

  if (!officerToken || officerToken !== configuredOfficerToken) {
    return NextResponse.json({ error: 'Invalid officer registration token.' }, { status: 403 })
  }

  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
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

  if (existingUsers.docs.length) {
    return NextResponse.json({ error: 'An account already exists with this email. Please login.' }, { status: 409 })
  }

  await payload.create({
    collection: 'users',
    context: {
      allowOfficerRegistration: true,
    },
    data: {
      email,
      firstName,
      kycStatus: 'notStarted',
      lastName,
      password,
      phone,
      role: 'loanOfficer',
    },
    overrideAccess: true,
  })

  return NextResponse.json({ ok: true })
}
