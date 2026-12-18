<script setup lang="ts">
import { handoverChecklistKeys, handoverChecklistLabels, saveHandoverSchema } from '../../shared/validation/handover'
import type { HandoverChecklist } from '../../shared/validation/handover'
import { businessTimeZone } from '../../shared/time/colombo'

const props = defineProps<{ saleId: string }>()
const { data: session } = useNuxtData<{ role: string }>('account-layout-session')
const endpoint = computed(() => `/api/sales/${props.saleId}/handover` as const)
const { data, status, refresh } = await useFetch(endpoint, { server: false })
const options = [
  { label: 'Pending', value: 'pending' },
  { label: 'Complete', value: 'complete' },
  { label: 'Not applicable', value: 'not_applicable' },
]
const draftVersion = ref(0)
const collectorName = ref('')
const collectorId = ref('')
const collectorPhone = ref('')
const collectorRelationship = ref('')
const mileage = ref<number | undefined>()
const delivery = ref('')
const checklist = reactive(Object.fromEntries(handoverChecklistKeys.map(key => [key, 'pending'])) as HandoverChecklist)
const saving = ref(false)
const submitting = ref(false)
const reviewing = ref(false)
const approvingFinalization = ref(false)
const finalizing = ref(false)
const selectedManager = ref('')
const { data: managers, execute: loadManagers } = await useFetch(
  () => `/api/sales/${props.saleId}/handover/managers` as const,
  { server: false, immediate: false },
)
const { data: readiness, execute: loadReadiness, refresh: refreshReadiness } = await useFetch(
  () => `/api/sales/${props.saleId}/handover/readiness` as const,
  { server: false, immediate: false },
)
watch(() => session.value?.role, (role) => {
  if (role === 'ceo') void loadManagers()
  if (role === 'ceo' || role === 'manager') void loadReadiness()
}, { immediate: true })
const readinessLabels = {
  confirmed: 'Confirmed sale', allocated: 'Sale vehicle allocation', arrived: 'Branch arrival',
  clearance: 'Customs clearance', reviewed: 'Approved handover review',
  checklist: 'Completed checklist', deliveryTime: 'Delivery time',
  advance: 'Verified advance', downPayment: 'Verified down payment',
  exactSettlement: 'Exact full verified settlement',
}
const reviewDecision = ref<'approve' | 'reject'>('approve')
const reviewReason = ref('')
const submitted = computed(() => data.value?.draft?.submitted === true && data.value.draft.reviewDecision !== 'reject')
const message = ref('')
const failed = ref(false)
const deliveryFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: businessTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

watch(data, (result) => {
  const draft = result?.draft
  draftVersion.value = draft?.version ?? 0
  collectorName.value = draft?.collectorName ?? ''
  collectorId.value = ''
  collectorPhone.value = draft?.collectorPhone ?? ''
  collectorRelationship.value = draft?.collectorRelationship ?? ''
  mileage.value = draft?.mileage
  delivery.value = draft?.deliveredAt == null ? '' : deliveryFormat.format(draft.deliveredAt).replace(' ', 'T')
  for (const key of handoverChecklistKeys) checklist[key] = draft?.checklist[key] ?? 'pending'
}, { immediate: true })

async function save() {
  if (saving.value || submitted.value || status.value !== 'success') return
  const input = saveHandoverSchema.safeParse({
    version: draftVersion.value,
    collectorName: collectorName.value,
    collectorId: collectorId.value.trim() || undefined,
    collectorPhone: collectorPhone.value,
    collectorRelationship: collectorRelationship.value,
    mileage: mileage.value,
    deliveredAt: delivery.value ? `${delivery.value}:00+05:30` : null,
    checklist,
  })
  failed.value = true
  if (!input.success) {
    message.value = 'Enter the required collector details, valid delivery time if known, and mileage.'
    return
  }
  saving.value = true
  try {
    const result = await $fetch(endpoint.value, { method: 'POST', body: input.data })
    draftVersion.value = result.version
    collectorId.value = ''
    message.value = 'Handover draft saved.'
    failed.value = false
  }
  catch {
    message.value = 'Draft could not be saved. Reload the draft if another user changed it, or check whether the sale is still confirmed.'
  }
  finally {
    saving.value = false
  }
}

async function submit() {
  if (submitting.value || submitted.value || !draftVersion.value) return
  if (!window.confirm('Submit this handover for review? The draft will be locked.')) return
  submitting.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/handover/submit`, {
      method: 'POST', body: { version: draftVersion.value },
    })
    await refresh()
    await refreshReadiness()
    failed.value = false
    message.value = 'Handover submitted for review.'
  }
  catch {
    failed.value = true
    message.value = 'Submission failed. Reload and check the completed checklist, arrival, clearance, and delivery time.'
  }
  finally {
    submitting.value = false
  }
}

async function review() {
  if (reviewing.value || !submitted.value || data.value?.draft?.reviewDecision) return
  reviewing.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/handover/review`, {
      method: 'POST',
      body: { version: draftVersion.value, decision: reviewDecision.value, reason: reviewReason.value },
    })
    await refresh()
    await refreshReadiness()
    failed.value = false
    message.value = reviewDecision.value === 'approve' ? 'Review approved.' : 'Review rejected. Preparation can resume.'
    reviewReason.value = ''
  }
  catch {
    failed.value = true
    message.value = 'Review failed. Enter a reason for rejection and reload if this version was already reviewed.'
  }
  finally {
    reviewing.value = false
  }
}

