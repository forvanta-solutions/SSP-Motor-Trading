<script setup lang="ts">
import { formatLkrMinorUnits, formatLkrForDisplay } from '../../shared/money/lkr'
import { businessTimeZone, formatColomboDateInput } from '../../shared/time/colombo'
import { createCashImportAdvanceSchema, createCashImportDownPaymentSchema, createNonCashImportPaymentSchema, decideImportPaymentSchema, importAdvanceLookupSchema } from '../../shared/validation/import-advance-payment'

const props = defineProps<{ initialReference?: string, embedded?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const { data: session, status: sessionStatus } = await useFetch('/api/auth/session', {
  key: 'account-layout-session',
  server: false,
})
const canView = computed(() => session.value?.role === 'ceo' || session.value?.role === 'manager')
const referenceInput = ref('')
const reference = ref('')
const route = useRoute()
const stageInput = ref<'advance' | 'down_payment'>('advance')
const stage = ref<'advance' | 'down_payment'>('advance')
const stageOptions = [{ label: 'Advance', value: 'advance' }, { label: 'Down payment', value: 'down_payment' }]
const page = ref(1)
const validationError = ref('')
const { data, status, error, execute } = await useFetch('/api/imports/advances', {
  key: 'internal-import-advances',
  query: { reference, page, stage },
  server: false,
  immediate: false,
  watch: false,
})
type Payment = NonNullable<typeof data.value>['payments'][number]
const paymentDraft = ref<{ submissionId: string, method: Payment['method'], amount: string, paymentDate: string, backdateReason: string, transactionReference: string, notes: string } | null>(null)
const decisionDraft = ref<{ payment: Payment, decision: 'verify' | 'reject', reason: string, clearanceDate: string } | null>(null)
const evidenceFile = shallowRef<File | null>(null)
const methodLabels = { cash: 'Cash', bank_transfer: 'Bank transfer', cheque: 'Cheque' }
const methodOptions = [
  { label: methodLabels.cash, value: 'cash' },
  { label: methodLabels.bank_transfer, value: 'bank_transfer' },
  { label: methodLabels.cheque, value: 'cheque' },
]
const refundPaymentReference = ref<string | null>(null)
const correctionPaymentReference = ref<string | null>(null)
const decisionOptions: { label: string, value: 'verify' | 'reject' }[] = [
  { label: 'Verify payment', value: 'verify' },
  { label: 'Reject payment', value: 'reject' },
]
const activeForm = computed(() => Boolean(paymentDraft.value || decisionDraft.value || refundPaymentReference.value || correctionPaymentReference.value))
const saving = ref(false)
const needsReload = ref(false)
const formError = ref('')
const notice = ref('')
const today = ref('')
const availableMinor = computed(() => data.value
  ? Math.max(0, data.value.import.remainingMinor - data.value.import.pendingMinor)
  : 0,
)
const stageLabel = computed(() => data.value?.import.stage === 'down_payment' ? 'down payment' : 'advance')
const canCollect = computed(() => data.value?.import.stage === 'down_payment'
  ? data.value.import.canCollectDownPayment : !!data.value?.import.canCollectAdvance)
const canVerify = computed(() => data.value?.import.stage === 'down_payment'
  ? data.value.import.canVerifyDownPayment : !!data.value?.import.canReviewPayments)

function openPaymentForm() {
  today.value = formatColomboDateInput(Date.now())
  paymentDraft.value = {
    submissionId: crypto.randomUUID(), method: 'cash', amount: '', paymentDate: today.value,
    backdateReason: '', transactionReference: '', notes: '',
  }
  notice.value = ''
}

function openDecisionForm(payment: Payment) {
  today.value = formatColomboDateInput(Date.now())
  decisionDraft.value = { payment, decision: canVerify.value ? 'verify' : 'reject', reason: '', clearanceDate: '' }
  notice.value = ''
}

function closeForm() {
  paymentDraft.value = null
  evidenceFile.value = null
  decisionDraft.value = null
  formError.value = ''
  needsReload.value = false
}

function canDiscard() {
  return !saving.value && (!(paymentDraft.value || decisionDraft.value) || window.confirm('Discard the open payment form?'))
}

function requestClose() {
  if (saving.value || activeForm.value || status.value === 'pending') return
  emit('close')
}

onBeforeRouteLeave(canDiscard)

async function reloadAdvances() {
  closeForm()
  page.value = 1
  await execute()
}

function handleSaveError(error: unknown) {
  const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
  if (code === 400) {
    formError.value = 'Check the payment details and try again.'
    return
  }
  needsReload.value = true
  formError.value = code === 401 || code === 403
    ? 'Your session no longer permits this action. Sign in again.'
    : 'Could not confirm the save. Reload payments and check the payment history before trying again.'
}

watch(() => paymentDraft.value?.method, (method) => { if (method === 'cash') evidenceFile.value = null })

function selectEvidence(event: Event) {
  const input = event.currentTarget
  if (!(input instanceof HTMLInputElement)) return
  evidenceFile.value = null
  formError.value = ''
  const file = input.files?.[0]
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > 5_000_000) {
    input.value = ''
    formError.value = 'Choose a PDF up to 5 MB.'
    return
  }
  evidenceFile.value = file
}

