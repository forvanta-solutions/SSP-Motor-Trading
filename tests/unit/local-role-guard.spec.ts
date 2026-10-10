import { createApp, defineEventHandler, toWebHandler } from 'h3'
import { expect, it, vi } from 'vitest'
import { resolveSession } from '../../server/services/auth/session'
import { requireLocalRole } from '../../server/utils/local-role-guard'
import { sessionCookieName } from '../../server/utils/local-session-request'

vi.mock('../../server/services/auth/session', () => ({ resolveSession: vi.fn() }))
vi.mock('../../server/utils/local-session-request', () => ({
  getLocalSessionContext: () => ({ db: {} }),
  sessionCookieName: '__Host-ssp-session',
}))

const app = createApp()
app.use(defineEventHandler(async (event) => {
  const { session } = await requireLocalRole(event, ['admin'])
  return { role: session.role }
}))
const dispatch = toWebHandler(app)

it.each([
  { cookie: '', role: null, status: 401 },
  { cookie: 'synthetic-session', role: null, status: 401 },
  { cookie: 'synthetic-session', role: 'ceo', status: 403 },
  { cookie: 'synthetic-session', role: 'staff', status: 403 },
  { cookie: 'synthetic-session', role: 'admin', status: 200 },
])('returns $status for cookie "$cookie" and role "$role"', async ({ cookie, role, status }) => {
  vi.mocked(resolveSession).mockResolvedValue(role
    ? { id: 'session-id', userId: 'account-id', role, expiresAt: 100 }
    : null)

  const response = await dispatch(new Request('https://example.test/', {
    headers: cookie ? { cookie: `${sessionCookieName}=${cookie}` } : {},
  }))

  expect(response.status).toBe(status)
})
