<script setup lang="ts">
import { changeImportHoldSchema } from '../../shared/validation/vehicle-import'

const props = defineProps<{ importId: string, reference: string, version: number, action: 'hold' | 'resume' }>()
const emit = defineEmits<{ close: [], reload: [], saved: [] }>()
const actionLabel = computed(() => props.action === 'hold' ? 'Place on hold' : 'Resume import')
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

  const input = changeImportHoldSchema.safeParse({ version: props.version, action: props.action, reason: reason.value })
  if (!input.success) {
    errorMessage.value = 'Enter a reason of up to 500 characters.'
    return
  }
  const prompt = props.action === 'hold' ? 'Place this import on hold' : 'Resume this import'
  if (!window.confirm(`${prompt} (${props.reference})?`)) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/imports/${props.importId}/hold`, { method: 'POST', body: input.data, retry: 0 })
    emit('saved')
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (code === 400) {
      errorMessage.value = 'Check the reason and try again.'
    } else if (code === 401 || code === 403) {
      errorMessage.value = 'Sign in as CEO to hold or resume an import.'
    } else {
      needsReload.value = true
      errorMessage.value = 'Could not confirm the change. Reload imports and check the current hold status.'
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
    <form class="space-y-4" @submit.prevent="submit">
      <UFormField label="Reason" required>
        <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || needsReload" required />
      </UFormField>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton v-if="needsReload" type="button" variant="outline" @click="emit('reload')">Reload imports</UButton>
      <UButton v-else type="submit" :loading="saving" :disabled="saving">{{ actionLabel }}</UButton>
    </form>
    <template #footer>
      <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && emit('close')">Close form</UButton>
    </template>
  </UCard>
</template>
