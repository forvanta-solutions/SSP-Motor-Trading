<script setup lang="ts">
import { cancelImportSchema, changeImportHoldSchema, revokeImportTrackingSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number, action: 'hold' | 'resume' | 'cancel' | 'revoke-tracking' }>()
const emit = defineEmits<{ close: [], reload: [], saved: [] }>()
const actionLabels = {
  hold: 'Place on hold',
  resume: 'Resume import',
  cancel: 'Cancel import',
  'revoke-tracking': 'Revoke customer tracking',
}
const endpoints = { hold: 'hold', resume: 'hold', cancel: 'cancel', 'revoke-tracking': 'revoke-tracking' } as const
const actionLabel = computed(() => actionLabels[props.action])
const reason = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  return !saving.value && (!reason.value.trim() || window.confirm('Discard the unsaved reason?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const body = { version: props.version, reason: reason.value }
  const endpoint = endpoints[props.action]
  const schemas = { cancel: cancelImportSchema, 'revoke-tracking': revokeImportTrackingSchema }
  const input = endpoint === 'hold'
    ? changeImportHoldSchema.safeParse({ ...body, action: props.action })
    : schemas[endpoint].safeParse(body)
  if (!input.success) {
    errorMessage.value = 'Enter a reason of up to 500 characters.'
    return
  }
  if (!window.confirm(`${actionLabel.value} ${props.reference}?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/${endpoint}`, { method: 'POST', body: input.data, retry: 0 })
    emit('saved')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the reason and try again.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to change the import status.'
    } else {
      needsReload.value = true
      errorMessage.value = 'Could not confirm the change. Reload imports and check the current status before trying again.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">{{ actionLabel }} · {{ reference }}</h2>
    </template>
    <p v-if="action === 'cancel'" class="mb-4 text-sm">
      Cancellation stops the import workflow. Any vehicle allocation and payment history will be retained.
    </p>
    <p v-else-if="action === 'revoke-tracking'" class="mb-4 text-sm">
      Revocation disables customer tracking for this import. Internal milestones can still be recorded.
    </p>
    <form class="space-y-4" @submit.prevent="submit">
      <UFormField label="Reason" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || needsReload" required />
      </UFormField>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :color="action === 'cancel' || action === 'revoke-tracking' ? 'error' : 'primary'" :loading="saving" :disabled="saving">{{ actionLabel }}</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>
