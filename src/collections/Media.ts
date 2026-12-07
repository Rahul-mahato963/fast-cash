import { APIError, type CollectionBeforeChangeHook, type CollectionConfig } from 'payload'

import { deleteCloudinaryFile, serveCloudinaryUrl, uploadToCloudinary } from '../lib/cloudinary'
import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_MAX_MB } from '../lib/imageUploadRules'

const validateImageUploadSize: CollectionBeforeChangeHook = ({ data, req }) => {
  const file = req.file as (typeof req.file & { size?: number }) | undefined

  if (!file?.mimetype?.startsWith('image/')) {
    return data
  }

  const fileSize = file.size || file.data?.length

  if (fileSize && fileSize > IMAGE_UPLOAD_MAX_BYTES) {
    throw new APIError(`Image uploads must be ${IMAGE_UPLOAD_MAX_MB} MB or less.`, 400)
  }

  return data
}

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (user.role === 'admin' || user.role === 'loanOfficer') return true
      return { uploadedBy: { equals: user.id } }
    },
    create: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => user?.role === 'admin' || user?.role === 'loanOfficer',
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      ({ data, req }) => {
        if (req.user) {
          data.uploadedBy = req.user.id
        }

        return data
      },
      validateImageUploadSize,
      uploadToCloudinary('loan/media'),
    ],
    afterRead: [serveCloudinaryUrl],
    afterDelete: [deleteCloudinaryFile],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
    {
      name: 'uploadedBy',
      type: 'relationship',
      relationTo: 'users',
      defaultValue: ({ user }) => user?.id,
      admin: { readOnly: true },
    },
    {
      name: 'cloudinaryUrl',
      type: 'text',
      admin: { readOnly: true },
    },
    {
      name: 'cloudinaryPublicId',
      type: 'text',
      admin: { readOnly: true },
    },
    {
      name: 'cloudinaryResourceType',
      type: 'text',
      admin: { readOnly: true },
    },
  ],
  upload: {
    disableLocalStorage: true,
  },
}
