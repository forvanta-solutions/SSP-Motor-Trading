<script setup lang="ts">
definePageMeta({ layout: 'account' })

const access = ref<'loading' | 'allowed' | 'unavailable'>('loading')
const generating = ref(false)
const codes = ref<string[]>([])
const errorMessage = ref('')
const copyMessage = ref('')

useSeoMeta({ title: 'Recovery codes', robots: 'noindex, nofollow' })

onMounted(async () => {
  try {
    const session = await $fetch('/api/auth/session')
    access.value = session.role === 'admin' || session.role === 'ceo' ? 'allowed' : 'unavailable'
  } catch {
    access.value = 'unavailable'
  }
})

async function generateCodes() {
  if (generating.value || codes.value.length > 0) {
    return
  }

  generating.value = true
  errorMessage.value = ''

  try {
    const result = await $fetch('/api/auth/recovery-codes', { method: 'POST' })
    codes.value = result.codes
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error && 'statusCode' in error && error.statusCode === 409
      ? 'Recovery codes are unavailable or have already been generated.'
      : 'Recovery codes could not be generated. Check that your session is still active.'
  } finally {
    generating.value = false
  }
}

async function copyCodes() {
  try {
    await navigator.clipboard.writeText(codes.value.join('\n'))
    copyMessage.value = 'Codes copied. Paste them into your password manager.'
  } catch {
    copyMessage.value = 'Copy failed. Select the codes and save them manually.'
  }
}
</script>

<template>
  <UCard class="mx-auto w-full max-w-lg">
    <template #header>
      <h1 class="text-xl font-semibold">Recovery codes</h1>
    </template>

    <p v-if="access === 'loading'" role="status">Checking your session…</p>
    <div v-else-if="access === 'unavailable'" class="space-y-3">
      <p role="status">Sign in as an Admin or CEO to set up recovery codes.</p>
      <NuxtLink to="/sign-in?next=recovery-codes" class="text-primary underline">Sign in</NuxtLink>
    </div>

    <div v-else-if="codes.length" class="space-y-4">
      <p>Save these codes in your password manager before leaving this page. Each code works once.</p>
      <ul class="space-y-1 rounded-md bg-elevated p-4 font-mono text-sm">
        <li v-for="code in codes" :key="code">{{ code }}</li>
      </ul>
      <UButton type="button" @click="copyCodes">Copy recovery codes</UButton>
      <p v-if="copyMessage" role="status">{{ copyMessage }}</p>
    </div>

    <div v-else class="space-y-4">
      <p>Generate eight backup codes for sign-in if you lose access to your authenticator. They are shown only once.</p>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <UButton type="button" :loading="generating" :disabled="generating" @click="generateCodes">
        Generate recovery codes
      </UButton>
    </div>
  </UCard>
</template>
