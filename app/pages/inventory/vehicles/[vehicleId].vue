<script setup lang="ts">
import { formatLkrForDisplay, formatLkrMinorUnits } from '../../../../shared/money/lkr'
import { businessTimeZone, formatColomboDateInput } from '../../../../shared/time/colombo'
import { vehicleIdentitySchema } from '../../../../shared/validation/vehicle-identity'
import { vehiclePriceSchema } from '../../../../shared/validation/vehicle-price'
import { listingDraft, listingPayload } from '../../../utils/vehicle-listing-fields'
import { specificationDraft, specificationPayload, vehicleNumericSpecifications, vehicleTextSpecifications } from '../../../utils/vehicle-specification-fields'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Vehicle details', robots: 'noindex, nofollow' })

const route = useRoute()
const vehicleId = computed(() => encodeURIComponent(String(route.params.vehicleId)))
const { data: vehicle, status, error, refresh } = await useAsyncData('operational-vehicle-details', () =>
  $fetch(`/api/inventory/vehicles/${vehicleId.value}`), {
  server: false,
  watch: [() => route.params.vehicleId],
})
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const canEdit = computed(() => session.value?.role === 'ceo' || session.value?.role === 'staff')
const draft = ref<{
  branchId: string
  make: string
  model: string
  grade: string
  chassis: string
  registration: string
  manufactureYear: string
  firstRegistrationYear: string
  version: number
} | null>(null)
const branchOptions = ref<{ label: string, value: string }[]>([])
const specifications = ref(specificationDraft())
const listing = ref(listingDraft())
const specificationFields = [...vehicleTextSpecifications, ...vehicleNumericSpecifications]
const milestoneDateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: businessTimeZone,
})

function formatMilestoneDate(timestamp: number | null) {
  return timestamp === null ? 'Not recorded' : milestoneDateFormatter.format(timestamp)
}
const busy = ref(false)
const message = ref('')
const editError = ref('')
const arrivalDate = ref('')
const canRecordBranchArrival = computed(() => {
  const current = vehicle.value
  return current?.branchArrivedAt === null
    && !current.importOnHold && !current.importCancelled
    && (!current.requiresCustomsClearance || current.customsClearedAt !== null)
})
const earliestBranchArrival = computed(() => {
  const current = vehicle.value
  return current?.requiresCustomsClearance && current.customsClearedAt !== null
    ? formatColomboDateInput(current.customsClearedAt)
    : undefined
})
const arrivalVersion = ref<number | null>(null)
const arrivalError = ref('')
const priceDraft = ref<{ version: number, amount: string, reason: string } | null>(null)
const priceError = ref('')

function startPriceEdit() {
  if (!vehicle.value || busy.value) return

  const { version, approvedPriceMinor } = vehicle.value
  priceDraft.value = {
    version,
    amount: approvedPriceMinor === null ? '' : formatLkrMinorUnits(approvedPriceMinor),
    reason: '',
  }
  priceError.value = ''
  message.value = ''
}

async function cancelPriceEdit() {
  priceDraft.value = null
  priceError.value = ''
  await refresh()
}

async function savePrice() {
  const entry = priceDraft.value
  if (!entry || busy.value) return

  const result = vehiclePriceSchema.safeParse(entry)
  if (!result.success) {
    priceError.value = result.error.issues[0]?.message ?? 'Check the price and reason.'
    return
  }

  const id = vehicleId.value
  busy.value = true
  priceError.value = ''
  try {
    await $fetch(`/api/inventory/vehicles/${id}/approved-price`, {
      method: 'POST',
      body: { ...entry, reason: result.data.reason },
    })
    if (id !== vehicleId.value) return

    priceDraft.value = null
    message.value = 'Approved selling price saved.'
    await refresh()
  } catch (error: unknown) {
    if (id !== vehicleId.value) return

    const conflict = error instanceof Error && 'statusCode' in error && error.statusCode === 409
    priceError.value = conflict
      ? 'The vehicle or session changed. Cancel and reload before trying again.'
      : 'Could not save the approved price. Check your session and try again.'
  } finally {
    busy.value = false
  }
}

