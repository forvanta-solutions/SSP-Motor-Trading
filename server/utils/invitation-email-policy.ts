interface InvitationEmailEnv {
  SYNTHETIC_ACCOUNTS_ONLY?: string
}

/**
 * Local and staging environments keep `SYNTHETIC_ACCOUNTS_ONLY=true` so only `@example.test`
 * accounts can be invited. Production leaves it unset so real staff can be onboarded.
 */
export function isInvitationEmailAllowed(env: InvitationEmailEnv | undefined, email: string): boolean {
  return env?.SYNTHETIC_ACCOUNTS_ONLY !== 'true' || email.toLowerCase().endsWith('@example.test')
}
