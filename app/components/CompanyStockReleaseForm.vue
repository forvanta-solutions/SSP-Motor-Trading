<script setup lang="ts">
import { releaseCompanyStockImportSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number }>()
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

  const input = releaseCompanyStockImportSchema.safeParse({ version: props.version, reason: reason.value })
  if (!input.success) {
    errorMessage.value = 'Enter a release reason of up to 500 characters.'
    return
  }
  if (!window.confirm(`Complete import ${props.reference} and release its vehicle to company stock?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/release`, { method: 'POST', body: input.data, retry: 0 })
    emit('released')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to release company stock.'
    } else {
      needsReload.value = true
      errorMessage.value = code === 409
        ? 'This import is no longer eligible for release. Reload the list and check the import and vehicle status.'
        : 'Could not confirm release. Reload the list and check the Completed filter before retrying.'
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Release company stock for {{ reference }}</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submit">
      <UFormField label="Release reason" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || needsReload" required />
      </UFormField>
      <p v-if="errorMessage" class="text-error" role="alert">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">Release to company stock</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close release form</UButton>
    </template>
  </UCard>
</template>