watch(vehicleId, () => {
  draft.value = null
  message.value = ''
  editError.value = ''
  closeArrivalForm()
  priceDraft.value = null
  priceError.value = ''
})

function closeArrivalForm() {
  arrivalDate.value = ''
  arrivalVersion.value = null
  arrivalError.value = ''
}

async function cancelArrival() {
  closeArrivalForm()
  await refresh()
}

function startArrival() {
  if (busy.value || !vehicle.value || !canRecordBranchArrival.value) return

  message.value = ''
  editError.value = ''
  arrivalVersion.value = vehicle.value.version
}

async function saveArrival() {
  const version = arrivalVersion.value
  if (busy.value || version === null || !arrivalDate.value) return
  if (earliestBranchArrival.value && arrivalDate.value < earliestBranchArrival.value) {
    arrivalError.value = 'Enter an arrival date on or after customs clearance.'
    return
  }

  const id = vehicleId.value
  busy.value = true
  arrivalError.value = ''
  try {
    await $fetch(`/api/inventory/vehicles/${id}/branch-arrival`, {
      method: 'POST',
      body: { version, arrivalDate: arrivalDate.value },
    })
    if (id !== vehicleId.value) return

    closeArrivalForm()
    message.value = 'Branch arrival recorded.'
    await refresh()
  } catch (error: unknown) {
    if (id !== vehicleId.value) return

    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 409) {
      arrivalError.value = 'Reload the vehicle and check its arrival status and customs clearance date.'
    } else if (code === 400) {
      arrivalError.value = 'Enter a valid arrival date that is today or earlier in Sri Lanka.'
    } else {
      arrivalError.value = 'Could not record branch arrival. Check your session and try again.'
    }
  } finally {
    busy.value = false
  }
}

async function startEdit() {
  const current = vehicle.value
  if (!current || busy.value) return

  const id = vehicleId.value
  busy.value = true
  message.value = ''
  editError.value = ''
  try {
    const branches = await $fetch('/api/inventory/branches')
    if (id !== vehicleId.value) return

    branchOptions.value = branches.map(branch => ({ label: branch.name, value: branch.id }))
    specifications.value = specificationDraft(current)
    listing.value = listingDraft(current)
    draft.value = {
      branchId: current.branchId,
      make: current.make,
      model: current.model,
      grade: current.grade ?? '',
      chassis: current.chassis ?? '',
      registration: current.registration ?? '',
      manufactureYear: current.manufactureYear?.toString() ?? '',
      firstRegistrationYear: current.firstRegistrationYear?.toString() ?? '',
      version: current.version,
    }
  } catch {
    if (id === vehicleId.value) editError.value = 'Could not load branches. Try again.'
  } finally {
    busy.value = false
  }
}

async function saveEdit() {
  if (!draft.value || busy.value) return

  const { version, ...identity } = draft.value
  const input = vehicleIdentitySchema.safeParse({
    ...identity,
    ...specificationPayload(specifications.value),
    ...listingPayload(listing.value),
    manufactureYear: identity.manufactureYear ? Number(identity.manufactureYear) : null,
    firstRegistrationYear: identity.firstRegistrationYear ? Number(identity.firstRegistrationYear) : null,
  })
  if (!input.success) {
    editError.value = 'Check the branch and vehicle identity fields.'
    return
  }

  const id = vehicleId.value
  busy.value = true
  editError.value = ''
  try {
    await $fetch(`/api/inventory/vehicles/${id}/identity`, {
      method: 'POST',
      body: { ...input.data, version },
    })
    clearNuxtData('operational-vehicle-list')
    if (id !== vehicleId.value) return

    draft.value = null
    message.value = 'Vehicle identity updated.'
    await refresh()
  } catch (error: unknown) {
    if (id !== vehicleId.value) return
    const conflict = error instanceof Error && 'statusCode' in error && error.statusCode === 409
    editError.value = conflict
      ? 'The vehicle changed or the chassis is already registered. Check the chassis or reload the latest record before editing again.'
      : 'Could not save the vehicle identity. Check your session and try again.'
  } finally {
    busy.value = false
  }
}

