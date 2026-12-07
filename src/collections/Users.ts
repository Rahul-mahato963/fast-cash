import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type PayloadRequest,
  type Where,
} from 'payload'

import type { LoanApplication, Media, Repayment, User } from '../payload-types'

const getRelationshipId = (value: unknown) =>
  typeof value === 'object' && value && 'id' in value ? value.id : value

const addMediaId = (mediaIds: Set<number | string>, media: unknown) => {
  const mediaId = getRelationshipId(media)

  if (typeof mediaId === 'number' || typeof mediaId === 'string') {
    mediaIds.add(mediaId)
  }
}

const findAllDocs = async <Doc>({
  collection,
  req,
  where,
}: {
  collection: 'loan-applications' | 'media' | 'repayments'
  req: PayloadRequest
  where: Where
}) => {
  const docs: Doc[] = []
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection,
      depth: 0,
      limit: 100,
      overrideAccess: true,
      page,
      pagination: true,
      user: req.user,
      where,
    })

    docs.push(...(result.docs as Doc[]))

    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

const collectUserMediaIds = (mediaIds: Set<number | string>, user: User) => {
  addMediaId(mediaIds, user.kyc?.panCard)
  addMediaId(mediaIds, user.kyc?.aadhaarCard)
}

const collectApplicationMediaIds = (
  mediaIds: Set<number | string>,
  application: LoanApplication,
) => {
  addMediaId(mediaIds, application.disbursementDetails?.passbookDetailsPage)
  application.userPhotos?.forEach((photo) => addMediaId(mediaIds, photo.photo))
}

const collectRepaymentMediaIds = (mediaIds: Set<number | string>, repayment: Repayment) => {
  addMediaId(mediaIds, repayment.paymentSuccessScreenshot)
}

type ApplicantDeleteCleanup = {
  mediaIds: Array<number | string>
}

const applicantDeleteCleanupById = new Map<string, ApplicantDeleteCleanup>()

const getApplicantCleanupContextKey = (applicantId: number | string) =>
  `applicantDeleteCleanup:${applicantId}`

const prepareDeletedApplicantCleanup = async ({
  id,
  req,
}: {
  id: number | string
  req: PayloadRequest
}) => {
  const doc = await req.payload.findByID({
    collection: 'users',
    depth: 0,
    id,
    overrideAccess: true,
    user: req.user,
  })

  if (doc.role !== 'applicant') return

  const applicantId = doc.id
  const mediaIds = new Set<number | string>()

  collectUserMediaIds(mediaIds, doc)

  const applications = await findAllDocs<LoanApplication>({
    collection: 'loan-applications',
    req,
    where: {
      applicant: {
        equals: applicantId,
      },
    },
  })
  const applicationIds = applications.map((application) => application.id)

  applications.forEach((application) => collectApplicationMediaIds(mediaIds, application))

  const repayments = applicationIds.length
    ? await findAllDocs<Repayment>({
        collection: 'repayments',
        req,
        where: {
          application: {
            in: applicationIds,
          },
        },
      })
    : []

  repayments.forEach((repayment) => collectRepaymentMediaIds(mediaIds, repayment))

  const uploadedMedia = await findAllDocs<Media>({
    collection: 'media',
    req,
    where: {
      uploadedBy: {
        equals: applicantId,
      },
    },
  })

  uploadedMedia.forEach((media) => addMediaId(mediaIds, media.id))

  if (applicationIds.length) {
    await req.payload.delete({
      collection: 'repayments',
      overrideAccess: true,
      user: req.user,
      where: {
        application: {
          in: applicationIds,
        },
      },
    })

    await req.payload.delete({
      collection: 'loan-applications',
      overrideAccess: true,
      user: req.user,
      where: {
        id: {
          in: applicationIds,
        },
      },
    })
  }

  const cleanup: ApplicantDeleteCleanup = {
    mediaIds: [...mediaIds],
  }
  req.context[getApplicantCleanupContextKey(applicantId)] = cleanup
  applicantDeleteCleanupById.set(String(applicantId), cleanup)
}

