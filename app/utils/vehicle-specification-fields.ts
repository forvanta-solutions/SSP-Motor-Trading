export const vehicleTextSpecifications = [
  { key: 'category', label: 'Category' },
  { key: 'bodyType', label: 'Body type' },
  { key: 'exteriorColor', label: 'Exterior color' },
  { key: 'interiorColor', label: 'Interior color' },
  { key: 'fuelType', label: 'Fuel type' },
  { key: 'transmission', label: 'Transmission' },
  { key: 'drivetrain', label: 'Drivetrain' },
  { key: 'condition', label: 'Condition' },
  { key: 'originCountry', label: 'Origin country' },
  { key: 'auctionGrade', label: 'Auction grade' },
] as const

export const vehicleNumericSpecifications = [
  { key: 'engineCapacityCc', label: 'Engine capacity (cc)' },
  { key: 'mileageKm', label: 'Mileage (km)' },
  { key: 'seatCount', label: 'Seats' },
  { key: 'electricRangeKm', label: 'Electric range (km)' },
  { key: 'batteryCapacityKwh', label: 'Battery capacity (kWh)', decimal: true },
] as const

type TextKey = typeof vehicleTextSpecifications[number]['key']
type NumericKey = typeof vehicleNumericSpecifications[number]['key']
export type VehicleSpecifications = Partial<Record<TextKey, string | null> & Record<NumericKey, number | null>>

export function specificationDraft(source: VehicleSpecifications = {}) {
  return {
    category: source.category?.toString() ?? '',
    bodyType: source.bodyType?.toString() ?? '',
    exteriorColor: source.exteriorColor?.toString() ?? '',
    interiorColor: source.interiorColor?.toString() ?? '',
    fuelType: source.fuelType?.toString() ?? '',
    transmission: source.transmission?.toString() ?? '',
    drivetrain: source.drivetrain?.toString() ?? '',
    engineCapacityCc: source.engineCapacityCc?.toString() ?? '',
    mileageKm: source.mileageKm?.toString() ?? '',
    seatCount: source.seatCount?.toString() ?? '',
    condition: source.condition ?? '',
    originCountry: source.originCountry ?? '',
    auctionGrade: source.auctionGrade ?? '',
    electricRangeKm: source.electricRangeKm?.toString() ?? '',
    batteryCapacityKwh: source.batteryCapacityKwh?.toString() ?? '',
  }
}

export function specificationPayload(draft: ReturnType<typeof specificationDraft>) {
  return {
    ...draft,
    engineCapacityCc: draft.engineCapacityCc.trim() ? Number(draft.engineCapacityCc) : null,
    mileageKm: draft.mileageKm.trim() ? Number(draft.mileageKm) : null,
    seatCount: draft.seatCount.trim() ? Number(draft.seatCount) : null,
    electricRangeKm: draft.electricRangeKm.trim() ? Number(draft.electricRangeKm) : null,
    batteryCapacityKwh: draft.batteryCapacityKwh.trim() ? Number(draft.batteryCapacityKwh) : null,
  }
}
