<script setup lang="ts">
import { z } from 'zod'
import { internalEnquirySchema } from '../../shared/validation/internal-enquiry'

defineProps<{ inDialog?: boolean }>()
const emit = defineEmits<{ saved: [], close: [] }>()
const channels = [
  { label: 'Walk-in', value: 'walk-in' },
  { label: 'Phone', value: 'phone' },
  { label: 'WhatsApp', value: 'whatsapp' },
]
const draft = reactive({ channel: 'walk-in', name: '', phone: '', email: '', message: '' })
const fieldErrors = ref<Partial<Record<keyof typeof draft, string>>>({})
const saving = ref(false)
const reference = ref('')
const errorMessage = ref('')

function close() {
  if (saving.value) return
  if (Object.values(draft).some(value => value && value !== 'walk-in') && !window.confirm('Discard this enquiry?')) return
  emit('close')
}

async function submitEnquiry() {
  if (saving.value) return

  fieldErrors.value = {}
  reference.value = ''
  errorMessage.value = ''
  const input = internalEnquirySchema.safeParse({
    ...draft,
    phone: draft.phone.trim() || null,
    email: draft.email.trim() || null,
  })
  if (!input.success) {
    const { fieldErrors: errors } = z.flattenError(input.error)
    fieldErrors.value = {
      channel: errors.channel ? 'Choose an enquiry channel.' : undefined,
      name: errors.name ? 'Enter a name of up to 150 characters.' : undefined,
      phone: errors.phone?.[0],
      email: errors.email ? 'Enter a valid email address.' : undefined,
      message: errors.message ? 'Enter a message of up to 500 characters.' : undefined,
    }
    return
  }

  saving.value = true
  try {
    const enquiry = await $fetch<{ reference: string }>('/api/enquiries', {
      method: 'POST',
      body: input.data,
      retry: 0,
    })
    reference.value = enquiry.reference
    Object.assign(draft, { channel: 'walk-in', name: '', phone: '', email: '', message: '' })
    emit('saved')
  } catch {
    errorMessage.value = 'Could not confirm the save. Check the inbox before submitting again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Record enquiry</h2>
    </template>
    <form class="space-y-4" @submit.prevent="submitEnquiry">
      <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving">
        <UFormField label="Channel" :error="fieldErrors.channel" required>
          <USelect v-model="draft.channel" :items="channels" class="w-full" required />
        </UFormField>
        <UFormField label="Name" :error="fieldErrors.name" required>
          <UInput v-model="draft.name" class="w-full" :maxlength="150" required />
        </UFormField>
        <UFormField label="Phone" :error="fieldErrors.phone">
          <UInput v-model="draft.phone" class="w-full" type="tel" :maxlength="40" />
        </UFormField>
        <UFormField label="Email" :error="fieldErrors.email">
          <UInput v-model="draft.email" class="w-full" type="email" :maxlength="254" />
        </UFormField>
        <UFormField label="Message" :error="fieldErrors.message" class="sm:col-span-2" required>
          <UTextarea v-model="draft.message" class="w-full" :maxlength="500" required />
        </UFormField>
      </fieldset>
      <div class="flex flex-wrap gap-2">
        <UButton type="submit" :loading="saving" :disabled="saving">Save enquiry</UButton>
        <UButton v-if="inDialog" type="button" variant="outline" :disabled="saving" @click="close">{{ reference ? 'Close' : 'Cancel' }}</UButton>
      </div>
      <p v-if="reference" role="status">Enquiry saved as {{ reference }}.</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </form>
  </UCard>
</template>