async function recordPayment() {
  const draft = paymentDraft.value
  const importOrder = data.value?.import
  if (!draft || !importOrder || !canCollect.value || !canView.value || saving.value || needsReload.value) return

  const body = { ...draft, stage: importOrder.stage, payer: 'customer' as const }
  const schema = body.method !== 'cash' ? createNonCashImportPaymentSchema()
    : body.stage === 'down_payment' ? createCashImportDownPaymentSchema() : createCashImportAdvanceSchema()
  const input = schema.safeParse(body)
  if (!input.success) {
    formError.value = input.error.issues[0]?.message ?? 'Check the payment details.'
    return
  }
  if (input.data.amountMinor > availableMinor.value) {
    formError.value = 'Enter an amount within the remaining limit for this stage.'
    return
  }
  let upload: FormData | null = null
  if (body.method !== 'cash') {
    const file = evidenceFile.value
    if (!file) {
      formError.value = 'Attach a PDF as evidence before saving.'
      return
    }
    upload = new FormData()
    upload.append('details', JSON.stringify(body))
    upload.append('evidence', file.slice(0, file.size, 'application/pdf'), file.name)
  }
  if (!window.confirm(`Record this ${stageLabel.value} for ${importOrder.reference}?`)) return

  saving.value = true
  formError.value = ''
  try {
    const payment = upload
      ? await $fetch(`/api/imports/${importOrder.id}/noncash-payment`, { method: 'POST', body: upload, retry: 0 })
      : body.stage === 'down_payment'
      ? await $fetch(`/api/imports/${importOrder.id}/cash-down-payment`, { method: 'POST', body, retry: 0 })
      : await $fetch(`/api/imports/${importOrder.id}/cash-advance`, { method: 'POST', body, retry: 0 })
    notice.value = `Payment ${payment.reference} recorded and awaiting verification.`
    await reloadAdvances()
  } catch (error: unknown) {
    handleSaveError(error)
  } finally {
    saving.value = false
  }
}

async function decidePayment() {
  const draft = decisionDraft.value
  const importOrder = data.value?.import
  if (!draft || !importOrder?.canReviewPayments || !canView.value || saving.value || needsReload.value) return
  if (draft.decision === 'verify' && !canVerify.value) return

  const input = decideImportPaymentSchema.safeParse({
    decision: draft.decision, reason: draft.reason,
    chequeClearedDate: draft.decision === 'verify' && draft.payment.method === 'cheque' ? draft.clearanceDate : undefined,
  })
  if (!input.success) {
    formError.value = input.error.issues[0]?.path[0] === 'chequeClearedDate'
      ? 'Enter the cheque clearance date.' : 'Enter a decision reason of up to 500 characters.'
    return
  }
  const action = input.data.decision === 'verify' ? 'Verify' : 'Reject'
  if (!window.confirm(`${action} payment ${draft.payment.reference}?`)) return

  saving.value = true
  formError.value = ''
  try {
    const result = await $fetch(`/api/imports/${importOrder.id}/payments/${draft.payment.id}/decision`, {
      method: 'POST', body: input.data, retry: 0,
    })
    notice.value = result.receiptReference
      ? `Payment verified. Receipt reference ${result.receiptReference}.`
      : `Payment ${draft.payment.reference} rejected.`
    await reloadAdvances()
  } catch (error: unknown) {
    handleSaveError(error)
  } finally {
    saving.value = false
  }
}

async function findImport() {
  if (activeForm.value || saving.value) return
  const input = importAdvanceLookupSchema.safeParse({ reference: referenceInput.value, stage: stageInput.value })
  if (!input.success) {
    validationError.value = 'Enter a full import reference such as IMP-2026-000001.'
    return
  }
  validationError.value = ''
  notice.value = ''
  reference.value = input.data.reference
  stage.value = input.data.stage
  page.value = 1
  await execute()
}

onMounted(() => {
  const linked = importAdvanceLookupSchema.safeParse({ reference: props.initialReference ?? route.query.reference, stage: route.query.stage })
  if (!linked.success) return
  referenceInput.value = linked.data.reference
  stageInput.value = linked.data.stage
  void findImport()
})

