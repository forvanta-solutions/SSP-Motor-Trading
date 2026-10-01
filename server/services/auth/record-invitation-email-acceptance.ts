import type { drizzle } from 'drizzle-orm/d1'
import { invitationEmailAcceptances } from '../../../database/schema/invitation-email-acceptances'

type Database = ReturnType<typeof drizzle>

/** Call only after the provider returns an acceptance ID. */
export async function recordInvitationEmailAcceptance(
  db: Database,
  invitationId: string,
  providerMessageId: string,
  acceptedAt = Date.now(),
): Promise<boolean> {
  if (!providerMessageId.trim()) {
    throw new Error('Email provider acceptance ID is required')
  }

  const inserted = await db.insert(invitationEmailAcceptances)
    .values({ invitationId, providerMessageId, acceptedAt })
    .onConflictDoNothing({ target: invitationEmailAcceptances.invitationId })
    .returning({ invitationId: invitationEmailAcceptances.invitationId })

  return inserted.length === 1
}
