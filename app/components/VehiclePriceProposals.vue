<script setup lang="ts">
import { formatLkrForDisplay } from '../../shared/money/lkr'
import { vehiclePriceSchema } from '../../shared/validation/vehicle-price'

const props = defineProps<{ vehicleId: string, version: number, canDecide: boolean }>()
const emit = defineEmits<{ decided: [] }>()
const page = ref(1)
const endpoint = computed(() => `/api/inventory/vehicles/${encodeURIComponent(props.vehicleId)}/price-proposals` as const)
const { data, status, refresh } = await useFetch(endpoint, { query: { page }, server: false })
const amount = ref('')
const reason = ref('')
const decisionDraft = ref<{ id: string, version: number, decision: 'approved' | 'rejected', reason: string } | null>(null)
const busy = ref(false)
const message = ref('')
const errorMessage = ref('')

async function submitProposal() {
  if (busy.value) return

  message.value = ''
  const input = { amount: amount.value, reason: reason.value, version: props.version }
  const parsed = vehiclePriceSchema.safeParse(input)
  if (!parsed.success) {
    errorMessage.value = parsed.error.issues[0]?.message ?? 'Check the amount and reason.'
    return
  }

  busy.value = true
  errorMessage.value = ''
  try {
    await $fetch(endpoint.value, { method: 'POST', body: { ...input, reason: parsed.data.reason } })
    amount.value = ''
    reason.value = ''
    message.value = 'Proposal submitted for CEO review.'
    if (page.value === 1) await refresh()
    else page.value = 1
  } catch {
    errorMessage.value = 'Could not submit the proposal. Reload the vehicle and review the current version before retrying.'
  } finally {
    busy.value = false
  }
}

function startDecision(id: string, decision: 'approved' | 'rejected') {
  decisionDraft.value = { id, version: props.version, decision, reason: '' }
  message.value = ''
  errorMessage.value = ''
}

async function saveDecision() {
  const draft = decisionDraft.value
  if (!draft || busy.value || !draft.reason.trim()) return

  busy.value = true
  errorMessage.value = ''
  try {
    await $fetch(`${endpoint.value}/${encodeURIComponent(draft.id)}/decision`, {
      method: 'POST',
      body: { version: draft.version, decision: draft.decision, reason: draft.reason.trim() },
    })
    message.value = draft.decision === 'approved' ? 'Proposal approved.' : 'Proposal rejected.'
    decisionDraft.value = null
    emit('decided')
    await refresh()
  } catch {
    errorMessage.value = 'Could not save the decision. Reload the vehicle and review the proposal before retrying.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold">Price proposals</h2>
    </template>
    <div class="space-y-5">
      <form class="space-y-3" @submit.prevent="submitProposal">
        <UFormField label="Proposed amount in LKR" required>
          <UInput v-model="amount" inputmode="decimal" :disabled="busy" required />
        </UFormField>
        <UFormField label="Proposal reason" required>
          <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="busy" required />
        </UFormField>
        <UButton type="submit" :disabled="busy || !!decisionDraft">Submit proposal</UButton>
      </form>
      <SspWheelLoader v-if="status === 'idle' || status === 'pending'" inline label="Loading proposals…" />
      <p v-else-if="status === 'error'" role="alert">Could not load proposals.</p>
      <p v-else-if="!data?.proposals.length">No proposals on this page.</p>
      <ul v-else class="divide-y divide-default">
        <li v-for="proposal in data.proposals" :key="proposal.id" class="space-y-2 py-3">
          <p class="font-medium">LKR {{ formatLkrForDisplay(proposal.amountMinor) }} · <span class="capitalize">{{ proposal.status }}</span></p>
          <p class="text-sm">Proposed by {{ proposal.proposerName }}</p>
          <p class="whitespace-pre-wrap break-words">{{ proposal.reason }}</p>
          <p v-if="proposal.decisionReason" class="text-sm">Decision reason {{ proposal.decisionReason }}</p>
          <p v-if="proposal.status === 'pending' && proposal.vehicleVersion !== version" class="text-sm">
            The vehicle has changed since this proposal. A new proposal is required for approval.
          </p>
          <div v-if="canDecide && proposal.status === 'pending'" class="flex flex-wrap gap-2">
            <UButton variant="outline" :disabled="busy || !!decisionDraft || proposal.vehicleVersion !== version" @click="startDecision(proposal.id, 'approved')">Approve</UButton>
            <UButton color="error" variant="outline" :disabled="busy || !!decisionDraft" @click="startDecision(proposal.id, 'rejected')">Reject</UButton>
          </div>
        </li>
      </ul>
      <form v-if="decisionDraft" class="space-y-3 rounded-lg border border-default p-4" @submit.prevent="saveDecision">
        <UFormField label="Decision reason" required>
          <UTextarea v-model="decisionDraft.reason" class="w-full" :maxlength="500" :disabled="busy" required />
        </UFormField>
        <div class="flex gap-2">
          <UButton type="submit" :disabled="busy || !decisionDraft.reason.trim()">
            {{ decisionDraft.decision === 'approved' ? 'Confirm approval' : 'Confirm rejection' }}
          </UButton>
          <UButton type="button" variant="outline" :disabled="busy" @click="decisionDraft = null">Cancel</UButton>
        </div>
      </form>
      <p v-if="errorMessage" role="alert" class="text-error">{{ errorMessage }}</p>
      <p v-if="message" role="status">{{ message }}</p>
      <nav v-if="data && (page > 1 || data.hasNextPage)" aria-label="Proposal pages" class="flex gap-2">
        <UButton variant="outline" :disabled="page === 1 || busy || !!decisionDraft || status === 'pending'" @click="page--">Previous</UButton>
        <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || busy || !!decisionDraft || status === 'pending'" @click="page++">Next</UButton>
      </nav>
    </div>
  </UCard>
</template>
