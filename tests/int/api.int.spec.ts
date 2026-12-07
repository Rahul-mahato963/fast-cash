import { getPayload, Payload, type PayloadRequest } from 'payload'
import { LoanApplications } from '@/collections/LoanApplications'
import { Media } from '@/collections/Media'
import { getAvailableRepaymentApplicationFilter, Repayments } from '@/collections/Repayments'
import { Users } from '@/collections/Users'
import {
  hasLoanApplicationBeenSettled,
  LOAN_AMOUNT_OPTIONS,
} from '@/lib/loanEligibility'
import config from '@/payload.config'

import { describe, it, beforeAll, expect } from 'vitest'

let payload: Payload

describe('API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('fetches users', async () => {
    const users = await payload.find({
      collection: 'users',
    })
    expect(users).toBeDefined()
  })
})

describe('Admin access', () => {
  const canAccessAdmin = Users.access?.admin
  const canDeleteUsers = Users.access?.delete
  const canDeleteLoanApplications = LoanApplications.access?.delete
  const canDeleteMedia = Media.access?.delete
  const reqWithRole = (role?: 'admin' | 'applicant' | 'loanOfficer') =>
    ({ user: role ? { role } : null }) as PayloadRequest

  it('allows only admins into the Payload admin panel', async () => {
    expect(canAccessAdmin).toBeTypeOf('function')

    await expect(
      Promise.resolve(canAccessAdmin?.({ req: reqWithRole('admin') })),
    ).resolves.toBe(true)
    await expect(
      Promise.resolve(canAccessAdmin?.({ req: reqWithRole('applicant') })),
    ).resolves.toBe(false)
    await expect(Promise.resolve(canAccessAdmin?.({ req: reqWithRole() }))).resolves.toBe(false)
  })

  it('allows admins to delete users, loan applications, and media', async () => {
    await expect(Promise.resolve(canDeleteUsers?.({ req: reqWithRole('admin'), id: 1 }))).resolves.toBe(true)
    await expect(
      Promise.resolve(canDeleteLoanApplications?.({ req: reqWithRole('admin'), id: 1 })),
    ).resolves.toBe(true)
    await expect(Promise.resolve(canDeleteMedia?.({ req: reqWithRole('admin'), id: 1 }))).resolves.toBe(true)
  })
})

describe('KYC submissions', () => {
  const beforeChangeHook = Users.hooks?.beforeChange?.[0] as (args: unknown) => Promise<unknown>

  it('blocks applicant KYC resubmission while verification is pending', async () => {
    await expect(
      beforeChangeHook({
        data: {
          kyc: { monthlyIncome: 45000 },
          kycStatus: 'submitted',
        },
        operation: 'update',
        originalDoc: { id: 10, kycStatus: 'submitted', role: 'applicant' },
        req: { context: {}, user: { role: 'applicant' } },
      }),
    ).rejects.toThrow('already submitted')
  })

  it('allows admins to verify submitted KYC', async () => {
    await expect(
      beforeChangeHook({
        data: {
          kycStatus: 'verified',
        },
        operation: 'update',
        originalDoc: {
          id: 10,
          kyc: {
            aadhaarCard: 2,
            emergencyContacts: [
              { name: 'Contact 1', phone: '9876543210', relation: 'Friend' },
              { name: 'Contact 2', phone: '9876543211', relation: 'Friend' },
              { name: 'Contact 3', phone: '9876543212', relation: 'Friend' },
              { name: 'Contact 4', phone: '9876543213', relation: 'Friend' },
              { name: 'Contact 5', phone: '9876543214', relation: 'Friend' },
            ],
            panCard: 1,
            userPhotos: [{ photo: 3 }, { photo: 4 }],
          },
          kycStatus: 'submitted',
          role: 'applicant',
        },
        req: { context: {}, user: { role: 'admin' } },
      }),
    ).resolves.toMatchObject({ kycStatus: 'verified' })
  })
})

