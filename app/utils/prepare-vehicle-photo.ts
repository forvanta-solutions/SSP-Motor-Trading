import { detectVehiclePhotoType, maxVehiclePhotoBytes } from '../../shared/validation/vehicle-photo'

const imageMaxEdge = 1600
const thumbnailMaxEdge = 320
const maxDecodedPixels = 40_000_000

async function encodeWebp(source: ImageBitmap, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Image conversion is unavailable in this browser.')

  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const output = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/webp', quality)
  })
  if (!output || output.type !== 'image/webp' || output.size > maxVehiclePhotoBytes) {
    throw new Error('Could not generate a WebP image within the size limit.')
  }

  return output
}

export async function prepareVehiclePhoto(file: File) {
  if (file.size > maxVehiclePhotoBytes) {
    throw new Error('Choose an image that is 5 MB or smaller.')
  }

  const bytes = await file.arrayBuffer()
  const type = detectVehiclePhotoType(new Uint8Array(bytes))
  if (!type) throw new Error('Choose a JPEG, PNG, or WebP image.')

  const source = await createImageBitmap(new Blob([bytes], { type }))
    .catch(() => { throw new Error('This image could not be opened.') })
  try {
    if (source.width * source.height > maxDecodedPixels) {
      throw new Error('Choose an image with a lower resolution.')
    }

    const image = await encodeWebp(source, imageMaxEdge, 0.85)
    const thumbnail = await encodeWebp(source, thumbnailMaxEdge, 0.8)
    return { image, thumbnail }
  } finally {
    source.close()
  }
}
