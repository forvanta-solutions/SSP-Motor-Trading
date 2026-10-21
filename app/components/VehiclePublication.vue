<script setup lang="ts">
const props = defineProps<{
  vehicleId: string
  version: number
  publishedAt: number | null
  approvedPriceMinor: number | null
  availabilityRestriction: 'unavailable' | 'archived' | null
  canEdit: boolean
}>()
const emit = defineEmits<{ changed: [], reload: [] }>()
const pending = ref<{ action: 'publish' | 'unpublish', version: number } | null>(null)
const saving = ref(false)
const message = ref('')
const errorMessage = ref('')
const requiresReload = ref(false)
const savedVersion = ref<number | null>(null)

function start() {
  pending.value = { action: props.publishedAt === null ? 'publish' : 'unpublish', version: props.version }
  message.value = ''
  errorMessage.value = ''
}

function cancel() {
  pending.value = null
  errorMessage.value = ''
}

function reload() {
  cancel()
  requiresReload.value = false
  emit('reload')
}

async function confirm() {
  const input = pending.value
  if (!input || saving.value || requiresReload.value || input.version !== props.version) return

  saving.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/inventory/vehicles/${encodeURIComponent(props.vehicleId)}/publication`, {
      method: 'POST',
      body: input,
      retry: 0,
    })
    pending.value = null
    savedVersion.value = input.version
    message.value = input.action === 'publish' ? 'Marked for publication.' : 'Publication removed.'
    emit('changed')
  } catch {
    requiresReload.value = true
    errorMessage.value = 'Could not confirm the publication change. Reload the vehicle before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Publication</h2>
    </template>
    <div class="space-y-3">
      <p>{{ publishedAt === null ? 'Unpublished' : 'Marked for publication' }}</p>
      <p v-if="publishedAt === null && availabilityRestriction">
        {{ availabilityRestriction === 'archived' ? 'Archived' : 'Unavailable' }} vehicles cannot be marked for publication.
      </p>
      <p v-else-if="canEdit && publishedAt === null && approvedPriceMinor === null">
        Set an approved selling price before marking this vehicle for publication.
      </p>
      <UButton
        v-else-if="canEdit && !pending && !requiresReload && savedVersion !== version"
        variant="outline"
        @click="start"
      >
        {{ publishedAt === null ? 'Mark for publication' : 'Unpublish' }}
      </UButton>
      <form v-if="canEdit && pending" class="space-y-3" @submit.prevent="confirm">
        <p>{{ pending.action === 'publish' ? 'Mark this vehicle for publication?' : 'Remove this vehicle from publication?' }}</p>
        <p v-if="pending.version !== version" role="status">The vehicle changed. Cancel and review the current state.</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="submit" :loading="saving" :disabled="saving || requiresReload || pending.version !== version">
            {{ pending.action === 'publish' ? 'Confirm publication' : 'Confirm unpublish' }}
          </UButton>
          <UButton type="button" variant="outline" :disabled="saving" @click="cancel">Cancel</UButton>
        </div>
      </form>
      <UButton v-if="requiresReload" variant="outline" @click="reload">Reload vehicle</UButton>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <p v-if="message" role="status">{{ message }}</p>
    </div>
  </UCard>
</template>
