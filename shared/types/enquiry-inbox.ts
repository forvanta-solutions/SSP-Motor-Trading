export interface EnquiryInboxPage {
  enquiries: {
    id: string
    reference: string
    channel: 'walk-in' | 'phone' | 'website' | 'whatsapp'
    name: string
    createdAt: number
  }[]
  hasNextPage: boolean
}

export type EnquiryDetails = EnquiryInboxPage['enquiries'][number] & {
  phone: string | null
  email: string | null
  message: string
  customerReference: string | null
  vehicleReference: string | null
}
