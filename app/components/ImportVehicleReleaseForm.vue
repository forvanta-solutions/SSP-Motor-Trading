<script setup lang="ts">
import { releaseImportSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number, cancelled: boolean }>()
const emit = defineEmits<{ close: [], reload: [], released: [] }>()

const reason = ref('')
const saving = ref(false)
const needsReload = ref(false)
const errorMessage = ref('')

function canLeave() {
  return !saving.value && (!reason.value.trim() || window.confirm('Discard the unsaved release reason?'))
}

onBeforeRouteLeave(canLeave)

async function submit() {
  if (saving.value || needsReload.value) return

  const input = releaseImportSchema.safeParse({ version: props.version, reason: reason.value })
  if (!input.success) {
    errorMessage.value = 'Enter a release reason of up to 500 characters.'
    return
  }
  const confirmation = props.cancelled
    ? `Release the vehicle allocation for cancelled import ${props.reference}?`
    : `Complete import ${props.reference} and release its vehicle to company stock?`
  if (!window.confirm(confirmation)) return

  saving.value = true
  errorMessage.value = ''
  try {
    if (props.cancelled) {
      await $fetch(`/api/imports/${props.importId}/release-cancelled`, { method: 'POST', body: input.data, retry: 0 })
    } else {
      await $fetch(`/api/imports/${props.importId}/release`, { method: 'POST', body: input.data, retry: 0 })
    }
    emit('released')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to release the vehicle.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'Reload the import list and check the vehicle allocation and financial settlement before retrying.'
        : 'Could not confirm release. Reload the list and check the import’s release date before retrying.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">{{ cancelled ? 'Release cancelled import vehicle' : 'Release to company stock' }} · {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <p v-if="cancelled">Resolve all pending payments and refunds before releasing the allocation.</p>
      <UFormField label="Release reason" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || needsReload" required />
      </UFormField>
      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">{{ cancelled ? 'Release vehicle allocation' : 'Release to company stock' }}</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close release form</UButton>
    </template>
  </UCard>
</template>
