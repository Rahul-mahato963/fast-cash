import {
  APIError,
  type CollectionAfterReadHook,
  type CollectionConfig,
  type PayloadRequest,
} from 'payload'

import { hasLoanApplicationBeenSettled } from '../lib/loanEligibility'

const getRelationshipId = (value: unknown) =>
  typeof value === 'object' && value && 'id' in value ? value.id : value

const getApplicantPhone = async ({
  applicant,
  req,
}: {
  applicant: unknown
  req: PayloadRequest
}) => {
  if (typeof applicant === 'object' && applicant && 'phone' in applicant) {
    const phone = applicant.phone
    if (typeof phone === 'string' && phone) return phone
  }

  const applicantId = getRelationshipId(applicant)

  if (!applicantId) return undefined

  try {
    const user = await req.payload.findByID({
      collection: 'users',
      depth: 0,
      id: applicantId as number | string,
      overrideAccess: true,
      user: req.user,
    })

    return user.phone || undefined
  } catch {
    return undefined
  }
}

const addApplicantPhoneAfterRead: CollectionAfterReadHook = async ({ doc, req }) => ({
  ...doc,
  applicantPhone:
    doc.applicantPhone ||
    (await getApplicantPhone({
      applicant: doc.applicant,
      req,
    })),
})

const enforceRepeatApplicationRules = async ({
  data,
  operation,
  req,
}: {
  data: { applicant?: unknown }
  operation: string
  req: PayloadRequest
}) => {
  if (operation !== 'create') return data

  const applicantId = getRelationshipId(data.applicant)
  if (!applicantId) return data

  const applicantApplications = await req.payload.find({
    collection: 'loan-applications',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    sort: '-createdAt',
    user: req.user,
    where: {
      and: [
        {
          applicant: {
            equals: applicantId,
          },
        },
      ],
    },
  })

  const latestApplication = applicantApplications.docs[0]

  if (latestApplication) {
    const previousApplicationSettled = await hasLoanApplicationBeenSettled({
      applicationId: latestApplication.id,
      applicationStatus: latestApplication.status,
      payload: req.payload,
      user: req.user,
    })

    if (!previousApplicationSettled) {
      throw new APIError('You can apply again after your previous loan repayment is marked paid.', 400)
    }
  }

  return data
}