const deletePreparedApplicantMedia = async ({ doc, req }: { doc: User; req: PayloadRequest }) => {
  if (doc.role !== 'applicant') return

  const cleanupFromContext = req.context[getApplicantCleanupContextKey(doc.id)] as
    | ApplicantDeleteCleanup
    | undefined
  const cleanup = cleanupFromContext || applicantDeleteCleanupById.get(String(doc.id))
  const mediaIds = cleanup?.mediaIds || []

  applicantDeleteCleanupById.delete(String(doc.id))

  if (mediaIds.length) {
    const { payload, user } = req

    setImmediate(() => {
      void payload
        .delete({
          collection: 'media',
          overrideAccess: true,
          user,
          where: {
            id: {
              in: mediaIds,
            },
          },
        })
        .catch((error) => {
          payload.logger.error(
            { err: error, applicantId: doc.id },
            'Failed to delete applicant media after user deletion.',
          )
        })
    })
  }
}

const getSiteUrl = (req?: { headers?: Headers }) => {
  const configuredUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.PAYLOAD_PUBLIC_SERVER_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    req?.headers?.get('origin') ||
    'http://localhost:3000'

  const withProtocol = configuredUrl.startsWith('http') ? configuredUrl : `https://${configuredUrl}`
  return withProtocol.replace(/\/$/, '')
}

