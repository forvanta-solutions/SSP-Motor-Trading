import { and, eq, gt, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { userInvitations } from '../../../database/schema/user-invitations'
import { users } from '../../../database/schema/users'
import { getAuthEmailOrigin } from './auth-email-link'
import { buildInvitationEmail } from './invitation-email'
import { inviteAccount } from './invite-account'
import { replaceAccountInvitation } from './manage-invitation'
import { digestOpaqueToken } from './opaque-token'
import { recordInvitationEmailAcceptance } from './record-invitation-email-acceptance'
import { sendBrevoEmail } from './send-brevo-email'

type Database = ReturnType<typeof drizzle>
type InvitationEmailAction = { action: 'issue', account: unknown } | { action: 'replace', userId: string }

interface InvitationEmailConfig {
  appOrigin: string
  senderEmail: string
  apiKey: string
}

interface InvitationEmailResult {
  userId: string
  expiresAt: number
  emailStatus: 'accepted' | 'acceptance-unconfirmed' | 'receipt-unrecorded' | 'invitation-unavailable'
}

/** Server only. An uncertain send should be reconciled before an Admin chooses to replace the link. */
export async function issueInvitationEmail(
  db: Database,
  sessionToken: string,
  request: InvitationEmailAction,
  config: InvitationEmailConfig,
  send: typeof fetch = globalThis.fetch,
): Promise<InvitationEmailResult | null> {
  const appOrigin = getAuthEmailOrigin(config.appOrigin).origin

  if (!config.apiKey.trim() || !z.email().safeParse(config.senderEmail).success) {
    throw new Error('Invitation email configuration is incomplete')
  }

  const invitation = request.action === 'issue'
    ? await inviteAccount(db.$client, sessionToken, request.account)
    : await replaceAccountInvitation(db.$client, sessionToken, request.userId)

  if (!invitation) {
    return null
  }

  const result = { userId: invitation.userId, expiresAt: invitation.expiresAt }
  const digest = await digestOpaqueToken(invitation.token)
  const pending = await db.select({ id: userInvitations.id, email: users.email })
    .from(userInvitations)
    .innerJoin(users, eq(users.id, userInvitations.userId))
    .where(and(
      eq(userInvitations.userId, invitation.userId),
      eq(userInvitations.tokenDigest, digest),
      isNull(userInvitations.consumedAt),
      isNull(userInvitations.revokedAt),
      gt(userInvitations.expiresAt, Date.now()),
      isNull(users.activatedAt),
      isNull(users.disabledAt),
    ))
    .get()

  if (!pending) {
    return { ...result, emailStatus: 'invitation-unavailable' }
  }

  const claimed = await db.$client.prepare(`
    INSERT INTO invitation_email_attempts (invitation_id, requested_at, status)
    VALUES (?, ?, 'claimed') ON CONFLICT (invitation_id) DO NOTHING
  `).bind(pending.id, Date.now()).run()
  if (claimed.meta.changes !== 1) return { ...result, emailStatus: 'receipt-unrecorded' }

  const message = buildInvitationEmail({
    appOrigin,
    senderEmail: config.senderEmail,
    recipientEmail: pending.email,
    token: invitation.token,
  })

  let messageId: string

  try {
    messageId = await sendBrevoEmail(config.apiKey, message, send)
  } catch {
    await db.$client.prepare(`UPDATE invitation_email_attempts
      SET status = 'uncertain', resolved_at = ? WHERE invitation_id = ? AND status = 'claimed'`)
      .bind(Date.now(), pending.id).run().catch(() => {})
    return { ...result, emailStatus: 'acceptance-unconfirmed' }
  }

  try {
    if (!await recordInvitationEmailAcceptance(db, pending.id, messageId)) {
      return { ...result, emailStatus: 'receipt-unrecorded' }
    }
    await db.$client.prepare(`UPDATE invitation_email_attempts
      SET status = 'accepted', resolved_at = ? WHERE invitation_id = ? AND status = 'claimed'`)
      .bind(Date.now(), pending.id).run()
  } catch {
    return { ...result, emailStatus: 'receipt-unrecorded' }
  }

  return { ...result, emailStatus: 'accepted' }
}
