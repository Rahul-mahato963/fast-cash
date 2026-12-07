import { NextResponse, type NextRequest } from 'next/server'

import type { LoanApplication } from '@/payload-types'

import { getCurrentUser } from '../../../../../lib/payload'

type RouteContext = {
  params: Promise<{
    id: string
  }>
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const { id } = await params
  const applicationId = Number(id)

  if (!Number.isFinite(applicationId)) {
    return NextResponse.json({ error: 'Invalid application id.' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  const note = typeof body?.note === 'string' ? body.note.trim() : ''

  if (!note) {
    return NextResponse.json({ error: 'Enter data before saving.' }, { status: 400 })
  }

  const { payload, user } = await getCurrentUser()

  if (user?.role !== 'loanOfficer') {
    return NextResponse.json({ error: 'Only loan officers can add this data.' }, { status: 403 })
  }

  let application: LoanApplication

  try {
    application = (await payload.findByID({
      collection: 'loan-applications',
      depth: 0,
      id: applicationId,
      overrideAccess: false,
      user,
    })) as LoanApplication
  } catch {
    return NextResponse.json({ error: 'Loan application not found.' }, { status: 404 })
  }

  const nextNote = {
    addedBy: user.id,
    date: new Date().toISOString(),
    note,
  }

  await payload.update({
    collection: 'loan-applications',
    data: {
      reviewNotes: [...(application.reviewNotes || []), nextNote],
    },
    id: application.id,
    overrideAccess: false,
    user,
  })

  return NextResponse.json({ note: nextNote })
}
