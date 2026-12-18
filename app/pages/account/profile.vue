<script setup lang="ts">
import { changePhoneSchema } from '../../../shared/validation/change-phone'
import { changePasswordSchema } from '../../../shared/validation/change-password'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'My profile', robots: 'noindex, nofollow' })

const roleNames: Record<string, string> = { admin: 'Admin', ceo: 'CEO', manager: 'MD/Manager', staff: 'Staff', representative: 'Representative' }

const { data: profile, status, refresh } = await useFetch('/api/auth/profile', {
  key: 'own-account-profile',
  server: false,
})
const passwords = reactive({ currentPassword: '', newPassword: '', confirmation: '' })
const submitting = ref(false)
const errorMessage = ref('')
const phone = ref('')
const savingPhone = ref(false)
const phoneMessage = ref('')

watch(profile, (value) => {
  phone.value = value?.phone ?? ''
}, { immediate: true })

async function submitPhoneChange() {
  if (savingPhone.value) return

  const input = changePhoneSchema.safeParse({ phone: phone.value })
  if (!input.success) {
    phoneMessage.value = 'Enter a phone number of up to 32 characters.'
    return
  }

  savingPhone.value = true
  phoneMessage.value = ''
  try {
    await $fetch('/api/auth/profile/phone', { method: 'POST', body: input.data })
    phoneMessage.value = 'Phone number updated.'
    await refresh()
  } catch {
    phoneMessage.value = 'The phone number could not be updated. Check your session or refresh your profile.'
  } finally {
    savingPhone.value = false
  }
}

async function submitPasswordChange() {
  if (submitting.value) return

  const input = changePasswordSchema.safeParse(passwords)
  if (!input.success) {
    errorMessage.value = input.error.issues[0]?.message ?? 'Check your password entries.'
    return
  }

  submitting.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/auth/change-password', { method: 'POST', body: input.data })
  } catch (error: unknown) {
    const statusCode = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    if (statusCode === 401) {
      errorMessage.value = 'Your session expired. Sign in again before changing your password.'
    } else if (statusCode === 429) {
      errorMessage.value = 'Too many attempts. Wait a minute and try again.'
    } else {
      errorMessage.value = 'Password change could not be verified. Check your current password and try again.'
    }
    return
  } finally {
    passwords.currentPassword = ''
    submitting.value = false
  }

  passwords.newPassword = ''
  passwords.confirmation = ''
  clearNuxtData(['account-layout-session', 'admin-account-list', 'own-account-profile', 'internal-customer-details', 'internal-enquiry-inbox', 'internal-enquiry-details'])
  await navigateTo('/sign-in?passwordChanged=1', { replace: true })
}
</script>

<template>
  <main class="v1-page workspace-page">
    <header class="workspace-hero">
      <p class="eyebrow">MY ACCOUNT</p>
      <h1>My profile</h1>
      <p class="workspace-description">Your sign-in details. Contact your Admin to change your name, username or email.</p>
    </header>
    <p v-if="status === 'pending' || status === 'idle'" class="public-state"><SspWheelLoader inline label="Loading profile…" /></p>
    <div v-else-if="!profile" class="reservation-empty">
      <h2>Profile unavailable</h2>
      <p role="alert">Sign in to try again.</p>
      <p class="reservation-empty-actions"><NuxtLink to="/sign-in" class="primary-button">Sign in</NuxtLink></p>
    </div>
    <div v-else class="record-grid">
      <section class="staff-record-detail" aria-labelledby="profile-heading">
        <p class="public-eyebrow">{{ (roleNames[profile.role] ?? profile.role).toUpperCase() }} ACCOUNT</p>
        <h1 id="profile-heading">{{ profile.name }}</h1>
        <dl class="record-facts">
          <div><dt>Name</dt><dd>{{ profile.name }}</dd></div>
          <div><dt>Username</dt><dd>{{ profile.username }}</dd></div>
          <div><dt>Email</dt><dd>{{ profile.email }}</dd></div>
          <div><dt>Phone</dt><dd>{{ profile.phone }}</dd></div>
          <div><dt>Role</dt><dd>{{ roleNames[profile.role] ?? profile.role }}</dd></div>
        </dl>
      </section>
      <div class="record-side">
        <form class="reservation-form import-form" @submit.prevent="submitPhoneChange">
          <div class="reservation-form-heading">
            <p class="eyebrow">CONTACT</p>
            <h2>Edit phone number</h2>
          </div>
          <label>Phone
            <input v-model="phone" type="tel" autocomplete="tel" maxlength="32" :disabled="savingPhone" required>
          </label>
          <p v-if="phoneMessage" class="reservation-feedback" role="status">{{ phoneMessage }}</p>
          <div class="reservation-detail-actions">
            <button type="submit" class="primary-button" :disabled="savingPhone || !phone.trim() || phone.trim() === profile.phone">
              {{ savingPhone ? 'Saving…' : 'Save phone number' }}
            </button>
          </div>
        </form>
        <form class="reservation-form import-form" @submit.prevent="submitPasswordChange">
          <div class="reservation-form-heading">
            <p class="eyebrow">SECURITY</p>
            <h2>Change password</h2>
          </div>
          <p class="import-form-note">Changing your password signs you out of all sessions.</p>
          <label>Current password
            <input v-model="passwords.currentPassword" type="password" autocomplete="current-password" maxlength="128" required>
          </label>
          <label>New password <small class="import-subtle">At least 15 characters</small>
            <input v-model="passwords.newPassword" type="password" autocomplete="new-password" maxlength="128" required>
          </label>
          <label>Confirm new password
            <input v-model="passwords.confirmation" type="password" autocomplete="new-password" maxlength="128" required>
          </label>
          <p v-if="errorMessage" class="reservation-feedback is-error" role="alert">{{ errorMessage }}</p>
          <div class="reservation-detail-actions">
            <button type="submit" class="primary-button" :disabled="submitting">{{ submitting ? 'Saving…' : 'Change password' }}</button>
          </div>
        </form>
      </div>
    </div>
  </main>
</template>
