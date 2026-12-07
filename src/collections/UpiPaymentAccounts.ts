import type { CollectionConfig } from 'payload'

const isValidUpiId = (value: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(value.trim())
const isValidIndianMobileNumber = (value: string) => /^[6-9]\d{9}$/.test(value.trim())

export const UpiPaymentAccounts: CollectionConfig = {
  slug: 'upi-payment-accounts',
  labels: {
    singular: 'UPI Payment Account',
    plural: 'UPI Payment Accounts',
  },
  admin: {
    defaultColumns: ['label', 'upiId', 'googlePayNumber', 'phonePeNumber', 'showToApplicants', 'updatedAt'],
    group: 'Admin',
    useAsTitle: 'label',
  },
  access: {
    create: ({ req: { user } }) => user?.role === 'admin',
    delete: ({ req: { user } }) => user?.role === 'admin',
    read: ({ req: { user } }) => user?.role === 'admin',
    update: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const nextShowToApplicants = data.showToApplicants ?? originalDoc?.showToApplicants

        if (nextShowToApplicants !== true) {
          return data
        }

        const pool = req.payload.db.pool as {
          query: (query: string, values?: unknown[]) => Promise<unknown>
        }

        if (originalDoc?.id) {
          await pool.query(
            `
            UPDATE "upi_payment_accounts"
            SET "show_to_applicants" = false, "updated_at" = now()
            WHERE "show_to_applicants" IS TRUE
              AND "id" <> $1;
          `,
            [originalDoc.id],
          )
        } else {
          await pool.query(`
            UPDATE "upi_payment_accounts"
            SET "show_to_applicants" = false, "updated_at" = now()
            WHERE "show_to_applicants" IS TRUE;
          `)
        }

        return data
      },
    ],
  },
  lockDocuments: false,
  fields: [
    {
      name: 'label',
      type: 'text',
      required: true,
      admin: {
        description: 'Internal name, for example Main UPI or PhonePe UPI.',
      },
    },
    {
      name: 'payeeName',
      type: 'text',
      required: true,
      admin: {
        description: 'Name sent to UPI apps with the payment request.',
      },
    },
    {
      name: 'upiId',
      type: 'text',
      label: 'UPI ID',
      required: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !isValidUpiId(value)) {
          return 'Enter a valid UPI ID, for example name@bank.'
        }

        return true
      },
    },
    {
      name: 'googlePayNumber',
      type: 'text',
      label: 'Google Pay Number',
      admin: {
        description: 'Optional 10-digit Google Pay mobile number applicants can copy.',
      },
      validate: (value: unknown) => {
        if (value === null || value === undefined || value === '') return true

        if (typeof value !== 'string' || !isValidIndianMobileNumber(value)) {
          return 'Enter a valid 10-digit Indian mobile number.'
        }

        return true
      },
    },
    {
      name: 'phonePeNumber',
      type: 'text',
      label: 'PhonePe Number',
      admin: {
        description: 'Optional 10-digit PhonePe mobile number applicants can copy.',
      },
      validate: (value: unknown) => {
        if (value === null || value === undefined || value === '') return true

        if (typeof value !== 'string' || !isValidIndianMobileNumber(value)) {
          return 'Enter a valid 10-digit Indian mobile number.'
        }

        return true
      },
    },
    {
      name: 'showToApplicants',
      type: 'checkbox',
      defaultValue: false,
      label: 'Show to applicants',
      admin: {
        description: 'When enabled, this is the only payment account applicants see on repayment payments.',
      },
    },
  ],
}
