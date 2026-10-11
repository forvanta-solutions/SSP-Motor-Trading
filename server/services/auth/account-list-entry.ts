import type { users } from '../../../database/schema/users'

type AccountListSource = Pick<typeof users.$inferSelect, 'id' | 'name' | 'username' | 'role' | 'email' | 'activatedAt' | 'disabledAt'>

export function toAccountListEntry(account: AccountListSource) {
  return {
    id: account.id,
    name: account.name,
    username: account.username,
    role: account.role,
    status: account.disabledAt !== null ? 'disabled' : account.activatedAt === null ? 'pending' : 'active',
    isTestAccount: account.email.endsWith('@example.test'),
  }
}
