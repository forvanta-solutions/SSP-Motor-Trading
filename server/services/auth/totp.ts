import { timingSafeEqual } from 'node:crypto'

const stepMs = 30_000
const encoder = new TextEncoder()

/**
 * Returns the matching time step so the caller can atomically reject replay.
 */
export async function matchTotpStep(
  secret: Uint8Array<ArrayBuffer>,
  code: string,
  now = Date.now(),
): Promise<number | null> {
  if (!/^[0-9]{6}$/.test(code) || secret.byteLength !== 20
    || !Number.isSafeInteger(now) || now < 0) {
    return null
  }

  const key = await crypto.subtle.importKey(
    'raw',
    secret,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const currentStep = Math.floor(now / stepMs)
  const submitted = encoder.encode(code)
  const counter = new DataView(new ArrayBuffer(8))
  let matchedStep: number | null = null

  for (let step = Math.max(0, currentStep - 1); step <= currentStep + 1; step++) {
    counter.setBigUint64(0, BigInt(step))
    const digest = new DataView(await crypto.subtle.sign('HMAC', key, counter))
    const offset = digest.getUint8(digest.byteLength - 1) & 0x0f
    const value = (digest.getUint32(offset) & 0x7fff_ffff) % 1_000_000
    const expected = encoder.encode(String(value).padStart(6, '0'))

    if (timingSafeEqual(submitted, expected)) {
      matchedStep = step
    }
  }

  return matchedStep
}
