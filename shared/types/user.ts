export const USER_ROLES = [
  'admin',
  'ceo',
  'manager',
  'staff',
  'representative'
] as const

export type UserRole = typeof USER_ROLES[number]

export interface User {
  id: string
  full_name: string
  username: string
  email: string
  role: UserRole
  is_active: number
  must_change_password: number
  session_version: number
  created_by: string | null
  created_at: string
  updated_at: string
  last_login_at: string | null
}

export interface UserRecord extends User {
  password_hash: string
}

export const ROLE_DASHBOARDS: Record<UserRole, string> = {
  admin: '/admin',
  ceo: '/ceo',
  manager: '/manager',
  staff: '/staff',
  representative: '/representative'
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  ceo: 'CEO',
  manager: 'Manager',
  staff: 'Staff',
  representative: 'Representative'
}