async function approveManagerFinalization() {
  if (!selectedManager.value || approvingFinalization.value) return
  approvingFinalization.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/handover/finalization-approval`, {
      method: 'POST', body: { version: draftVersion.value, managerId: selectedManager.value },
    })
    failed.value = false
    message.value = 'Manager finalization approved for this handover version.'
  }
  catch {
    failed.value = true
    message.value = 'Approval failed. Reload and check the Manager and current handover review.'
  }
  finally {
    approvingFinalization.value = false
  }
}

async function finalize() {
  if (finalizing.value || !readiness.value?.ready || data.value?.draft?.completed) return
  if (!window.confirm('Finalize this handover and record vehicle delivery?')) return
  finalizing.value = true
  try {
    await $fetch(`/api/sales/${props.saleId}/handover/finalize`, {
      method: 'POST', body: { version: draftVersion.value },
    })
    await refresh()
    failed.value = false
    message.value = 'Handover finalized.'
  }
  catch {
    failed.value = true
    message.value = 'Finalization blocked. Reload and check settlement, documents, and approvals.'
    await refreshReadiness()
  }
  finally {
    finalizing.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Handover preparation</h2></template>
    <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading handover draft…" />
    <p v-else-if="status === 'error'" role="alert">Handover draft could not be loaded.</p>
    <form v-else class="space-y-4" @submit.prevent="save">
      <p v-if="submitted" role="status">Submitted for review.</p>
      <p v-if="data?.draft?.reviewDecision === 'reject'" role="status">Review rejected. {{ data.draft.reviewReason }}</p>
      <p v-if="data?.draft?.reviewDecision === 'approve'" role="status">Review approved.</p>
      <p v-if="data?.draft?.completed" role="status">Handover completed.</p>
      <UButton
        v-if="data?.draft?.completed && (session?.role === 'ceo' || session?.role === 'manager')"
        :to="`/api/sales/${saleId}/handover/acknowledgement-preview.pdf`"
        target="_blank"
        variant="outline"
      >Download internal acknowledgement preview</UButton>
      <div v-if="readiness && (session?.role === 'ceo' || session?.role === 'manager')" class="space-y-2">
        <p class="font-medium">Finalization readiness</p>
        <ul class="grid gap-1 sm:grid-cols-2">
          <li v-for="(met, key) in readiness.checks" :key="key">
            {{ met ? '✓' : 'Pending' }} {{ readinessLabels[key as keyof typeof readinessLabels] }}
          </li>
        </ul>
      </div>
      <fieldset :disabled="saving || submitted" class="grid gap-4 sm:grid-cols-2">
        <UFormField label="Collector name" required><UInput v-model="collectorName" autocomplete="off" /></UFormField>
        <UFormField label="Collector ID" :required="draftVersion === 0" :hint="draftVersion ? 'Leave blank to retain saved ID' : undefined">
          <UInput v-model="collectorId" autocomplete="off" />
        </UFormField>
        <UFormField label="Collector phone" required><UInput v-model="collectorPhone" type="tel" /></UFormField>
        <UFormField label="Relationship for third-party collection"><UInput v-model="collectorRelationship" /></UFormField>
        <UFormField label="Mileage" required><UInputNumber v-model="mileage" :min="0" /></UFormField>
        <UFormField label="Actual delivery time (Sri Lanka)" hint="Enter when known">
          <UInput v-model="delivery" type="datetime-local" />
        </UFormField>
      </fieldset>
      <fieldset :disabled="saving || submitted" class="grid gap-4 sm:grid-cols-2">
        <legend class="mb-2 font-medium">Checklist</legend>
        <UFormField v-for="key in handoverChecklistKeys" :key="key" :label="handoverChecklistLabels[key]">
          <USelect v-model="checklist[key]" :items="options" />
        </UFormField>
      </fieldset>
      <UButton v-if="!submitted" type="submit" :loading="saving">Save draft</UButton>
      <UButton v-if="draftVersion && !submitted" type="button" variant="outline" :loading="submitting" @click="submit">Submit for review</UButton>
      <div v-if="submitted && !data?.draft?.reviewDecision && (session?.role === 'ceo' || session?.role === 'manager')" class="space-y-3">
        <UFormField label="Review decision"><USelect v-model="reviewDecision" :items="[{ label: 'Approve', value: 'approve' }, { label: 'Reject', value: 'reject' }]" /></UFormField>
        <UFormField label="Review reason" :required="reviewDecision === 'reject'"><UTextarea v-model="reviewReason" /></UFormField>
        <UButton type="button" :loading="reviewing" @click="review">Record review</UButton>
      </div>
      <div v-if="data?.draft?.reviewDecision === 'approve' && session?.role === 'ceo'" class="space-y-3">
        <UFormField label="Manager authorized to finalize">
          <USelect v-model="selectedManager" :items="managers?.managers.map(manager => ({ label: manager.name, value: manager.id })) ?? []" />
        </UFormField>
        <UButton type="button" variant="outline" :disabled="!selectedManager" :loading="approvingFinalization" @click="approveManagerFinalization">
          Approve Manager finalization
        </UButton>
      </div>
      <UButton
        v-if="readiness?.ready && !data?.draft?.completed && (session?.role === 'ceo' || session?.role === 'manager')"
        type="button" color="primary" :loading="finalizing" @click="finalize">Finalize handover</UButton>
      <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
    </form>
    <UButton v-if="status === 'error' || failed" class="mt-3" variant="outline" :disabled="saving" @click="refresh()">
      Reload saved draft
    </UButton>
  </UCard>
</template>
