<script setup lang="ts">
import { formatColomboDateInput } from '../../shared/time/colombo'

const props = defineProps<{ kind: 'sale' | 'import', recordId: string }>()
const page = ref(1)
const base = computed(() => props.kind === 'sale' ? `/api/sales/${props.recordId}` : `/api/imports/${props.recordId}`)
const { data, status, refresh } = await useFetch<{
  versions: { version: number, sourceVersion: number, signedAt?: number, uploadedAt: number, finalBalanceDueDate?: string | null }[]
  hasNextPage: boolean
}>(() => `${base.value}/agreement-history`, { query: { page }, server: false })
</script>

<template>
  <div class="space-y-2">
    <h3 class="font-medium">Signed agreement history</h3>
    <SspWheelLoader v-if="status === 'pending'" inline label="Loading agreement versions…" />
    <p v-else-if="status === 'error'" role="alert">
      Agreement history could not be loaded. <UButton variant="link" @click="refresh()">Retry</UButton>
    </p>
    <p v-else-if="!data?.versions.length" role="status">No signed agreements available.</p>
    <ul v-else class="space-y-2">
      <li v-for="item in data.versions" :key="item.version">
        <a :href="`${base}/agreement?version=${item.version}`" download class="text-primary underline">
          Download version {{ item.version }}
        </a>
        <span class="text-sm text-muted">
          · Record version {{ item.sourceVersion }}
          · {{ item.signedAt ? 'Signed' : 'Uploaded' }} {{ formatColomboDateInput(item.signedAt ?? item.uploadedAt) }}
          <template v-if="kind === 'sale'"> · Final balance due {{ item.finalBalanceDueDate ?? 'not recorded' }}</template>
        </span>
      </li>
    </ul>
    <div v-if="data" class="flex gap-2">
      <UButton variant="outline" :disabled="page === 1" @click="page--">Previous</UButton>
      <UButton variant="outline" :disabled="!data.hasNextPage" @click="page++">Next</UButton>
    </div>
  </div>
</template>
