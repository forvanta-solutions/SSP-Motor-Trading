export interface EnquiryInboxPage {
  enquiries: {
    id: string
    reference: string
    channel: 'walk-in' | 'phone' | 'website' | 'whatsapp'
    name: string
    createdAt: number
    status: string
  }[]
  hasNextPage: boolean
}

export type EnquiryDetails = Omit<EnquiryInboxPage['enquiries'][number], 'status'> & {
  phone: string | null
  email: string | null
  message: string
  customerReference: string | null
  vehicleReference: string | null
  appointment: { kind: 'showroom' | 'test_drive', preferredAt: number, notes: string | null } | null
  importRequest: { vehicleRequirements: string } | null
}
