import { z } from 'zod'

export const dashboardPeriodSchema = z.enum(['7', '30', '90']).transform(value => Number(value))

export const dashboardPeriodOptions = [
  { label: '7 days', value: '7' },
  { label: '30 days', value: '30' },
  { label: '90 days', value: '90' },
]
