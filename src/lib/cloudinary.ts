import fs from 'fs'

import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary'
import type { CollectionBeforeChangeHook, CollectionAfterReadHook, CollectionAfterDeleteHook } from 'payload'

let configured = false

const configureCloudinary = () => {
  if (configured) return

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY || process.env.API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET || process.env.API_SECRET

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary credentials are missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.')
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  })

  configured = true
}

const uploadFile = async ({
  buffer,
  folder,
  mimetype,
  name,
  tempFilePath,
}: {
  buffer?: Buffer
  folder: string
  mimetype?: string
  name: string
  tempFilePath?: string
}) => {
  configureCloudinary()

  return new Promise<UploadApiResponse>((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
        use_filename: true,
        unique_filename: true,
        filename_override: name,
        type: 'upload',
        context: mimetype ? { mimetype } : undefined,
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error('Cloudinary upload failed.'))
          return
        }

        resolve(result)
      },
    )

    if (tempFilePath) {
      fs.createReadStream(tempFilePath).pipe(upload)
      return
    }

    upload.end(buffer)
  })
}

export const uploadToCloudinary =
  (folder: string): CollectionBeforeChangeHook =>
  async ({ data, operation, originalDoc, req }) => {
    if (!req.file) return data

    const uploaded = await uploadFile({
      buffer: req.file.data,
      folder,
      mimetype: req.file.mimetype,
      name: req.file.name,
      tempFilePath: req.file.tempFilePath,
    })

    if (operation === 'update' && originalDoc?.cloudinaryPublicId && originalDoc.cloudinaryPublicId !== uploaded.public_id) {
      await deleteFromCloudinary(originalDoc.cloudinaryPublicId, originalDoc.cloudinaryResourceType)
    }

    return {
      ...data,
      cloudinaryPublicId: uploaded.public_id,
      cloudinaryResourceType: uploaded.resource_type,
      cloudinaryUrl: uploaded.secure_url,
      url: uploaded.secure_url,
    }
  }

export const serveCloudinaryUrl: CollectionAfterReadHook = ({ doc }) => {
  if (doc.cloudinaryUrl) {
    return {
      ...doc,
      url: doc.cloudinaryUrl,
    }
  }

  return doc
}

export const deleteCloudinaryFile: CollectionAfterDeleteHook = async ({ doc }) => {
  if (doc.cloudinaryPublicId) {
    await deleteFromCloudinary(doc.cloudinaryPublicId, doc.cloudinaryResourceType)
  }

  return doc
}

const deleteFromCloudinary = async (publicId: string, resourceType = 'image') => {
  configureCloudinary()

  await cloudinary.uploader.destroy(publicId, {
    invalidate: true,
    resource_type: resourceType,
  })
}