export const LoanApplications: CollectionConfig = {
  slug: 'loan-applications',
  defaultSort: '-updatedAt',
  admin: {
    useAsTitle: 'applicationNumber',
    defaultColumns: ['applicationNumber', 'applicant', 'applicantPhone', 'loanType', 'amountRequested', 'status'],
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return { applicant: { equals: user.id } }
    },
    create: ({ req: { user } }) =>
      !!user &&
      (user.role === 'admin' ||
        user.role === 'loanOfficer' ||
        user.kycStatus === 'submitted' ||
        user.kycStatus === 'verified'),
    update: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return {
        applicant: { equals: user.id },
        status: { equals: 'draft' },
      }
    },
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (operation === 'create' && req.user?.role === 'applicant') {
          const applicantPhotos = Array.isArray(data.userPhotos) ? data.userPhotos : []

          if (!applicantPhotos.some((item: { photo?: unknown }) => Boolean(item?.photo))) {
            throw new APIError('Please upload a clear face photo to apply for a new loan.', 400)
          }
        }

        if (operation === 'create' && !data.applicationNumber) {
          data.applicationNumber = `LN-${Date.now().toString().slice(-8)}`
        }
        if (operation === 'create' && req.user) {
          if (req.user.role === 'applicant') {
            data.applicant = req.user.id
            data.status = 'submitted'
          } else if (!data.applicant) {
            data.applicant = req.user.id
          }
        }
        if (operation === 'update' && req.user?.role === 'applicant') {
          const originalApplicant =
            typeof originalDoc?.applicant === 'object'
              ? originalDoc.applicant.id
              : originalDoc?.applicant

          if (data.applicant && String(data.applicant) !== String(originalApplicant)) {
            throw new APIError('You cannot reassign this application.', 403)
          }
        }
        return enforceRepeatApplicationRules({ data, req, operation })
      },
    ],
    afterChange: [
      ({ doc, previousDoc, req }) => {
        if (previousDoc && doc.status !== previousDoc.status) {
          req.payload.logger.info(
            `Application ${doc.applicationNumber} status: ${previousDoc.status} -> ${doc.status}`,
          )
          // req.payload.jobs.queue({ task: 'notifyStatusChange', input: { id: doc.id } })
        }
      },
    ],
    afterRead: [addApplicantPhoneAfterRead],
  },
  fields: [
    { name: 'applicationNumber', type: 'text', unique: true, admin: { readOnly: true } },
    {
      name: 'applicant',
      type: 'relationship',
      relationTo: 'users',
      filterOptions: { role: { equals: 'applicant' } },
    },
    {
      name: 'applicantPhone',
      type: 'text',
      label: 'Applicant Phone',
      virtual: true,
      admin: {
        description: 'Auto-filled from the selected applicant profile.',
        readOnly: true,
      },
    },
    {
      name: 'loanType',
      type: 'select',
      required: true,
      options: [
        { label: 'Personal Loan', value: 'personal' },
        { label: 'Home Loan', value: 'home' },
        { label: 'Auto Loan', value: 'auto' },
        { label: 'Education Loan', value: 'education' },
        { label: 'Business Loan', value: 'business' },
      ],
    },
    { name: 'amountRequested', type: 'number', required: true, min: 0 },
    { name: 'tenureDays', type: 'number', required: true, min: 1 },
    {
      name: 'interestRate',
      type: 'number',
      admin: {
        condition: (data, siblingData, { user }) =>
          user?.role === 'admin' || user?.role === 'loanOfficer',
      },
      access: { update: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer' },
    },
    { name: 'purpose', type: 'textarea', required: true },
    {
      name: 'disbursementDetails',
      type: 'group',
      admin: {
        description: 'Required UPI/payment details and optional bank passbook details for loan disbursement.',
      },
      fields: [
        {
          name: 'paymentApp',
          type: 'select',
          required: true,
          options: [
            { label: 'UPI', value: 'upi' },
            { label: 'Google Pay', value: 'googlePay' },
            { label: 'PhonePe', value: 'phonePe' },
          ],
        },
        {
          name: 'upiOrMobileNumber',
          type: 'text',
          required: true,
          admin: {
            description: 'Enter a UPI ID or 10-digit Google Pay/PhonePe mobile number.',
          },
        },
        {
          name: 'passbookDetailsPage',
          type: 'upload',
          relationTo: 'media',
          required: false,
          admin: {
            description: 'Upload the passbook page showing account holder and account details.',
          },
        },
      ],
    },
    {
      name: 'userPhotos',
      type: 'array',
      admin: {
        description: 'Legacy applicant photos kept for existing loan applications. New photos are stored on user KYC.',
        hidden: true,
      },
      fields: [
        {
          name: 'photo',
          type: 'upload',
          relationTo: 'media',
          required: true,
        },
      ],
    },
    {
      name: 'emergencyContacts',
      type: 'array',
      admin: {
        description: 'Legacy emergency contacts kept for existing loan applications. New contacts are stored on user KYC.',
        hidden: true,
      },
      fields: [
        { name: 'name', type: 'text' },
        { name: 'relation', type: 'text' },
        { name: 'phone', type: 'text' },
      ],
    },
    {
      name: 'employment',
      type: 'group',
      fields: [
        {
          name: 'status',
          type: 'select',
          options: [
            { label: 'Salaried', value: 'salaried' },
            { label: 'Self-Employed', value: 'selfEmployed' },
            { label: 'Unemployed', value: 'unemployed' },
            { label: 'Retired', value: 'retired' },
          ],
        },
        { name: 'employerName', type: 'text' },
        { name: 'yearsAtJob', type: 'number', min: 0 },
      ],
    },
    {
      name: 'creditScore',
      type: 'number',
      admin: {
        condition: (data, siblingData, { user }) =>
          user?.role === 'admin' || user?.role === 'loanOfficer',
      },
      access: {
        read: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
        update: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Submitted', value: 'submitted' },
        { label: 'Under Review', value: 'underReview' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Disbursed', value: 'disbursed' },
        { label: 'Closed', value: 'closed' },
      ],
      access: { update: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer' },
    },
    {
      name: 'assignedOfficer',
      type: 'relationship',
      relationTo: 'users',
      filterOptions: { role: { equals: 'loanOfficer' } },
      access: { update: ({ req: { user } }) => user?.role === 'admin' },
    },
    {
      name: 'reviewNotes',
      type: 'array',
      access: {
        read: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
        update: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
      },
      fields: [
        { name: 'note', type: 'textarea', required: true },
        {
          name: 'addedBy',
          type: 'relationship',
          relationTo: 'users',
          defaultValue: ({ user }) => user?.id,
          admin: { readOnly: true },
        },
        { name: 'date', type: 'date', defaultValue: () => new Date().toISOString() },
      ],
    },
  ],
}
