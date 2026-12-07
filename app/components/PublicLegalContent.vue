<script setup lang="ts">
const props = defineProps<{ kind: 'privacy' | 'terms', heading: string }>()
const { data, status } = await useFetch<{ version: number, body: string, publishedAt: number }>(
  () => `/api/public/legal/${props.kind}`,
)
</script>

<template>
  <UContainer class="max-w-3xl space-y-6 py-12 sm:py-16">
    <h1 class="text-4xl font-semibold tracking-tight">{{ heading }}</h1>
    <p v-if="status === 'pending'" role="status">Loading content…</p>
    <p v-else-if="!data" role="status">This content is not available yet.</p>
    <template v-else>
      <p class="text-sm text-[#52615a]">
        Version {{ data.version }} · Published {{ new Date(data.publishedAt).toLocaleDateString('en-LK', { timeZone: 'Asia/Colombo' }) }}
      </p>
      <div class="whitespace-pre-wrap break-words leading-relaxed text-[#202522]">{{ data.body }}</div>
    </template>
  </UContainer>
</template>
