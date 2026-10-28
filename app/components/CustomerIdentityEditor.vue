<script setup lang="ts">
import { customerIdentityEditSchema } from '../../shared/validation/customer-identity'

const props = defineProps<{ customerId: string, version: number, refreshing: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const identityTypes = [
  { label: 'NIC', value: 'nic' },
  { label: 'Passport', value: 'passport' },
]
const draft = ref<{ identityType: string, identityNumber: string, version: number } | null>(null)
const saving = ref(false)
const message = ref('')
const errorMessage = ref('')
const stale = computed(() => draft.value !== null && draft.value.version !== props.version)

function startEdit() {
  draft.value = { identityType: '', identityNumber: '', version: props.version }
  message.value = ''
  errorMessage.value = ''
}

function cancelEdit() {
  draft.value = null
  errorMessage.value = ''
}

async function saveIdentity() {
  if (!draft.value || saving.value || props.refreshing || stale.value) return

  const input = customerIdentityEditSchema.safeParse(draft.value)
  if (!input.success) {
    errorMessage.value = 'Select NIC or passport and enter a valid identity number.'
    return
  }

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/customers/${encodeURIComponent(props.customerId)}/identity`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    draft.value = null
    message.value = 'Identity number updated.'
    emit('refresh')
  } catch (error: unknown) {
    const conflict = error instanceof Error && 'statusCode' in error && error.statusCode === 409
    errorMessage.value = conflict
      ? 'The identity number may already be registered, or this record has changed. Check the number or reload the record.'
      : 'Could not confirm the update. Reload the record before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <UButton v-if="!draft" variant="outline" :disabled="refreshing" @click="startEdit">Replace identity number</UButton>
    <UCard v-else>
      <template #header>
        <h2 class="text-lg font-semibold">Replace identity number</h2>
      </template>
      <form class="space-y-4" autocomplete="off" @submit.prevent="saveIdentity">
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="New identity type" required>
            <USelect v-model="draft.identityType" :items="identityTypes" placeholder="Select NIC or passport" class="w-full" required />
          </UFormField>
          <UFormField label="New identity number" required>
            <UInput v-model="draft.identityNumber" class="w-full" autocomplete="off" :spellcheck="false" :maxlength="64" required />
          </UFormField>
        </fieldset>
        <p v-if="stale" role="status">The record changed. Cancel and start a new edit using the latest version.</p>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving || refreshing || stale">Confirm replacement</UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="cancelEdit">Cancel</UButton>
          <UButton v-if="errorMessage" type="button" variant="ghost" :disabled="saving || refreshing" @click="emit('refresh')">Reload record</UButton>
        </div>
      </form>
    </UCard>
    <p v-if="message" role="status">{{ message }}</p>
  </div>
</template>
