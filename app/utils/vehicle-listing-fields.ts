interface VehicleListing {
  listingTitle: string | null
  listingDescription: string | null
  listingFeatures: string[] | null
  negotiable: boolean
  internalVideoUrl: string | null
}

export function listingDraft(source?: VehicleListing) {
  return {
    listingTitle: source?.listingTitle ?? '',
    listingDescription: source?.listingDescription ?? '',
    listingFeatures: source?.listingFeatures?.join('\n') ?? '',
    negotiable: source?.negotiable ?? false,
    internalVideoUrl: source?.internalVideoUrl ?? '',
  }
}

export function listingPayload(draft: ReturnType<typeof listingDraft>) {
  const features = draft.listingFeatures.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return {
    ...draft,
    listingFeatures: features.length ? features : null,
    internalVideoUrl: draft.internalVideoUrl.trim() || null,
  }
}
