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
