<script setup lang="ts">
import { prepareVehiclePhoto } from '../utils/prepare-vehicle-photo'

const props = defineProps<{ vehicleId: string, canUpload: boolean }>()
const endpoint = computed(() => `/api/inventory/vehicles/${encodeURIComponent(props.vehicleId)}/photos` as const)
const { data: photos, status, refresh } = await useFetch(endpoint, { server: false })
const uploading = ref(false)
const message = ref('')
const errorMessage = ref('')

async function uploadPhoto(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement) || uploading.value) return

  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  uploading.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    let prepared: Awaited<ReturnType<typeof prepareVehiclePhoto>>
    try {
      prepared = await prepareVehiclePhoto(file)
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : 'Could not prepare this image.'
      return
    }

    const body = new FormData()
    body.append('image', prepared.image, 'photo.webp')
    body.append('thumbnail', prepared.thumbnail, 'thumbnail.webp')
    await $fetch(endpoint.value, { method: 'POST', body, retry: 0 })
    message.value = 'Photo uploaded.'
  } catch {
    errorMessage.value = 'Could not confirm the upload. Check the gallery before trying again.'
  } finally {
    await refresh()
    uploading.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Vehicle photos</h2>
    </template>
    <div class="space-y-4">
      <SspWheelLoader v-if="status === 'pending' || status === 'idle'" inline label="Loading photos…" />
      <p v-else-if="status === 'error'" role="alert">Could not load vehicle photos.</p>
      <p v-else-if="!photos?.length">No vehicle photos yet.</p>
      <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li v-for="photo in photos" :key="photo.id">
          <a :href="`${endpoint}/${photo.id}`" target="_blank" rel="noopener">
            <img
              :src="`${endpoint}/${photo.id}?variant=thumbnail`"
              :alt="`Vehicle photo ${photo.position}`"
              class="aspect-square w-full rounded object-contain"
              loading="lazy"
            >
          </a>
        </li>
      </ul>
      <UFormField v-if="canUpload && status === 'success' && photos && photos.length < 10" label="Add photo" hint="JPEG, PNG, or WebP, up to 5 MB">
        <input type="file" accept="image/jpeg,image/png,image/webp" :disabled="uploading" @change="uploadPhoto">
      </UFormField>
      <p v-if="uploading" role="status">Preparing and uploading photo…</p>
      <p v-if="message" role="status">{{ message }}</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
    </div>
  </UCard>
</template>
