import 'dotenv/config'

import { getPayload } from 'payload'

import config from '../src/payload.config.ts'

const isDryRun = process.argv.includes('--dry-run')

const getRelationshipId = (value) =>
  typeof value === 'object' && value && 'id' in value ? value.id : value

const addMediaId = (mediaIds, media) => {
  const mediaId = getRelationshipId(media)

  if (typeof mediaId === 'number' || typeof mediaId === 'string') {
    mediaIds.add(String(mediaId))
  }
}

const findAllDocs = async (payload, collection) => {
  const docs = []
  let page = 1

  while (true) {
    const result = await payload.find({
      collection,
      depth: 0,
      limit: 100,
      overrideAccess: true,
      page,
      pagination: true,
    })

    docs.push(...result.docs)

    if (!result.hasNextPage) break
    page += 1
  }

  return docs
}

const payloadConfig = await config
const payload = await getPayload({ config: payloadConfig })

const referencedMediaIds = new Set()

const users = await findAllDocs(payload, 'users')
for (const user of users) {
  addMediaId(referencedMediaIds, user.kyc?.panCard)
  addMediaId(referencedMediaIds, user.kyc?.aadhaarCard)
  user.kyc?.userPhotos?.forEach((photo) => addMediaId(referencedMediaIds, photo.photo))
}

const applications = await findAllDocs(payload, 'loan-applications')
for (const application of applications) {
  addMediaId(referencedMediaIds, application.disbursementDetails?.passbookDetailsPage)
  application.userPhotos?.forEach((photo) => addMediaId(referencedMediaIds, photo.photo))
}

const repayments = await findAllDocs(payload, 'repayments')
for (const repayment of repayments) {
  addMediaId(referencedMediaIds, repayment.paymentSuccessScreenshot)
}

const mediaDocs = await findAllDocs(payload, 'media')
const orphanMedia = mediaDocs.filter((media) => {
  const uploadedBy = getRelationshipId(media.uploadedBy)

  return !uploadedBy && !referencedMediaIds.has(String(media.id))
})

if (!orphanMedia.length) {
  console.log('No orphan media found.')
  process.exit(0)
}

console.log(
  `${isDryRun ? 'Found' : 'Deleting'} ${orphanMedia.length} orphan media document(s): ${orphanMedia
    .map((media) => `${media.id} (${media.filename || media.alt || 'unnamed'})`)
    .join(', ')}`,
)

if (!isDryRun) {
  await payload.delete({
    collection: 'media',
    overrideAccess: true,
    where: {
      id: {
        in: orphanMedia.map((media) => media.id),
      },
    },
  })

  console.log('Orphan media cleanup complete.')
}

process.exit(0)
