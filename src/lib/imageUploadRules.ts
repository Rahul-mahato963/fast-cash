export const IMAGE_UPLOAD_MAX_BYTES = 2 * 1024 * 1024
export const IMAGE_UPLOAD_MAX_MB = IMAGE_UPLOAD_MAX_BYTES / (1024 * 1024)
export const IMAGE_UPLOAD_MAX_WIDTH = 1200
export const IMAGE_UPLOAD_MAX_HEIGHT = 1200
export const IMAGE_UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp'
export const IMAGE_UPLOAD_SUPPORTED_FORMATS = 'JPG, PNG, or WebP'
export const IMAGE_UPLOAD_HELP_TEXT = `${IMAGE_UPLOAD_SUPPORTED_FORMATS} images are resized to ${IMAGE_UPLOAD_MAX_WIDTH} x ${IMAGE_UPLOAD_MAX_HEIGHT} px and must be ${IMAGE_UPLOAD_MAX_MB} MB or less.`
