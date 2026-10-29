<script setup lang="ts">
const props = defineProps<{ customerId: string, version: number, refreshing: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const reason = ref('')
const openedVersion = ref<number | null>(null)
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')
const stale = computed(() => openedVersion.value !== null && openedVersion.value !== props.version)

function cancel() {
  openedVersion.value = null
  reason.value = ''
  errorMessage.value = ''
}

watch(() => props.refreshing, (refreshing, wasRefreshing) => {
  if (wasRefreshing && !refreshing && needsReload.value) {
    cancel()
    needsReload.value = false
  }
})

async function restoreCustomer() {
  const version = openedVersion.value
  const explanation = reason.value.trim()
  if (version === null || !explanation || explanation.length > 500 || saving.value || props.refreshing || stale.value || needsReload.value) return

  saving.value = true
  try {
    await $fetch(`/api/customers/${encodeURIComponent(props.customerId)}/restore`, {
      method: 'POST',
      body: { version, reason: explanation },
      retry: 0,
    })
    cancel()
    emit('refresh')
  } catch {
    needsReload.value = true
    errorMessage.value = 'Could not confirm the restore. Reload the customer to check their current status.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Restore customer</h2>
    </template>
    <UButton v-if="openedVersion === null" variant="outline" :disabled="refreshing || needsReload" @click="openedVersion = version">
      Restore customer
    </UButton>
    <form v-else class="space-y-4" @submit.prevent="restoreCustomer">
      <UFormField label="Reason for restoring this customer" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving" required />
      </UFormField>
      <p v-if="stale" role="status">The record changed. Cancel and review the latest details before trying again.</p>
      <div class="flex flex-wrap gap-2">
        <UButton type="submit" :loading="saving" :disabled="saving || refreshing || stale || needsReload || !reason.trim()">
          Confirm restore
        </UButton>
        <UButton type="button" variant="outline" :disabled="saving || needsReload" @click="cancel">Cancel</UButton>
      </div>
    </form>
    <div v-if="needsReload" class="mt-4 space-y-2">
      <p role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton variant="outline" :disabled="refreshing" @click="emit('refresh')">Reload customer</UButton>
    </div>
  </UCard>
</template>
