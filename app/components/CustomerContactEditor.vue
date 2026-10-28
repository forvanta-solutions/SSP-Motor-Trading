<script setup lang="ts">
import type { CustomerDetails } from '../../shared/types/customer-details'
import { customerContactEditSchema } from '../../shared/validation/customer-identity'

const props = defineProps<{ customerId: string, customer: CustomerDetails, refreshing: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const draft = ref<{ name: string, phone: string, email: string, address: string, version: number } | null>(null)
const saving = ref(false)
const message = ref('')
const errorMessage = ref('')
const stale = computed(() => draft.value !== null && draft.value.version !== props.customer.version)

function startEdit() {
  const { name, phone, email, address, version } = props.customer
  draft.value = { name, phone, email, address: address ?? '', version }
  message.value = ''
  errorMessage.value = ''
}

function cancelEdit() {
  draft.value = null
  errorMessage.value = ''
}

async function saveContact() {
  if (!draft.value || saving.value || props.refreshing || stale.value) return

  const input = customerContactEditSchema.safeParse(draft.value)
  if (!input.success) {
    errorMessage.value = input.error.issues[0]?.message ?? 'Check the contact details.'
    return
  }

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/customers/${encodeURIComponent(props.customerId)}/contact`, {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    draft.value = null
    message.value = 'Contact details saved.'
    emit('refresh')
  } catch (error: unknown) {
    const conflict = error instanceof Error && 'statusCode' in error && error.statusCode === 409
    errorMessage.value = conflict
      ? 'The phone or email may already be registered, or this record has changed. Check your entries or reload the record.'
      : 'Could not confirm the save. Reload the record before retrying.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <UButton v-if="!draft" variant="outline" :disabled="refreshing" @click="startEdit">Edit contact details</UButton>
    <UCard v-else>
      <template #header>
        <h2 class="text-lg font-semibold">Edit contact details</h2>
      </template>
      <form class="space-y-4" @submit.prevent="saveContact">
        <fieldset class="space-y-4" :disabled="saving">
          <UFormField label="Full name" required>
            <UInput v-model="draft.name" class="w-full" :maxlength="150" required />
          </UFormField>
          <UFormField label="Phone" required>
            <UInput v-model="draft.phone" class="w-full" type="tel" :maxlength="40" required />
          </UFormField>
          <UFormField label="Email" required>
            <UInput v-model="draft.email" class="w-full" type="email" :maxlength="254" required />
          </UFormField>
          <UFormField label="Address">
            <UTextarea v-model="draft.address" class="w-full" :maxlength="500" />
          </UFormField>
        </fieldset>
        <p v-if="stale" role="status">The record changed. Review the latest contact details before starting a new edit.</p>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving || refreshing || stale">Save contact details</UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="cancelEdit">Cancel</UButton>
          <UButton v-if="errorMessage" type="button" variant="ghost" :disabled="saving" @click="emit('refresh')">Reload record</UButton>
        </div>
      </form>
    </UCard>
    <p v-if="message" role="status">{{ message }}</p>
  </div>
</template>