const enforceUserRulesBeforeChange: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const isFirstAdminRegistration =
    operation === 'create' && req.url?.includes('/api/users/first-register')
  const isAdminSetup = req.context.allowAdminSetup === true
  const isOfficerRegistration = req.context.allowOfficerRegistration === true

  if (isFirstAdminRegistration) {
    data.firstName ||= 'Admin'
    data.lastName ||= 'User'
    data.kycStatus ||= 'notStarted'
    data.role = 'admin'
  }

  if (isOfficerRegistration) {
    data.role = 'loanOfficer'
    data.kycStatus ||= 'notStarted'
  }

  if (
    operation === 'create' &&
    !isFirstAdminRegistration &&
    !isAdminSetup &&
    !isOfficerRegistration &&
    req.user?.role !== 'admin'
  ) {
    data.role = 'applicant'
    data.kycStatus ||= 'notStarted'
  }

  const nextRole = data.role || originalDoc?.role

  if ((operation === 'create' || operation === 'update') && nextRole === 'admin') {
    const existingAdmins = await req.payload.find({
      collection: 'users',
      depth: 0,
      limit: 2,
      overrideAccess: true,
      pagination: false,
      where: {
        role: {
          equals: 'admin',
        },
      },
    })
    const otherAdmin = existingAdmins.docs.find((admin) => String(admin.id) !== String(originalDoc?.id))

    if (otherAdmin) {
      throw new APIError('Only one admin account is allowed. Delete the current admin before creating another.', 400)
    }
  }

  if (operation === 'update' && req.user?.role === 'applicant') {
    const isKycLocked =
      originalDoc?.kycStatus === 'submitted' || originalDoc?.kycStatus === 'verified'
    const isUpdatingKycProfile =
      Boolean(data.kyc) ||
      Boolean(data.kycStatus) ||
      Boolean(data.address) ||
      data.dateOfBirth !== undefined ||
      data.phone !== undefined

    if (isKycLocked && isUpdatingKycProfile) {
      throw new APIError(
        originalDoc?.kycStatus === 'verified'
          ? 'Your KYC is already verified.'
          : 'Your KYC is already submitted and waiting for admin verification.',
        400,
      )
    }

    const allowedStatuses = ['notStarted', 'submitted']
    if (data.kyc && !data.kyc.submittedAt) {
      data.kyc.submittedAt = new Date().toISOString()
    }
    if (!allowedStatuses.includes(data.kycStatus)) {
      data.kycStatus = originalDoc?.kycStatus || 'notStarted'
    }
  }

  if (data.kycStatus === 'submitted' || data.kycStatus === 'verified') {
    const panCard = data.kyc?.panCard || originalDoc?.kyc?.panCard
    const aadhaarCard = data.kyc?.aadhaarCard || originalDoc?.kyc?.aadhaarCard
    const emergencyContacts =
      data.kyc?.emergencyContacts || originalDoc?.kyc?.emergencyContacts || []
    const isUpdatingMovedKycData =
      Boolean(data.kyc?.emergencyContacts) ||
      data.kycStatus !== originalDoc?.kycStatus

    if (!panCard || !aadhaarCard) {
      throw new APIError('Aadhaar card and PAN card images are required for KYC.', 400)
    }

    if (
      isUpdatingMovedKycData &&
      (emergencyContacts.length < 3||
        emergencyContacts.some(
          (contact: { name?: string; phone?: string; relation?: string }) =>
            !contact.name || !contact.phone || !contact.relation,
        ))
    ) {
      throw new APIError('Please add at least 3 complete emergency contacts for KYC.', 400)
    }
  }

  return data
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    forgotPassword: {
      generateEmailHTML: (args) => {
        const resetUrl = `${getSiteUrl(args?.req)}/reset-password?token=${encodeURIComponent(args?.token || '')}`

        return `
          <p>Hello,</p>
          <p>You requested a password reset for your Fast Cash applicant account.</p>
          <p><a href="${resetUrl}">Set a new password</a></p>
          <p>If you did not request this, you can ignore this email.</p>
        `
      },
      generateEmailSubject: () => 'Reset your Fast Cash password',
    },
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'role', 'phone', 'firstName', 'lastName', 'kycStatus'],
  },
  access: {
    admin: ({ req: { user } }) => user?.role === 'admin',
    read: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return { id: { equals: user.id } }
    },
    create: () => true,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin') return true
      return { id: { equals: user.id } }
    },
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeDelete: [prepareDeletedApplicantCleanup],
    beforeChange: [enforceUserRulesBeforeChange],
    afterDelete: [deletePreparedApplicantMedia],
  },
  fields: [
    { name: 'firstName', type: 'text', required: true },
    { name: 'lastName', type: 'text', required: true },
    { name: 'phone', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'applicant',
      options: [
        { label: 'Applicant', value: 'applicant' },
        { label: 'Loan Officer', value: 'loanOfficer' },
        { label: 'Admin', value: 'admin' },
        
      ],
      access: { update: ({ req: { user } }) => user?.role === 'admin' },
    },
    { name: 'dateOfBirth', type: 'date' },
    {
      name: 'kycStatus',
      type: 'select',
      label: 'Status',
      required: true,
      defaultValue: 'notStarted',
      options: [
        { label: 'Not Started', value: 'notStarted' },
        { label: 'Submitted', value: 'submitted' },
        { label: 'Verified', value: 'verified' },
        { label: 'Rejected', value: 'rejected' },
      ],
    },
    {
      name: 'kyc',
      type: 'group',
      fields: [
        {
          name: 'panCard',
          type: 'relationship',
          relationTo: 'media',
          label: 'PAN card image',
        },
        {
          name: 'aadhaarCard',
          type: 'relationship',
          relationTo: 'media',
          label: 'Aadhaar card image',
        },
        {
          name: 'emergencyContacts',
          type: 'array',
          minRows: 3,
          admin: {
            description: 'Add at least 3 emergency contacts.',
          },
          fields: [
            { name: 'name', type: 'text', required: true },
            { name: 'relation', type: 'text', required: true },
            { name: 'phone', type: 'text', required: true },
          ],
        },
        { name: 'submittedAt', type: 'date', admin: { readOnly: true } },
      ],
    },
    {
      name: 'address',
      type: 'group',
      fields: [
        { name: 'line1', type: 'text' },
        { name: 'line2', type: 'text' },
        { name: 'city', type: 'text' },
        { name: 'state', type: 'text' },
        { name: 'postalCode', type: 'text' },
        { name: 'country', type: 'text' },
      ],
    },
  ],
}