async function cancelEdit() {
  draft.value = null
  editError.value = ''
  await refresh()
}
</script>

<template>
  <main class="v1-page workspace-page vehicle-record-page">
    <NuxtLink to="/inventory/vehicles" class="workspace-back">← Back to inventory</NuxtLink>
    <p v-if="status === 'pending' || status === 'idle'" class="public-state"><SspWheelLoader inline label="Loading vehicle…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>{{ error.statusCode === 404 ? 'Vehicle not found' : 'Vehicle unavailable' }}</h2>
      <p role="alert">{{ error.statusCode === 404 ? 'Vehicle not found.' : 'Vehicle details are unavailable. Check your session and permissions.' }}</p>
    </div>
    <template v-else-if="vehicle">
      <header class="workspace-hero vehicle-record-hero">
        <p class="eyebrow">VEHICLE RECORD · {{ vehicle.reference }}</p>
        <h1>{{ [vehicle.manufactureYear, vehicle.make, vehicle.model, vehicle.grade].filter(Boolean).join(' ') }}</h1>
        <div class="vehicle-record-tags">
          <span v-if="vehicle.availabilityRestriction" class="stock-status" :class="`stock-${vehicle.availabilityRestriction}`">{{ vehicle.availabilityRestriction }}</span>
          <span v-else-if="vehicle.saleFinancialStatus" class="stock-status" :class="vehicle.saleFinancialStatus === 'sale_in_progress' ? 'stock-sale' : `stock-${vehicle.saleFinancialStatus}`">{{ vehicle.saleFinancialStatus === 'handed_over' ? 'Handed over' : vehicle.saleFinancialStatus === 'sold' ? 'Sold' : 'Sale in progress' }}</span>
          <span v-else class="stock-status stock-available">Available</span>
          <span class="publication-status" :class="vehicle.publishedAt ? 'publication-published' : 'publication-draft'">{{ vehicle.publishedAt ? 'Published' : 'Draft' }}</span>
          <span v-if="vehicle.importOnHold || vehicle.importCancelled" class="stock-status stock-archived">Import {{ vehicle.importCancelled ? 'cancelled' : 'on hold' }}</span>
          <strong class="vehicle-record-price">{{ vehicle.approvedPriceMinor === null ? 'Price not set' : `LKR ${formatLkrForDisplay(vehicle.approvedPriceMinor)}` }}</strong>
        </div>
      </header>
      <div class="vehicle-record-grid">
        <div class="vehicle-record-main">
          <section class="reservation-detail record-card" aria-labelledby="vehicle-identity-heading">
            <div class="reservation-detail-heading"><div><p class="eyebrow">IDENTITY</p><h2 id="vehicle-identity-heading">Vehicle details</h2></div></div>
            <dl>
              <div><dt>Reference</dt><dd class="break-all">{{ vehicle.reference }}</dd></div>
              <div><dt>Make</dt><dd class="break-all">{{ vehicle.make }}</dd></div>
              <div><dt>Model</dt><dd class="break-all">{{ vehicle.model }}</dd></div>
              <div><dt>Grade</dt><dd class="break-all">{{ vehicle.grade ?? 'Not recorded' }}</dd></div>
              <div><dt>Chassis</dt><dd class="break-all">{{ vehicle.chassis ?? 'Not recorded' }}</dd></div>
              <div><dt>Registration</dt><dd class="break-all">{{ vehicle.registration ?? 'Not recorded' }}</dd></div>
              <div><dt>Manufacture year</dt><dd>{{ vehicle.manufactureYear ?? 'Not recorded' }}</dd></div>
              <div><dt>First registration year</dt><dd>{{ vehicle.firstRegistrationYear ?? 'Not recorded' }}</dd></div>
              <div><dt>Branch</dt><dd class="break-all">{{ vehicle.branch }}</dd></div>
              <div><dt>Branch arrival</dt><dd>{{ formatMilestoneDate(vehicle.branchArrivedAt) }}</dd></div>
              <div><dt>Customs clearance</dt><dd>{{ formatMilestoneDate(vehicle.customsClearedAt) }}</dd></div>
              <div><dt>Availability restriction</dt><dd class="capitalize">{{ vehicle.availabilityRestriction ?? 'None' }}</dd></div>
              <div><dt>Approved selling price</dt><dd>{{ vehicle.approvedPriceMinor === null ? 'Not set' : `LKR ${formatLkrForDisplay(vehicle.approvedPriceMinor)}` }}</dd></div>
            </dl>
          </section>
          <section class="reservation-detail record-card" aria-labelledby="vehicle-spec-heading">
            <div class="reservation-detail-heading"><div><p class="eyebrow">SPECIFICATIONS</p><h2 id="vehicle-spec-heading">Specification</h2></div></div>
            <dl>
              <div v-for="field in specificationFields" :key="field.key"><dt>{{ field.label }}</dt><dd class="break-words">{{ vehicle[field.key] ?? 'Not recorded' }}</dd></div>
            </dl>
          </section>
          <section class="reservation-detail record-card" aria-labelledby="vehicle-listing-heading">
            <div class="reservation-detail-heading"><div><p class="eyebrow">PUBLIC LISTING</p><h2 id="vehicle-listing-heading">Listing</h2></div></div>
            <dl>
              <div><dt>Listing title</dt><dd class="break-words">{{ vehicle.listingTitle ?? 'Not recorded' }}</dd></div>
              <div><dt>Listing features</dt><dd class="break-words">{{ vehicle.listingFeatures?.join(', ') || 'Not recorded' }}</dd></div>
              <div><dt>Negotiable</dt><dd>{{ vehicle.negotiable ? 'Yes' : 'No' }}</dd></div>
              <div><dt>Internal video URL</dt><dd class="break-all">{{ vehicle.internalVideoUrl ?? 'Not recorded' }}</dd></div>
            </dl>
            <div><h4>Listing description</h4><p class="whitespace-pre-wrap break-words">{{ vehicle.listingDescription ?? 'Not recorded' }}</p></div>
          </section>
        </div>
        <div class="vehicle-record-side">
          <div v-if="canEdit || session?.role === 'ceo'" class="vehicle-record-actions">
    <UButton v-if="canEdit && status === 'success' && vehicle && !draft && arrivalVersion === null && !priceDraft" :loading="busy" @click="startEdit">
      Edit identity
    </UButton>
    <UButton
      v-if="canEdit && status === 'success' && canRecordBranchArrival && !draft && arrivalVersion === null && !priceDraft"
      variant="outline"
      :disabled="busy"
      @click="startArrival"
    >
      Record branch arrival
    </UButton>
    <UButton
      v-if="session?.role === 'ceo' && status === 'success' && vehicle && !draft && arrivalVersion === null && !priceDraft"
      variant="outline"
      :disabled="busy"
      @click="startPriceEdit"
    >
      Set approved price
    </UButton>
          </div>
    <UCard v-if="session?.role === 'ceo' && priceDraft">
      <template #header>
        <h2 class="text-lg font-semibold">Set approved selling price</h2>
      </template>
      <form class="space-y-4" @submit.prevent="savePrice">
        <UFormField label="Amount in LKR" required>
          <UInput v-model="priceDraft.amount" inputmode="decimal" :disabled="busy" required />
        </UFormField>
        <UFormField label="Reason" required>
          <UTextarea v-model="priceDraft.reason" :maxlength="500" :disabled="busy" required />
        </UFormField>
        <p v-if="priceError" role="alert" class="text-error">{{ priceError }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="busy" :disabled="busy">Save approved price</UButton>
          <UButton type="button" variant="outline" :disabled="busy" @click="cancelPriceEdit">Cancel and reload</UButton>
        </div>
      </form>
    </UCard>
    <UCard v-if="canEdit && arrivalVersion !== null">
      <template #header>
        <h2 class="text-lg font-semibold">Record branch arrival</h2>
      </template>
      <form class="space-y-4" @submit.prevent="saveArrival">
        <UFormField label="Arrival date" hint="Sri Lanka time" required>
          <UInput v-model="arrivalDate" type="date" :min="earliestBranchArrival" :disabled="busy" required />
        </UFormField>
        <p v-if="arrivalError" role="alert" class="text-error">{{ arrivalError }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="busy" :disabled="busy || !arrivalDate">Save arrival</UButton>
          <UButton type="button" variant="outline" :disabled="busy" @click="cancelArrival">Cancel and reload</UButton>
        </div>
      </form>
    </UCard>
    <UCard v-if="canEdit && draft">
      <template #header>
        <h2 class="text-lg font-semibold">Edit vehicle identity</h2>
      </template>
      <form @submit.prevent="saveEdit">
        <fieldset class="space-y-4" :disabled="busy">
          <UFormField label="Branch" required>
            <USelect v-model="draft.branchId" :items="branchOptions" class="w-full" required />
          </UFormField>
          <UFormField label="Make" required>
            <UInput v-model="draft.make" class="w-full" :maxlength="100" required />
          </UFormField>
          <UFormField label="Model" required>
            <UInput v-model="draft.model" class="w-full" :maxlength="100" required />
          </UFormField>
          <UFormField label="Grade">
            <UInput v-model="draft.grade" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Chassis">
            <UInput v-model="draft.chassis" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Registration">
            <UInput v-model="draft.registration" class="w-full" :maxlength="100" />
          </UFormField>
          <UFormField label="Manufacture year">
            <UInput v-model="draft.manufactureYear" class="w-full" inputmode="numeric" pattern="[1-9][0-9]{3}" :maxlength="4" />
          </UFormField>
          <UFormField label="First registration year">
            <UInput v-model="draft.firstRegistrationYear" class="w-full" inputmode="numeric" pattern="[1-9][0-9]{3}" :maxlength="4" />
          </UFormField>
          <VehicleSpecificationFields v-model="specifications" />
          <VehicleListingFields v-model="listing" />
          <div class="flex flex-wrap gap-2">
            <UButton type="submit" :loading="busy">Save identity</UButton>
            <UButton type="button" variant="outline" @click="cancelEdit">Discard and reload</UButton>
          </div>
        </fieldset>
      </form>
    </UCard>
    <p v-if="editError" role="alert" class="text-error">{{ editError }}</p>
    <p v-if="message" role="status">{{ message }}</p>
    <VehicleReservationForm
      v-if="status === 'success' && vehicle && session && ['ceo', 'manager', 'staff'].includes(session.role)
        && vehicle.approvedPriceMinor !== null && vehicle.availabilityRestriction === null"
      :key="`vehicle-reservation-${vehicleId}`"
      :vehicle-id="String(route.params.vehicleId)"
    />
    <VehiclePublication
      v-if="vehicle && session"
      :key="`publication-${vehicleId}`"
      :vehicle-id="String(route.params.vehicleId)"
      :version="vehicle.version"
      :published-at="vehicle.publishedAt"
      :approved-price-minor="vehicle.approvedPriceMinor"
      :availability-restriction="vehicle.availabilityRestriction"
      :can-edit="canEdit"
      @changed="refresh()"
      @reload="refresh()"
    />
    <VehicleAuctionSheet
      v-if="vehicle && session"
      :key="`auction-sheet-${vehicleId}`"
      :vehicle-id="String(route.params.vehicleId)"
      :version="vehicle.version"
      :has-sheet="vehicle.hasAuctionSheet"
      :can-upload="canEdit"
      @saved="refresh()"
    />
    <VehiclePhotoGallery
      v-if="status === 'success' && vehicle && session"
      :key="`vehicle-photos-${vehicleId}`"
      :vehicle-id="String(route.params.vehicleId)"
      :can-upload="canEdit"
    />
    <VehicleApprovedPriceHistory
      v-if="vehicle && session?.role === 'ceo'"
      :key="`price-history-${vehicleId}`"
      :vehicle-id="String(route.params.vehicleId)"
      :version="vehicle.version"
    />
    <VehiclePriceProposals
      v-if="vehicle && (session?.role === 'manager' || session?.role === 'ceo')"
      :key="vehicleId"
      :vehicle-id="String(route.params.vehicleId)"
      :version="vehicle.version"
      :can-decide="session.role === 'ceo'"
      @decided="refresh()"
    />
        </div>
      </div>
    </template>
  </main>
</template>
