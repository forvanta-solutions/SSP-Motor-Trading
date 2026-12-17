// Customer-facing import milestones, in order. Shared by the tracking API and the public Track vehicle page.
export const importMilestones = [
  ['confirmed', 'Import order confirmed'],
  ['purchased', 'Vehicle purchased'],
  ['billOfLadingApproved', 'Shipping document approved'],
  ['shipped', 'Vehicle shipped'],
  ['arrivedInSriLanka', 'Arrived in Sri Lanka'],
  ['customsCleared', 'Customs cleared'],
  ['branchArrived', 'Arrived at SSP branch'],
] as const
