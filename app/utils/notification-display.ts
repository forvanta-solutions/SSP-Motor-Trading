export type NotificationItem = {
  id: string
  eventType: 'reservation_expiry_reminder' | 'handover_review_requested' | 'handover_finalization_approval_needed' | 'sale_payment_verification_requested' | 'import_payment_verification_requested' | 'vehicle_price_approval_needed' | 'manager_sale_draft_approval_needed'
  recordReference: string
  recordId: string
  targetId: string | null
  importReference: string | null
  importStage: string | null
  createdAt: number
  readAt: number | null
}

export function notificationTitle(notice: NotificationItem) {
  switch (notice.eventType) {
    case 'reservation_expiry_reminder': return `Reservation ${notice.recordReference} expires soon`
    case 'handover_review_requested': return `Handover for sale ${notice.recordReference} awaits review`
    case 'handover_finalization_approval_needed': return `Manager finalization of sale ${notice.recordReference} needs CEO approval`
    case 'vehicle_price_approval_needed': return `Vehicle ${notice.recordReference} has a price proposal awaiting CEO approval`
    case 'manager_sale_draft_approval_needed': return `Sale ${notice.recordReference} needs CEO draft approval`
    default: return `Payment ${notice.recordReference} was recorded for verification`
  }
}

export function notificationLink(notice: NotificationItem) {
  if (notice.eventType === 'reservation_expiry_reminder') return `/reservations/${notice.recordId}`
  if (notice.eventType === 'handover_review_requested' || notice.eventType === 'handover_finalization_approval_needed') return `/handovers/${notice.recordId}`
  if (notice.eventType === 'sale_payment_verification_requested') return `/sales/${notice.targetId}`
  if (notice.eventType === 'vehicle_price_approval_needed') return `/inventory/vehicles/${notice.recordId}`
  if (notice.eventType === 'manager_sale_draft_approval_needed') return `/sales/${notice.recordId}`
  return `/imports/advances?reference=${encodeURIComponent(notice.importReference ?? '')}&stage=${notice.importStage ?? 'advance'}`
}
