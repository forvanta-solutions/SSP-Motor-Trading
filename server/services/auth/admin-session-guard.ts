// Bind the token digest, current time, and current time in that order.
export const activeAdminSession = `
  EXISTS (
    SELECT 1
    FROM user_sessions
    JOIN users AS inviter ON inviter.id = user_sessions.user_id
    WHERE user_sessions.token_digest = ?
      AND user_sessions.created_at <= ?
      AND user_sessions.expires_at > ?
      AND user_sessions.revoked_at IS NULL
      AND user_sessions.mfa_verified_at IS NOT NULL
      AND inviter.role = 'admin'
      AND inviter.activated_at IS NOT NULL
      AND inviter.disabled_at IS NULL
  )
`
