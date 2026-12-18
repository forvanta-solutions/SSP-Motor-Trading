<script setup lang="ts">
import { changePhoneSchema } from '../../../shared/validation/change-phone'
import { changePasswordSchema } from '../../../shared/validation/change-password'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'My profile', robots: 'noindex, nofollow' })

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
  <main class="mx-auto max-w-lg space-y-6 px-4 py-10">
    <UCard>
      <template #header>
        <h1 class="text-xl font-semibold">My profile</h1>
      </template>
      <SspWheelLoader v-if="status === 'pending' || status === 'idle'" inline label="Loading profile…" />
      <dl v-else-if="profile" class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 break-words">
        <dt>Name</dt>
        <dd class="min-w-0">{{ profile.name }}</dd>
        <dt>Username</dt>
        <dd class="min-w-0">{{ profile.username }}</dd>
        <dt>Email</dt>
        <dd class="min-w-0">{{ profile.email }}</dd>
        <dt>Phone</dt>
        <dd class="min-w-0">{{ profile.phone }}</dd>
        <dt>Role</dt>
        <dd class="capitalize">{{ profile.role }}</dd>
      </dl>
      <div v-else class="space-y-4">
        <p role="alert">Profile unavailable. Sign in to try again.</p>
        <UButton to="/sign-in">Sign in</UButton>
      </div>
    </UCard>
    <UCard v-if="profile">
      <template #header>
        <h2 class="text-lg font-semibold">Edit phone number</h2>
      </template>
      <form class="space-y-4" @submit.prevent="submitPhoneChange">
        <UFormField label="Phone" required>
          <UInput v-model="phone" class="w-full" type="tel" autocomplete="tel" :maxlength="32" :disabled="savingPhone" required />
        </UFormField>
        <p v-if="phoneMessage" role="status">{{ phoneMessage }}</p>
        <UButton type="submit" :loading="savingPhone" :disabled="savingPhone || !phone.trim() || phone.trim() === profile.phone">Save phone number</UButton>
      </form>
    </UCard>
    <UCard v-if="profile">
      <template #header>
        <h2 class="text-lg font-semibold">Change password</h2>
      </template>
      <form class="space-y-4" @submit.prevent="submitPasswordChange">
        <p class="text-sm">Changing your password signs you out of all sessions.</p>
        <UFormField label="Current password" required>
          <UInput v-model="passwords.currentPassword" class="w-full" type="password" autocomplete="current-password" :maxlength="128" required />
        </UFormField>
        <UFormField label="New password" hint="At least 15 characters" required>
          <UInput v-model="passwords.newPassword" class="w-full" type="password" autocomplete="new-password" :maxlength="128" required />
        </UFormField>
        <UFormField label="Confirm new password" required>
          <UInput v-model="passwords.confirmation" class="w-full" type="password" autocomplete="new-password" :maxlength="128" required />
        </UFormField>
        <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
        <UButton type="submit" :loading="submitting" :disabled="submitting">Change password</UButton>
      </form>
    </UCard>
  </main>
</template>