async function changePage(next: number) {
  page.value = next
  await execute()
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: businessTimeZone })
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-xl font-semibold">Import payments</h2>
      <UButton v-if="embedded" type="button" variant="outline" :disabled="saving || activeForm || status === 'pending'" @click="requestClose">Close</UButton>
    </div>
    <p v-if="sessionStatus === 'idle' || sessionStatus === 'pending'" role="status">Checking access…</p>
    <p v-else-if="!canView" role="alert">Sign in as CEO or Manager to view import payments.</p>
    <template v-else>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="findImport">
        <UFormField v-if="!embedded" label="Import reference" :error="validationError || undefined" required>
          <UInput v-model="referenceInput" type="search" :maxlength="24" :disabled="status === 'pending' || activeForm" required />
        </UFormField>
        <UFormField label="Payment stage">
          <USelect v-model="stageInput" :items="stageOptions" :disabled="status === 'pending' || activeForm" />
        </UFormField>
        <UButton type="submit" :loading="status === 'pending'" :disabled="status === 'pending' || activeForm">{{ embedded ? 'View stage' : 'Find import' }}</UButton>
      </form>
      <p v-if="notice" role="status">{{ notice }}</p>
      <SspWheelLoader v-if="status === 'pending'" inline label="Loading import payments…" />
      <p v-else-if="reference && error" role="alert" class="text-error">
        {{ error.statusCode === 404 ? 'No confirmed or purchased customer import matches that reference.' : 'Could not load payments. Check your session and try again.' }}
      </p>
      <template v-else-if="reference && data">
        <UCard>
          <template #header>
            <h2 class="font-semibold">{{ data.import.reference }}</h2>
            <p v-if="data.import.cancelledAt !== null" class="text-sm text-muted">Cancelled import</p>
          </template>
          <template #footer>
            <a :href="`/api/imports/${data.import.id}/payment-statement.pdf`" download class="text-primary underline">Download payment statement preview</a>
          </template>
          <dl class="grid gap-3 sm:grid-cols-2">
            <div><dt>Agreed {{ stageLabel }}</dt><dd>LKR {{ formatLkrForDisplay(data.import.requiredMinor) }}</dd></div>
            <div><dt>Net verified</dt><dd>LKR {{ formatLkrForDisplay(data.import.verifiedMinor) }}</dd></div>
            <div><dt>Pending</dt><dd>LKR {{ formatLkrForDisplay(data.import.pendingMinor) }}</dd></div>
            <div><dt>Remaining to verify</dt><dd>LKR {{ formatLkrForDisplay(data.import.remainingMinor) }}</dd></div>
          </dl>
        </UCard>
        <UButton v-if="canCollect && availableMinor > 0" :disabled="activeForm || saving" @click="openPaymentForm">
          Record {{ stageLabel }}
        </UButton>
        <UCard v-if="paymentDraft || decisionDraft">
          <template #header>
            <h2 class="font-semibold">
              {{ paymentDraft ? `Record ${stageLabel}` : `Review ${decisionDraft?.payment.reference}` }}
            </h2>
          </template>
          <form v-if="paymentDraft" class="space-y-4" @submit.prevent="recordPayment">
            <fieldset class="grid gap-4 sm:grid-cols-2" :disabled="saving || needsReload">
              <UFormField label="Payment method" required>
                <USelect v-model="paymentDraft.method" :items="methodOptions" />
              </UFormField>
              <UFormField v-if="paymentDraft.method !== 'cash'" label="Payment evidence PDF" hint="Up to 5 MB" required>
                <input type="file" accept="application/pdf,.pdf" required @change="selectEvidence">
              </UFormField>
              <UFormField label="Amount (LKR)" :hint="`Up to LKR ${formatLkrMinorUnits(availableMinor)}`" required>
                <UInput v-model="paymentDraft.amount" inputmode="decimal" :maxlength="17" required />
              </UFormField>
              <UFormField label="Payment date" hint="Sri Lanka date" required>
                <UInput v-model="paymentDraft.paymentDate" type="date" :max="today" required />
              </UFormField>
              <UFormField v-if="paymentDraft.paymentDate && paymentDraft.paymentDate < today" label="Backdate reason" required>
                <UInput v-model="paymentDraft.backdateReason" :maxlength="500" required />
              </UFormField>
              <UFormField label="Transaction reference">
                <UInput v-model="paymentDraft.transactionReference" :maxlength="150" />
              </UFormField>
              <UFormField label="Notes" class="sm:col-span-2">
                <UTextarea v-model="paymentDraft.notes" class="w-full" :maxlength="500" />
              </UFormField>
            </fieldset>
            <UButton v-if="!needsReload" type="submit" :loading="saving" :disabled="saving">Save pending payment</UButton>
          </form>
          <form v-else-if="decisionDraft" class="space-y-4" @submit.prevent="decidePayment">
            <p>LKR {{ formatLkrForDisplay(decisionDraft.payment.amountMinor) }}</p>
            <fieldset class="space-y-4" :disabled="saving || needsReload">
              <UFormField label="Decision" required>
                <USelect v-model="decisionDraft.decision" :items="canVerify ? decisionOptions : decisionOptions.filter(option => option.value === 'reject')" />
              </UFormField>
              <UFormField v-if="decisionDraft.decision === 'verify' && decisionDraft.payment.method === 'cheque'" label="Cheque clearance date" hint="Sri Lanka date" required>
                <UInput v-model="decisionDraft.clearanceDate" type="date" :min="formatColomboDateInput(decisionDraft.payment.paidAt)" :max="today" required />
              </UFormField>
              <UFormField label="Decision reason" required>
                <UTextarea v-model="decisionDraft.reason" class="w-full" :maxlength="500" required />
              </UFormField>
            </fieldset>
            <UButton v-if="!needsReload" type="submit" :loading="saving" :disabled="saving">Save decision</UButton>
          </form>
          <p v-if="formError" role="alert" class="mt-4 text-error">{{ formError }}</p>
          <template #footer>
            <UButton v-if="needsReload" type="button" variant="outline" @click="reloadAdvances">Reload payments</UButton>
            <UButton v-else type="button" variant="ghost" :disabled="saving" @click="canDiscard() && closeForm()">Close form</UButton>
          </template>
        </UCard>
        <p v-if="!data.payments.length" role="status">No {{ stageLabel }} payments on this page.</p>
        <ul v-else class="divide-y divide-default" :aria-label="`${stageLabel} payments`">
          <li v-for="payment in data.payments" :key="payment.id" class="flex flex-wrap items-start justify-between gap-3 py-3">
            <div>
              <p class="font-medium">{{ payment.reference }} · <span class="capitalize">{{ payment.status }}</span></p>
              <p v-if="payment.receiptReference" class="text-sm">Receipt {{ payment.receiptReference }}</p>
            </div>
            <div class="text-sm">
              <p>LKR {{ formatLkrForDisplay(payment.amountMinor) }} · {{ methodLabels[payment.method] }}</p>
              <p>{{ dateFormatter.format(payment.paidAt) }} (Sri Lanka date)</p>
              <p v-if="payment.chequeClearedAt !== null">Cheque cleared {{ dateFormatter.format(payment.chequeClearedAt) }}</p>
              <a v-if="payment.hasEvidence" :href="`/api/imports/${data.import.id}/payments/${payment.id}/evidence`" download class="text-primary underline">Download evidence</a>
            </div>
            <UButton
              v-if="data.import.canReviewPayments && payment.status === 'pending' && (session?.role === 'ceo' || !payment.recordedByCurrentUser)"
              variant="outline"
              :disabled="activeForm || saving"
              @click="openDecisionForm(payment)"
            >
              Review payment
            </UButton>
            <UButton
              v-if="payment.status === 'verified' && payment.receiptReference"
              type="button"
              variant="outline"
              :disabled="activeForm || saving"
              @click="refundPaymentReference = payment.reference"
            >
              {{ session?.role === 'ceo' ? 'Refunds' : 'Refund vouchers' }}
            </UButton>
            <UButton
              v-if="session?.role === 'ceo' && payment.status === 'verified' && payment.receiptReference"
              type="button"
              variant="outline"
              :disabled="activeForm || saving"
              @click="correctionPaymentReference = payment.reference"
            >
              Corrections
            </UButton>
          </li>
        </ul>
        <nav v-if="page > 1 || data.hasNextPage" class="flex items-center gap-3" aria-label="Import payment pages">
          <UButton variant="outline" :disabled="page === 1 || activeForm || saving" @click="changePage(page - 1)">Previous</UButton>
          <span>Page {{ page }}</span>
          <UButton variant="outline" :disabled="!data.hasNextPage || page >= 100_000 || activeForm || saving" @click="changePage(page + 1)">Next</UButton>
        </nav>
      </template>
      <PaymentRefundPanel
        v-if="refundPaymentReference"
        :key="refundPaymentReference"
        :payment-reference="refundPaymentReference"
        :can-manage="session?.role === 'ceo'"
        @close="refundPaymentReference = null"
        @balance-changed="execute()"
      />
      <PaymentCorrectionPanel
        v-if="session?.role === 'ceo' && correctionPaymentReference"
        :key="correctionPaymentReference"
        :payment-reference="correctionPaymentReference"
        @close="correctionPaymentReference = null"
        @balance-changed="execute()"
      />
    </template>
  </div>
</template>
