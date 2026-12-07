import {
  APIError,
  type CollectionAfterReadHook,
  type CollectionConfig,
  type PayloadRequest,
  type Where,
} from 'payload'

import { MAX_UPI_PAYMENT_AMOUNT } from '../lib/paymentLimits'
import { calculateRepaymentPenalty } from '../lib/repaymentPenalty'

const getRelationshipId = (value: unknown) =>
  typeof value === 'object' && value && 'id' in value ? value.id : value

export const getAvailableRepaymentApplicationFilter = (
  paidApplicationIds: Array<number | string>,
): Where => ({
  and: [
    {
      status: {
        equals: 'disbursed',
      },
    },
    ...(paidApplicationIds.length
      ? [
          {
            id: {
              not_in: paidApplicationIds,
            },
          },
        ]
      : []),
  ],
})

const getPaidRepaymentApplicationIds = async (req: PayloadRequest) => {
  const paidRepayments = await req.payload.find({
    collection: 'repayments',
    depth: 0,
    limit: 1000,
    overrideAccess: true,
    user: req.user,
    where: {
      status: {
        equals: 'paid',
      },
    },
  })

  const paidApplicationIds = paidRepayments.docs
    .map((repayment) => getRelationshipId(repayment.application))
    .filter((applicationId): applicationId is number | string =>
      typeof applicationId === 'number' || typeof applicationId === 'string',
    )

  return [...new Set(paidApplicationIds)]
}

type ApplicantContact = {
  email?: string
  phone?: string
}

const getApplicantContactFromValue = (applicant: unknown): ApplicantContact => {
  if (typeof applicant !== 'object' || !applicant) return {}

  const email = 'email' in applicant && typeof applicant.email === 'string' ? applicant.email : undefined
  const phone = 'phone' in applicant && typeof applicant.phone === 'string' ? applicant.phone : undefined

  return { email, phone }
}

const getApplicantContact = async ({
  application,
  req,
}: {
  application: unknown
  req: PayloadRequest
}) => {
  if (typeof application === 'object' && application && 'applicant' in application) {
    const contact = getApplicantContactFromValue(application.applicant)

    if (contact.email || contact.phone) return contact
  }

  const applicationId = getRelationshipId(application)

  if (!applicationId) return {}

  try {
    const loanApplication = await req.payload.findByID({
      collection: 'loan-applications',
      depth: 1,
      id: applicationId as number | string,
      overrideAccess: true,
      user: req.user,
    })

    return getApplicantContactFromValue(loanApplication.applicant)
  } catch {
    return {}
  }
}

const addApplicantContactAfterRead: CollectionAfterReadHook = async ({ doc, req }) => {
  const contact = await getApplicantContact({
    application: doc.application,
    req,
  })

  return {
    ...doc,
    applicantEmail: doc.applicantEmail || contact.email,
    applicantPhone: doc.applicantPhone || contact.phone,
  }
}

const addPenaltyAfterRead: CollectionAfterReadHook = ({ doc }) => {
  const penaltyAmount = calculateRepaymentPenalty(doc.dueDate, doc.status)

  return {
    ...doc,
    penaltyAmount,
    totalAmountDue: doc.amountDue + penaltyAmount,
  }
}

export const Repayments: CollectionConfig = {
  slug: 'repayments',
  defaultSort: 'dueDate',
  admin: {
    baseListFilter: () => ({
      status: {
        not_equals: 'paid',
      },
    }),
    useAsTitle: 'id',
    defaultColumns: ['application', 'applicantEmail', 'applicantPhone', 'installmentNumber', 'dueDate', 'penaltyAmount', 'totalAmountDue', 'status'],
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return { 'application.applicant': { equals: user.id } }
    },
    create: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
    update: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return { 'application.applicant': { equals: user.id } }
    },
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        if (operation === 'update' && req.user?.role === 'applicant') {
          if (originalDoc?.status === 'paid') {
            throw new APIError('This repayment is already marked paid.', 403)
          }

          const allowedFields = ['paymentSuccessScreenshot']
          const attemptedFields = Object.keys(data || {})

          if (attemptedFields.some((field) => !allowedFields.includes(field))) {
            throw new APIError('You can only upload payment proof for this repayment.', 403)
          }

          return data
        }

        const nextStatus = data.status || originalDoc?.status

        if (nextStatus === 'paid') {
          data.paymentSuccessScreenshot = null
        }

        return data
      },
    ],
    afterRead: [addApplicantContactAfterRead, addPenaltyAfterRead],
  },
  fields: [
    {
      name: 'application',
      type: 'relationship',
      relationTo: 'loan-applications',
      required: true,
      admin: {
        description: 'Most recently disbursed loan applications appear first. Paid applications are hidden from this picker.',
        sortOptions: '-updatedAt',
      },
      filterOptions: async ({ req }) =>
        getAvailableRepaymentApplicationFilter(await getPaidRepaymentApplicationIds(req)),
    },
    {
      name: 'applicantEmail',
      type: 'email',
      virtual: true,
      admin: {
        description: 'Auto-filled from the selected loan application applicant.',
        readOnly: true,
      },
    },
    {
      name: 'applicantPhone',
      type: 'text',
      label: 'Applicant Phone',
      virtual: true,
      admin: {
        description: 'Auto-filled from the selected loan application applicant.',
        readOnly: true,
      },
    },
    { name: 'installmentNumber', type: 'number', required: true, min: 1 },
    { name: 'dueDate', type: 'date', required: true },
    {
      name: 'amountDue',
      type: 'number',
      required: true,
      min: 0,
      max: MAX_UPI_PAYMENT_AMOUNT,
      admin: {
        components: {
          Cell: './app/(payload)/components/RepaymentAmountDueCell#RepaymentAmountDueCell',
        },
        description: 'Base installment amount. The repayment list displays accrued penalty in the total due.',
      },
    },
    {
      name: 'penaltyAmount',
      type: 'number',
      virtual: true,
      admin: { readOnly: true, description: 'Automatically accrued: ₹200 on the due date, then ₹300 per day.' },
    },
    {
      name: 'totalAmountDue',
      type: 'number',
      virtual: true,
      admin: { readOnly: true, description: 'Installment amount plus any accrued late penalty.' },
    },
    { name: 'amountPaid', type: 'number', min: 0, defaultValue: 0 },
    { name: 'paidOn', type: 'date' },
    {
      name: 'paymentSuccessScreenshot',
      type: 'upload',
      relationTo: 'media',
      access: {
        update: ({ req: { user } }) =>
          user?.role === 'admin' || user?.role === 'loanOfficer' || user?.role === 'applicant',
      },
      admin: {
        description: 'Applicant-uploaded screenshot confirming payment success.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Paid', value: 'paid' },
        { label: 'Overdue', value: 'overdue' },
        { label: 'Waived', value: 'waived' },
      ],
    },
  ],
}
