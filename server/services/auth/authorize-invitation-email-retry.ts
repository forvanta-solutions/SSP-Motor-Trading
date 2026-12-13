import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { authorizeAppointmentEmailRetrySchema } from '../../../shared/validation/appointment-email-retry'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof authorizeAppointmentEmailRetrySchema>

export async function authorizeInvitationEmailRetry(db: Database, sessionId: string, invitationId: string, input: Input) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const [authorized] = await db.$client.batch([
    db.$client.prepare(`
      INSERT INTO invitation_email_retry_authorizations
        (invitation_id, authorized_by, authorized_at, reason, provider_evidence_reference)
      SELECT invitation.id, admin.id, ?, ?, ?
      FROM user_invitations AS invitation
      JOIN invitation_email_attempts AS attempt ON attempt.invitation_id = invitation.id
      JOIN users AS account ON account.id = invitation.user_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS admin ON admin.id = session.user_id
      WHERE invitation.id = ? AND attempt.status = 'uncertain'
        AND invitation.id = (SELECT latest.id FROM user_invitations AS latest
          WHERE latest.user_id = invitation.user_id ORDER BY latest.created_at DESC, latest.id DESC LIMIT 1)
        AND NOT EXISTS (SELECT 1 FROM invitation_email_acceptances AS acceptance
          WHERE acceptance.invitation_id = invitation.id)
        AND invitation.revoked_at IS NULL AND invitation.consumed_at IS NULL
        AND invitation.expires_at > ? AND account.activated_at IS NULL AND account.disabled_at IS NULL
        AND admin.role = 'admin' AND admin.activated_at IS NOT NULL AND admin.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT (invitation_id) DO NOTHING
    `).bind(now, input.reason, input.providerEvidenceReference, sessionId, invitationId, now, now, now),
    db.$client.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'invitation_email_attempt', invitation_id, 'authorize_manual_retry',
        authorized_by, authorized_at, reason
      FROM invitation_email_retry_authorizations WHERE invitation_id = ? AND authorized_at = ?
    `).bind(auditId, invitationId, now),
  ])
  return authorized.meta.changes === 1
}
