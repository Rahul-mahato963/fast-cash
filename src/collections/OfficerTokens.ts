import { APIError, type CollectionConfig } from 'payload'

export const OfficerTokens: CollectionConfig = {
  slug: 'officer-tokens',
  labels: {
    singular: 'Officer Token',
    plural: 'Officer Token',
  },
  admin: {
    defaultColumns: ['token', 'updatedAt'],
    group: 'Admin',
    useAsTitle: 'token',
  },
  access: {
    create: ({ req: { user } }) => user?.role === 'admin',
    delete: ({ req: { user } }) => user?.role === 'admin',
    read: ({ req: { user } }) => user?.role === 'admin',
    update: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (operation !== 'create') return data

        const existingToken = await req.payload.find({
          collection: 'officer-tokens',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          pagination: false,
        })

        const hasOtherToken = existingToken.docs.some(
          (token) => String(token.id) !== String(originalDoc?.id),
        )

        if (hasOtherToken) {
          throw new APIError('Only one officer token is allowed. Update the existing token instead.', 400)
        }

        return data
      },
    ],
  },
  lockDocuments: false,
  fields: [
    {
      name: 'token',
      type: 'text',
      required: true,
      admin: {
        description: 'Share this token only with trusted officers who can create officer accounts.',
      },
    },
  ],
}
