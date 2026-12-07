import type { Payload, PayloadRequest } from 'payload'

export const LOAN_AMOUNT_OPTIONS = [3000,  5000,  8000,  10000,  12000, 15000]

export const hasLoanApplicationBeenSettled = async ({
  applicationId,
  applicationStatus,
  payload,
  user,
}: {
  applicationId: number | string
  applicationStatus?: string | null
  payload: Pick<Payload, 'find'>
  user?: PayloadRequest['user']
}) => {
  if (applicationStatus === 'closed') return true

  const paidRepayments = await payload.find({
    collection: 'repayments',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    user,
    where: {
      and: [
        {
          application: {
            equals: applicationId,
          },
        },
        {
          status: {
            equals: 'paid',
          },
        },
      ],
    },
  })

  return paidRepayments.totalDocs > 0
}
