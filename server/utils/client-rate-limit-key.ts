import type { H3Event } from 'h3'
import { getHeader } from 'h3'

/**
 * Rate-limit keys must be scoped to the caller. A single shared key lets one client
 * exhaust the limit for everyone, which turns the limiter into a lockout tool.
 */
export function clientIpKey(event: H3Event, scope: string): string {
  const ip = getHeader(event, 'cf-connecting-ip')?.trim() || 'unknown-client'
  return `${scope}:ip:${ip}`
}

export function accountKey(scope: string, username: string): string {
  return `${scope}:account:${username.trim().toLowerCase()}`
}
