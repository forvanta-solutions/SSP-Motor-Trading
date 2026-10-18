export const maxVehiclePhotoBytes = 5_000_000

/** Screen the file before decoding. A matching signature alone does not make it a valid image. */
export function detectVehiclePhotoType(bytes: Uint8Array) {
  if (bytes.length > maxVehiclePhotoBytes) return null

  if (bytes.length >= 4 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'image/jpeg'
  }

  const pngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
  if (pngSignature.every((value, index) => bytes[index] === value)) {
    return 'image/png'
  }

  if (bytes.length >= 20
    && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    const riffSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true)
    const firstChunk = String.fromCharCode(...bytes.subarray(12, 16))
    if (riffSize === bytes.length - 8 && ['VP8 ', 'VP8L', 'VP8X'].includes(firstChunk)) {
      return 'image/webp'
    }
  }

  return null
}
