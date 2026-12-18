<script setup lang="ts">
const props = defineProps<{
  saleId: string
  currentRepresentativeId: string | null
  hasCommissionPolicy: boolean
}>()
const emit = defineEmits<{ updated: [] }>()
const { data, status } = await useFetch('/api/commissions/representatives', { server: false })
const selectedId = ref('')
const reason = ref('')
const saving = ref(false)
const error = ref('')
const message = ref('')
const options = computed(() => data.value?.representatives.map(representative => ({
  label: representative.name, value: representative.id,
})) ?? [])

async function save() {
  if (!selectedId.value || !reason.value.trim() || saving.value) return
  if (!window.confirm('Save this Representative assignment? The reason will be recorded.')) return
  saving.value = true
  error.value = ''
  message.value = ''
  try {
    await $fetch(`/api/sales/${props.saleId}/representative`, {
      method: 'POST',
      body: {
        previousRepresentativeId: props.currentRepresentativeId,
        representativeId: selectedId.value,
        reason: reason.value.trim(),
      },
    })
    selectedId.value = ''
    reason.value = ''
    message.value = 'Representative assignment saved.'
    emit('updated')
  }
  catch {
    error.value = 'Assignment failed. Reload the sale and check its current Representative and handover status.'
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Representative assignment</h2></template>
    <p v-if="!hasCommissionPolicy" role="status">A CEO-created policy effective on the original confirmation date is required before assignment.</p>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading Representatives…" />
    <p v-else-if="status === 'error'" role="alert">Representatives could not be loaded.</p>
    <form v-else class="space-y-3" @submit.prevent="save">
      <UFormField label="Representative" required>
        <USelect v-model="selectedId" :items="options" placeholder="Select Representative" />
      </UFormField>
      <UFormField label="Reason for assignment or change" required>
        <UTextarea v-model="reason" :maxlength="500" />
      </UFormField>
      <UButton type="submit" :disabled="!selectedId || selectedId === currentRepresentativeId || !reason.trim()" :loading="saving">
        Save assignment
      </UButton>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
    </form>
  </UCard>
</template>
