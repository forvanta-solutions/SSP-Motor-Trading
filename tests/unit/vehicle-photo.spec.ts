import { expect, it } from 'vitest'
import { detectVehiclePhotoType, maxVehiclePhotoBytes } from '../../shared/validation/vehicle-photo'

it('recognizes the supported image signatures', () => {
  expect(detectVehiclePhotoType(Uint8Array.of(0xFF, 0xD8, 0xFF, 0xE0))).toBe('image/jpeg')
  expect(detectVehiclePhotoType(Uint8Array.of(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A))).toBe('image/png')
  const webp = new TextEncoder().encode('RIFF0000WEBPVP8L0000')
  new DataView(webp.buffer).setUint32(4, webp.length - 8, true)
  expect(detectVehiclePhotoType(webp)).toBe('image/webp')
  expect(detectVehiclePhotoType(webp.subarray(0, 19))).toBeNull()
  webp[4] = 0
  expect(detectVehiclePhotoType(webp)).toBeNull()
})

it('rejects empty, unrelated, and oversized files', () => {
  expect(detectVehiclePhotoType(new Uint8Array())).toBeNull()
  expect(detectVehiclePhotoType(new TextEncoder().encode('<svg/>'))).toBeNull()
  const bytes = new Uint8Array(maxVehiclePhotoBytes + 1)
  bytes.set([0xFF, 0xD8, 0xFF, 0xE0])
  expect(detectVehiclePhotoType(bytes.subarray(0, maxVehiclePhotoBytes))).toBe('image/jpeg')
  expect(detectVehiclePhotoType(bytes)).toBeNull()
})
