import type { UserRole } from './user'

declare module '#auth-utils' {
  interface User {
    id: string
    username: string
    fullName: string
    role: UserRole
    mustChangePassword: boolean
  }

  interface SecureSessionData {
    sessionVersion: number
  }
}

export {}