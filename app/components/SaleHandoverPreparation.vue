<script setup lang="ts">
import { handoverChecklistKeys, handoverChecklistLabels, saveHandoverSchema } from '../../shared/validation/handover'
import type { HandoverChecklist } from '../../shared/validation/handover'
import { businessTimeZone } from '../../shared/time/colombo'

const props = defineProps<{ saleId: string }>()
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
const submitted = computed(() => data.value?.draft?.submitted === true)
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
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Handover preparation</h2></template>
    <p v-if="status === 'idle' || status === 'pending'" role="status">Loading handover draft…</p>
    <p v-else-if="status === 'error'" role="alert">Handover draft could not be loaded.</p>
    <form v-else class="space-y-4" @submit.prevent="save">
      <p v-if="submitted" role="status">Submitted for review.</p>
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
      <p v-if="message" :role="failed ? 'alert' : 'status'">{{ message }}</p>
    </form>
    <UButton v-if="status === 'error' || failed" class="mt-3" variant="outline" :disabled="saving" @click="refresh()">
      Reload saved draft
    </UButton>
  </UCard>
</template>