describe('Applicant deletion cleanup', () => {
  const beforeDeleteHook = Users.hooks?.beforeDelete?.[0] as (args: unknown) => Promise<void>
  const afterDeleteHook = Users.hooks?.afterDelete?.[0] as (args: unknown) => Promise<void>

  it('deletes applicant applications, repayments, and media', async () => {
    const deleteCalls: unknown[] = []
    const beforeDeleteContext = {}
    const afterDeleteContext = {}
    const req = {
      context: beforeDeleteContext,
      payload: {
        findByID: async () => ({
          id: 42,
          kyc: {
            aadhaarCard: 2,
            panCard: 1,
            userPhotos: [{ photo: 3 }],
          },
          role: 'applicant',
        }),
        find: async ({ collection }: { collection: string }) => {
          if (collection === 'loan-applications') {
            return {
              docs: [
                {
                  id: 51,
                  disbursementDetails: { passbookDetailsPage: 11 },
                  userPhotos: [{ photo: 12 }],
                },
              ],
              hasNextPage: false,
            }
          }

          if (collection === 'repayments') {
            return {
              docs: [{ id: 61, paymentSuccessScreenshot: 13 }],
              hasNextPage: false,
            }
          }

          return {
            docs: [{ id: 14 }],
            hasNextPage: false,
          }
        },
        delete: async (args: unknown) => {
          deleteCalls.push(args)
        },
      },
      user: { role: 'admin' },
    }

    await beforeDeleteHook({
      id: 42,
      req,
    })
    await afterDeleteHook({
      doc: {
        id: 42,
        kyc: {
          aadhaarCard: 2,
          panCard: 1,
          userPhotos: [{ photo: 3 }],
        },
        role: 'applicant',
      },
      req: {
        ...req,
        context: afterDeleteContext,
      },
    })

    expect(deleteCalls).toEqual([
      expect.objectContaining({
        collection: 'repayments',
        where: { application: { in: [51] } },
      }),
      expect.objectContaining({
        collection: 'loan-applications',
        where: { id: { in: [51] } },
      }),
    ])

    await new Promise<void>((resolve) => setImmediate(resolve))

    expect(deleteCalls).toEqual([
      expect.objectContaining({
        collection: 'repayments',
        where: { application: { in: [51] } },
      }),
      expect.objectContaining({
        collection: 'loan-applications',
        where: { id: { in: [51] } },
      }),
      expect.objectContaining({
        collection: 'media',
        where: { id: { in: [1, 2, 11, 12, 13, 14] } },
      }),
    ])
  })

  it('does not run applicant cleanup for admin users', async () => {
    const deleteCalls: unknown[] = []
    const req = {
      context: {},
      payload: {
        findByID: async () => ({ id: 1, role: 'admin' }),
        find: async () => {
          throw new Error('Cleanup should not query related records for admins.')
        },
        delete: async (args: unknown) => {
          deleteCalls.push(args)
        },
      },
    }

    await expect(
      beforeDeleteHook({
        id: 1,
        req,
      }),
    ).resolves.toBeUndefined()
    await expect(
      afterDeleteHook({
        doc: { id: 1, role: 'admin' },
        req,
      }),
    ).resolves.toBeUndefined()
    expect(deleteCalls).toEqual([])
  })
})

describe('Loan eligibility', () => {
  it('offers the full loan amount list to applicants', () => {
    expect(LOAN_AMOUNT_OPTIONS).toEqual([3000, 5000, 8000, 10000, 12000, 15000])
  })

  it('treats a loan application as settled when it is closed', async () => {
    const payloadStub = {
      find: async () => {
        throw new Error('Closed applications do not need a repayment lookup.')
      },
    }

    await expect(
      hasLoanApplicationBeenSettled({
        applicationId: 12,
        applicationStatus: 'closed',
        payload: payloadStub as unknown as Pick<Payload, 'find'>,
      }),
    ).resolves.toBe(true)
  })

  it('treats a loan application as settled when its repayment is paid', async () => {
    const payloadStub = {
      find: async () => ({ totalDocs: 1 }),
    }

    await expect(
      hasLoanApplicationBeenSettled({
        applicationId: 12,
        applicationStatus: 'disbursed',
        payload: payloadStub as unknown as Pick<Payload, 'find'>,
      }),
    ).resolves.toBe(true)
  })
})

describe('Repayment application picker', () => {
  it('sorts repayments by due date in the admin list', () => {
    expect(Repayments.defaultSort).toBe('dueDate')
  })

  it('shows disbursed applications except applications that already have paid repayments', () => {
    expect(getAvailableRepaymentApplicationFilter([12, 18])).toEqual({
      and: [
        {
          status: {
            equals: 'disbursed',
          },
        },
        {
          id: {
            not_in: [12, 18],
          },
        },
      ],
    })
  })
})
