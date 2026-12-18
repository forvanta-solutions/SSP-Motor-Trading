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
  <main class="v1-page workspace-page reservation-single">
    <header class="workspace-hero">
      <p class="eyebrow">ACCOUNT SECURITY</p>
      <h1>Recovery codes</h1>
      <p class="workspace-description">Backup codes let Admin and CEO accounts sign in if the authenticator is lost.</p>
    </header>
    <section class="reservation-form import-form" aria-label="Recovery codes">
      <p v-if="access === 'loading'" class="public-state" role="status">Checking your session…</p>
      <div v-else-if="access === 'unavailable'" class="reservation-feedback is-error">
        <span role="status">Sign in as an Admin or CEO to set up recovery codes.</span>
        <NuxtLink to="/sign-in?next=recovery-codes" class="reservation-link">Sign in</NuxtLink>
      </div>
      <template v-else-if="codes.length">
        <p class="import-limitation">Save these codes in your password manager before leaving this page. Each code works once.</p>
        <ul class="recovery-code-list">
          <li v-for="code in codes" :key="code">{{ code }}</li>
        </ul>
        <div class="reservation-detail-actions">
          <button type="button" class="primary-button" @click="copyCodes">Copy recovery codes</button>
        </div>
        <p v-if="copyMessage" class="reservation-feedback" role="status">{{ copyMessage }}</p>
      </template>
      <template v-else>
        <p class="import-form-note">Generate eight backup codes for sign-in if you lose access to your authenticator. They are shown only once.</p>
        <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
        <div class="reservation-detail-actions">
          <button type="button" class="primary-button" :disabled="generating" @click="generateCodes">
            {{ generating ? 'Generating…' : 'Generate recovery codes' }}
          </button>
        </div>
      </template>
    </section>
  </main>
</template>
