'use client'

import {
  IMAGE_UPLOAD_ACCEPT,
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_UPLOAD_MAX_HEIGHT,
  IMAGE_UPLOAD_MAX_MB,
  IMAGE_UPLOAD_MAX_WIDTH,
  IMAGE_UPLOAD_SUPPORTED_FORMATS,
} from '@/lib/imageUploadRules'

const IMAGE_OUTPUT_TYPE = 'image/jpeg'
const IMAGE_OUTPUT_QUALITY = 0.82
const MIN_IMAGE_OUTPUT_QUALITY = 0.52
const SUPPORTED_IMAGE_TYPES = new Set(IMAGE_UPLOAD_ACCEPT.split(','))

const loadImage = async (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('This image could not be read. Please choose another image.'))
    }
    image.src = objectUrl
  })

const canvasToBlob = async (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
          return
        }

        reject(new Error('This image could not be resized. Please choose another image.'))
      },
      IMAGE_OUTPUT_TYPE,
      quality,
    )
  })

const resizedImageName = (fileName: string) => {
  const baseName = fileName.replace(/\.[^.]+$/, '')
  return `${baseName || 'image'}.jpg`
}

export const prepareApplicantImage = async (file: File, label: string) => {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${label} must be an image file.`)
  }

  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      `${label} must be a ${IMAGE_UPLOAD_SUPPORTED_FORMATS} image. HEIC or HEIF photos from some phones are not supported.`,
    )
  }

  const image = await loadImage(file)
  const scale = Math.min(
    1,
    IMAGE_UPLOAD_MAX_WIDTH / image.naturalWidth,
    IMAGE_UPLOAD_MAX_HEIGHT / image.naturalHeight,
  )
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')

  if (!context) {
    throw new Error('This image could not be resized. Please choose another image.')
  }

  canvas.width = width
  canvas.height = height
  context.drawImage(image, 0, 0, width, height)

  for (
    let quality = IMAGE_OUTPUT_QUALITY;
    quality >= MIN_IMAGE_OUTPUT_QUALITY;
    quality = Number((quality - 0.1).toFixed(2))
  ) {
    const blob = await canvasToBlob(canvas, quality)

    if (blob.size <= IMAGE_UPLOAD_MAX_BYTES) {
      return new File([blob], resizedImageName(file.name), {
        lastModified: Date.now(),
        type: IMAGE_OUTPUT_TYPE,
      })
    }
  }

  throw new Error(`${label} must be ${IMAGE_UPLOAD_MAX_MB} MB or less. Please choose a smaller image.`)
}
