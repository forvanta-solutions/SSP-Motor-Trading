<script setup lang="ts">
import { formatLkrForDisplay } from '../../../shared/money/lkr'
import { businessTimeZone, formatColomboDateInput } from '../../../shared/time/colombo'
import { cancelSaleDraftSchema, decideSaleDraftSchema } from '../../../shared/validation/sale'

definePageMeta({ layout: 'account' })
useSeoMeta({ title: 'Sale details', robots: 'noindex, nofollow' })

const route = useRoute()
const saleId = computed(() => String(route.params.saleId))
const { data: sale, status, error, refresh } = await useFetch(
  () => `/api/sales/${saleId.value}` as const,
  { method: 'GET', server: false },
)
const cancelling = ref(false)
const agreementOpen = ref(false)
const transferOpen = ref(false)
const priceRevisionOpen = ref(false)
const revisionEvidenceOpen = ref(false)
const revisionDecision = ref<'approve' | 'reject' | null>(null)
const revisionDecisionReason = ref('')
type ApprovalKind = 'manager_draft' | 'negotiated_price'
const approval = ref<{
  id: string
  version: number
  kind: ApprovalKind
  decision: 'approve' | 'reject' | undefined
  reason: string
} | null>(null)
const reason = ref('')
const saving = ref(false)
const reloadRequired = ref(false)
const actionError = ref('')
const notice = ref('')
const historicalInvoiceVersion = ref<number | ''>('')
const latestInvoiceVersion = computed(() => sale.value?.invoice?.version ?? 0)
const historicalInvoicePreview = computed(() => {
  const version = historicalInvoiceVersion.value
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1 || version >= latestInvoiceVersion.value) return null
  return `/api/sales/${saleId.value}/invoice?version=${version}&format=pdf`
})
watch([saleId, latestInvoiceVersion], () => { historicalInvoiceVersion.value = '' })
const settlementLabels = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }
const roleLabels = { ceo: 'CEO', manager: 'Manager' }
const approvalLabels = { manager_draft: 'Manager-created draft', negotiated_price: 'Negotiated price' }
const decisionOptions: { label: string, value: 'approve' | 'reject' }[] = [
  { label: 'Approve', value: 'approve' }, { label: 'Reject', value: 'reject' },
]
const draftFormOpen = computed(() => cancelling.value || !!approval.value || agreementOpen.value || transferOpen.value)
const canConfirm = computed(() => sale.value?.status === 'draft'
  && sale.value.confirmationChecks.every(check => check.met))
const requiredApprovals = computed<ApprovalKind[]>(() => {
  const kinds: ApprovalKind[] = []
  if (sale.value?.createdByRole === 'manager') kinds.push('manager_draft')
  if (sale.value?.requiresNegotiatedPriceApproval) kinds.push('negotiated_price')
  return kinds
})
const approvalRows = computed(() => requiredApprovals.value.map(kind => ({
  kind,
  result: sale.value?.decisions.find(decision => decision.kind === kind),
})))
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone,
})

function canLeave() {
  const hasReason = reason.value.trim() || approval.value?.reason.trim() || revisionDecisionReason.value.trim()
  return !saving.value && (!hasReason || window.confirm('Discard the unsaved reason?'))
}

onBeforeRouteLeave(canLeave)

function closeCancellation() {
  cancelling.value = false
  reason.value = ''
  reloadRequired.value = false
  actionError.value = ''
}

function closeApproval() {
  approval.value = null
  reloadRequired.value = false
  actionError.value = ''
}

async function reloadSale() {
  agreementOpen.value = false
  transferOpen.value = false
  priceRevisionOpen.value = false
  revisionEvidenceOpen.value = false
  revisionDecision.value = null
  revisionDecisionReason.value = ''
  closeCancellation()
  closeApproval()
  await refresh()
}

async function importPaymentsTransferred() {
  notice.value = 'Import payments transferred to the sale.'
  await Promise.all([reloadSale(), refreshNuxtData(`sale-payment-history:${saleId.value}`)])
}

async function agreementUploaded() {
  notice.value = 'Signed sale agreement uploaded.'
  await reloadSale()
}

async function priceRevisionSaved() {
  notice.value = 'Price revision request saved for approval.'
  await reloadSale()
}

async function revisionEvidenceUploaded() {
  notice.value = 'Customer agreement evidence uploaded.'
  await reloadSale()
}

async function submitRevisionDecision() {
  const current = sale.value
  const request = current?.latestPriceRevisionRequest
  const reason = revisionDecisionReason.value.trim()
  const decision = revisionDecision.value
  if (!current?.canRequestPriceRevision || !request || request.decision || !decision || saving.value || reloadRequired.value || !reason) return
  if (decision === 'approve' && !current.latestPriceRevisionEvidence) return
  if (!window.confirm(decision === 'approve' ? 'Approve the proposed price and payment plan and issue a revised invoice?' : 'Reject this request and keep the current invoice?')) return

  saving.value = true
  actionError.value = ''
  notice.value = ''
  try {
    const options = { method: 'POST' as const, body: { requestId: request.id, reason }, retry: 0 as const }
    if (decision === 'approve') {
      await $fetch(`/api/sales/${current.id}/price-revision-approval`, options)
      notice.value = 'Price revision approved and revised invoice issued.'
    } else {
      await $fetch(`/api/sales/${current.id}/price-revision-rejection`, options)
      notice.value = 'Price revision request rejected.'
    }
    await reloadSale()
  } catch {
    reloadRequired.value = true
    actionError.value = 'Reload the sale and check the latest decision, agreement evidence, and pending payments before retrying.'
  } finally {
    saving.value = false
  }
}

function openApproval(kind: ApprovalKind) {
  const current = sale.value
  if (!current?.canReviewDraft || saving.value || cancelling.value || approval.value) return
  approval.value = { id: current.id, version: current.version, kind, decision: undefined, reason: '' }
  actionError.value = ''
  notice.value = ''
}

async function recordApproval() {
  const draft = approval.value
  if (!draft || !sale.value?.canReviewDraft || saving.value || reloadRequired.value) return
  const input = decideSaleDraftSchema.safeParse({
    version: draft.version, kind: draft.kind, decision: draft.decision, reason: draft.reason,
  })
  if (!input.success) {
    actionError.value = 'Select a decision and enter a reason of up to 500 characters.'
    return
  }
  const action = input.data.decision === 'approve' ? 'Approve' : 'Reject'
  if (!window.confirm(`${action} this sale draft's ${approvalLabels[draft.kind].toLowerCase()} review?`)) return

  saving.value = true
  actionError.value = ''
  try {
    await $fetch(`/api/sales/${draft.id}/decision`, { method: 'POST', body: input.data, retry: 0 })
    notice.value = 'CEO decision recorded.'
    await reloadSale()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    reloadRequired.value = true
    actionError.value = code === 401 || code === 403
      ? 'Sign in as CEO to record this decision.'
      : 'Reload the sale and check the current draft and existing decisions before trying again.'
  } finally {
    saving.value = false
  }
}

async function submitCancellation() {
  const current = sale.value
  if (!current || saving.value || reloadRequired.value) return
  const confirmed = current.status === 'confirmed'
  if (confirmed ? !current.canAuthorizeCancellation : current.status !== 'draft') return
  const input = cancelSaleDraftSchema.safeParse({ reason: reason.value })
  if (!input.success) {
    actionError.value = 'Enter a cancellation reason of up to 500 characters.'
    return
  }
  const outcome = current.importReference ? 'return its vehicle allocation to the import' : 'release its vehicle allocation'
  const confirmation = confirmed
    ? `Authorize cancellation of ${current.reference}? The vehicle stays allocated while settlement is pending.`
    : `Cancel draft ${current.reference} and ${outcome}?`
  if (!window.confirm(confirmation)) return

  saving.value = true
  actionError.value = ''
  try {
    if (confirmed) {
      await $fetch(`/api/sales/${current.id}/authorize-cancellation`, { method: 'POST', body: input.data, retry: 0 })
      notice.value = 'Cancellation authorized. The vehicle stays allocated pending financial settlement.'
    } else {
      await $fetch(`/api/sales/${current.id}/cancel`, { method: 'POST', body: input.data, retry: 0 })
      notice.value = current.importReference
        ? 'Sale draft cancelled. The vehicle allocation returned to the import.'
        : 'Sale draft cancelled and vehicle allocation released.'
    }
    clearNuxtData('internal-sale-list')
    await reloadSale()
  } catch (error: unknown) {
    const code = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
    reloadRequired.value = true
    actionError.value = code === 401 || code === 403
      ? (confirmed ? 'Sign in as CEO to authorize cancellation.' : 'Sign in as CEO or Manager to cancel this draft.')
      : 'Reload the sale and check its current status before trying again.'
  } finally {
    saving.value = false
  }
}

async function confirmDraft() {
  const current = sale.value
  if (!current || !canConfirm.value || draftFormOpen.value || saving.value || reloadRequired.value) return
  if (!window.confirm(`Confirm sale ${current.reference} and issue its invoice?`)) return

  saving.value = true
  notice.value = ''
  actionError.value = ''
  try {
    const result = await $fetch(`/api/sales/${current.id}/confirm`, {
      method: 'POST', body: { version: current.version }, retry: 0,
    })
    notice.value = `Sale confirmed. Invoice ${result.invoiceReference} issued.`
    clearNuxtData('internal-sale-list')
    await reloadSale()
  } catch {
    reloadRequired.value = true
    actionError.value = 'Reload the sale to check whether confirmation succeeded. Review any pending checks before trying again.'
  } finally {
    saving.value = false
  }
}

async function finalizeCancellation() {
  const current = sale.value
  if (!current?.canFinalizeCancellation || saving.value || reloadRequired.value) return
  const outcome = current.importReference ? 'return the vehicle allocation to the customer import' : 'release the vehicle allocation'
  if (!window.confirm(`Finalize cancellation of ${current.reference} and ${outcome}?`)) return

  saving.value = true
  actionError.value = ''
  notice.value = ''
  try {
    const result = await $fetch(`/api/sales/${current.id}/finalize-cancellation`, { method: 'POST', retry: 0 })
    notice.value = result.vehicleReleased ? 'Sale cancelled and vehicle allocation released.' : 'Sale cancelled. The vehicle remains allocated to the customer import.'
    clearNuxtData('internal-sale-list')
    await reloadSale()
  } catch {
    reloadRequired.value = true
    actionError.value = 'Reload the sale and check its settlement and allocation before trying again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="v1-page workspace-page">
    <NuxtLink to="/sales" class="workspace-back">← Back to sales</NuxtLink>
    <p v-if="notice" class="reservation-feedback" role="status">{{ notice }}</p>
    <p v-if="(status === 'idle' || status === 'pending') && !sale" class="public-state"><SspWheelLoader inline label="Loading sale…" /></p>
    <div v-else-if="error" class="reservation-empty">
      <h2>Sale unavailable</h2>
      <p role="alert">Check the reference and your permissions.</p>
    </div>
    <template v-else-if="sale">
      <header class="vehicle-record-hero">
        <p class="eyebrow">{{ sale.importReference ? 'IMPORT-LINKED SALE' : 'DIRECT SALE' }} · {{ sale.vehicleReference }}</p>
        <h1>{{ sale.reference }}</h1>
        <div class="vehicle-record-tags">
          <span class="reservation-status" :class="`is-${sale.status}`">{{ sale.status.replaceAll('_', ' ') }}</span>
          <span v-if="sale.saleFinancialStatus === 'sold'" class="reservation-status is-confirmed">Fully settled · vehicle marked Sold</span>
          <strong class="vehicle-record-price">LKR {{ formatLkrForDisplay(sale.sellingPriceMinor) }}</strong>
        </div>
        <p v-if="sale.status === 'cancellation_pending'" class="import-limitation">The vehicle remains allocated while financial settlement is pending.</p>
      </header>
      <div class="record-grid">
        <div class="record-main">
          <section class="staff-record-detail" aria-labelledby="sale-summary-heading">
            <h2 id="sale-summary-heading">Sale summary</h2>
            <dl class="record-facts">
              <div><dt>Customer</dt><dd>{{ sale.customerName }}<small>{{ sale.customerReference }}</small></dd></div>
              <div><dt>Vehicle</dt><dd>{{ sale.vehicleMake }} {{ sale.vehicleModel }}<small>{{ sale.vehicleReference }}</small></dd></div>
              <div><dt>{{ sale.importReference ? 'Approved import price' : 'Approved vehicle price basis' }}</dt><dd>LKR {{ formatLkrForDisplay(sale.approvedPriceBasisMinor) }}</dd></div>
              <div v-if="sale.importReference"><dt>Linked import</dt><dd>{{ sale.importReference }}</dd></div>
              <div><dt>{{ sale.invoice ? 'Confirmed selling price' : 'Proposed selling price' }}</dt><dd>LKR {{ formatLkrForDisplay(sale.sellingPriceMinor) }}</dd></div>
              <template v-if="!sale.paymentTargets">
                <div><dt>Down payment</dt><dd>LKR {{ formatLkrForDisplay(sale.downPaymentMinor) }}</dd></div>
                <div v-if="sale.importReference"><dt>Agreed advance</dt><dd>LKR {{ formatLkrForDisplay(sale.advanceMinor) }}</dd></div>
                <div><dt>Planned final balance</dt><dd>LKR {{ formatLkrForDisplay(sale.finalBalanceMinor) }}<small>{{ settlementLabels[sale.finalSettlementSource] }}</small></dd></div>
              </template>
              <div><dt>Created by role</dt><dd>{{ roleLabels[sale.createdByRole] }}</dd></div>
              <div v-if="!sale.invoice"><dt>Draft expiry</dt><dd>{{ sale.expiresAt === null ? 'No expiry for linked import' : dateFormatter.format(sale.expiresAt) }}<small v-if="sale.expiresAt !== null">Sri Lanka time</small></dd></div>
              <div v-if="sale.representativeName"><dt>Representative</dt><dd>{{ sale.representativeName }}</dd></div>
              <div v-if="sale.cancellationReason"><dt>Cancellation reason</dt><dd class="whitespace-pre-wrap">{{ sale.cancellationReason }}</dd></div>
            </dl>
          </section>
          <UCard v-if="sale.cancellationSettlement">
            <template #header><h2 class="font-semibold">Cancellation settlement</h2></template>
            <ul v-if="sale.cancellationSettlement.pendingPayments || sale.cancellationSettlement.unsettledPayments || sale.cancellationSettlement.unresolvedRefunds" class="list-disc space-y-1 pl-5">
              <li v-if="sale.cancellationSettlement.pendingPayments">Pending payments still need a decision.</li>
              <li v-if="sale.cancellationSettlement.unsettledPayments">One or more payments still have funds to settle.</li>
              <li v-if="sale.cancellationSettlement.unresolvedRefunds">One or more refunds need resolution.</li>
            </ul>
            <p v-else>The payment and refund checks are complete.</p>
            <p v-if="actionError" class="mt-3 text-error" role="alert">{{ actionError }}</p>
            <UButton v-if="reloadRequired" class="mt-3" variant="outline" @click="reloadSale">Reload sale</UButton>
            <UButton v-else-if="sale.canFinalizeCancellation" class="mt-3" color="error" variant="outline" :loading="saving" :disabled="saving" @click="finalizeCancellation">Finalize cancellation</UButton>
          </UCard>
          <UCard v-if="sale.paymentTargets && sale.verifiedPaymentTotals">
            <template #header><h2 class="font-semibold">Payment plan</h2></template>
            <template #footer>
              <a :href="`/api/sales/${sale.id}/payment-statement.pdf`" download class="text-primary underline">Download payment statement preview</a>
            </template>
            <dl class="record-facts">
              <div v-if="sale.paymentTargets.advance.targetMinor > 0">
                <dt>Advance target</dt>
                <dd>LKR {{ formatLkrForDisplay(sale.paymentTargets.advance.targetMinor) }}<small>LKR {{ formatLkrForDisplay(sale.verifiedPaymentTotals.advanceMinor) }} net verified</small></dd>
              </div>
              <div>
                <dt>Down payment target</dt>
                <dd>LKR {{ formatLkrForDisplay(sale.paymentTargets.downPayment.targetMinor) }}<small>LKR {{ formatLkrForDisplay(sale.verifiedPaymentTotals.downPaymentMinor) }} net verified</small></dd>
              </div>
              <div>
                <dt>Final payment target</dt>
                <dd>LKR {{ formatLkrForDisplay(sale.paymentTargets.finalBalance.targetMinor) }} · {{ settlementLabels[sale.finalSettlementSource] }}<small>LKR {{ formatLkrForDisplay(sale.verifiedPaymentTotals.finalBalanceMinor) }} net verified</small></dd>
              </div>
              <div>
                <dt>Gross verified payments</dt>
                <dd>LKR {{ formatLkrForDisplay(BigInt(sale.verifiedPaymentTotals.grossMinor)) }}</dd>
              </div>
              <div>
                <dt>Verified refunds</dt>
                <dd>LKR {{ formatLkrForDisplay(BigInt(sale.verifiedPaymentTotals.refundMinor)) }}</dd>
              </div>
              <div v-if="sale.verifiedPaymentTotals.correctionReductionMinor !== '0'">
                <dt>Corrections and reversals</dt>
                <dd>LKR {{ formatLkrForDisplay(BigInt(sale.verifiedPaymentTotals.correctionReductionMinor)) }} deducted</dd>
              </div>
              <div>
                <dt>Net verified receipts</dt>
                <dd>LKR {{ formatLkrForDisplay(sale.verifiedPaymentTotals.totalMinor) }}</dd>
              </div>
              <div v-if="sale.status !== 'cancelled'">
                <dt>{{ sale.verifiedPaymentTotals.totalMinor > sale.sellingPriceMinor ? 'Excess verified funds' : 'Outstanding balance' }}</dt>
                <dd>LKR {{ formatLkrForDisplay(Math.abs(sale.sellingPriceMinor - sale.verifiedPaymentTotals.totalMinor)) }}</dd>
              </div>
            </dl>
          </UCard>
          <SalePaymentHistory
            v-if="sale.paymentTargets"
            :key="sale.id"
            :sale-id="sale.id"
            :can-record="sale.status === 'confirmed'"
            :can-verify="sale.status === 'confirmed' || sale.status === 'cancellation_pending'"
            :final-settlement-source="sale.finalSettlementSource"
            @reload="reloadSale"
            @decision-saved="refresh()"
          />
          <UCard v-if="sale.invoice || sale.status === 'confirmed' || sale.status === 'cancellation_pending'">
            <template #header><h2 class="font-semibold">Sales invoice</h2></template>
            <template v-if="sale.invoice">
              <p>{{ sale.invoice.reference }} · Version {{ sale.invoice.version }}</p>
              <p>Issued {{ dateFormatter.format(sale.invoice.issuedAt) }} (Sri Lanka time)</p>
              <p>Invoice total LKR {{ formatLkrForDisplay(sale.invoice.sellingPriceMinor) }}</p>
              <a :href="`/api/sales/${sale.id}/invoice?version=${sale.invoice.version}&format=pdf`" download class="mt-2 inline-block text-primary underline">Download latest internal preview</a>
              <div v-if="sale.invoice.version > 1" class="mt-4 space-y-2 border-t border-default pt-4">
                <UFormField label="Earlier invoice version" :help="`Enter a version from 1 to ${sale.invoice.version - 1}.`">
                  <UInput v-model.number="historicalInvoiceVersion" type="number" :min="1" :max="sale.invoice.version - 1" :step="1" />
                </UFormField>
                <a v-if="historicalInvoicePreview" :href="historicalInvoicePreview" download class="inline-block text-primary underline">
                  Download version {{ historicalInvoiceVersion }} preview
                </a>
              </div>
            </template>
            <p v-else role="alert">The issued invoice could not be found.</p>
            <template v-if="sale.canRequestPriceRevision" #footer>
              <div class="space-y-2">
                <p v-if="sale.latestPriceRevisionRequest">
                  Latest proposed price LKR {{ formatLkrForDisplay(sale.latestPriceRevisionRequest.sellingPriceMinor) }}
                  · {{ dateFormatter.format(sale.latestPriceRevisionRequest.requestedAt) }} (Sri Lanka time)
                </p>
                <p v-if="sale.latestPriceRevisionRequest && !sale.latestPriceRevisionRequest.decision">
                  Proposed down payment LKR {{ formatLkrForDisplay(sale.latestPriceRevisionRequest.downPaymentMinor) }}
                  · Final payer {{ settlementLabels[sale.latestPriceRevisionRequest.finalSettlementSource] }}
                </p>
                <p v-if="sale.latestPriceRevisionRequest?.decision === 'reject'" class="whitespace-pre-wrap break-words">Rejected · {{ sale.latestPriceRevisionRequest.decisionReason }}</p>
                <p v-if="sale.latestPriceRevisionEvidence">
                  <a :href="`/api/sales/${sale.id}/price-revision-evidence?evidenceId=${sale.latestPriceRevisionEvidence.id}`" download class="text-primary underline">Download latest agreement evidence</a>
                  · {{ dateFormatter.format(sale.latestPriceRevisionEvidence.submittedAt) }} (Sri Lanka time)
                </p>
                <div v-if="!cancelling && !priceRevisionOpen && !revisionEvidenceOpen && !revisionDecision && !transferOpen" class="flex flex-wrap gap-2">
                  <UButton variant="outline" @click="priceRevisionOpen = true">Request price revision</UButton>
                  <UButton v-if="sale.latestPriceRevisionRequest && !sale.latestPriceRevisionRequest.decision" variant="outline" @click="revisionEvidenceOpen = true">Upload agreement evidence</UButton>
                  <UButton v-if="sale.latestPriceRevisionRequest && !sale.latestPriceRevisionRequest.decision && sale.latestPriceRevisionEvidence" variant="outline" @click="revisionDecision = 'approve'">Approve and revise invoice</UButton>
                  <UButton v-if="sale.latestPriceRevisionRequest && !sale.latestPriceRevisionRequest.decision" color="error" variant="outline" @click="revisionDecision = 'reject'">Reject request</UButton>
                </div>
                <form v-if="revisionDecision" class="space-y-3" @submit.prevent="submitRevisionDecision">
                  <UFormField :label="revisionDecision === 'approve' ? 'Approval reason' : 'Rejection reason'" required>
                    <UTextarea v-model="revisionDecisionReason" :maxlength="500" :disabled="saving || reloadRequired" required />
                  </UFormField>
                  <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
                  <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadSale">Reload sale</UButton>
                  <UButton v-else type="submit" :color="revisionDecision === 'approve' ? 'primary' : 'error'" :loading="saving" :disabled="saving || !revisionDecisionReason.trim()">{{ revisionDecision === 'approve' ? 'Approve revision' : 'Confirm rejection' }}</UButton>
                  <UButton type="button" variant="ghost" :disabled="saving || reloadRequired" @click="canLeave() && reloadSale()">Close form</UButton>
                </form>
              </div>
            </template>
          </UCard>
          <SalePriceRevisionForm
            v-if="priceRevisionOpen && sale.canRequestPriceRevision && sale.invoice"
            :key="`${sale.id}:${sale.invoice.version}`"
            :sale-id="sale.id"
            :invoice-version="sale.invoice.version"
            :current-price-minor="sale.invoice.sellingPriceMinor"
            :advance-minor="sale.advanceMinor"
            :down-payment-minor="sale.downPaymentMinor"
            :final-settlement-source="sale.finalSettlementSource"
            @close="priceRevisionOpen = false"
            @reload="reloadSale"
            @saved="priceRevisionSaved"
          />
          <SalePriceRevisionEvidenceForm
            v-if="revisionEvidenceOpen && sale.canRequestPriceRevision && sale.latestPriceRevisionRequest"
            :key="sale.latestPriceRevisionRequest.id"
            :sale-id="sale.id"
            :request-id="sale.latestPriceRevisionRequest.id"
            @close="revisionEvidenceOpen = false"
            @reload="reloadSale"
            @uploaded="revisionEvidenceUploaded"
          />
          <UCard>
            <template #header><h2 class="font-semibold">Signed sale agreement</h2></template>
            <p v-if="sale.agreement">
              Upload {{ sale.agreement.uploadVersion }} · Sale version {{ sale.agreement.saleVersion }}
              · Signed {{ formatColomboDateInput(sale.agreement.signedAt) }}
              · Final balance due {{ sale.agreement.finalBalanceDueDate ?? 'not recorded' }}
            </p>
            <p v-else>No signed sale agreement uploaded.</p>
            <p v-if="sale.agreement && sale.agreement.saleVersion !== sale.version" class="text-sm text-muted">
              The uploaded agreement belongs to an earlier sale version.
            </p>
            <AgreementVersionHistory v-if="sale.agreement" kind="sale" :record-id="sale.id" />
            <template #footer>
              <div class="flex flex-wrap items-center gap-3">
                <a v-if="sale.agreement" :href="`/api/sales/${sale.id}/agreement`" download class="text-primary underline">Download latest agreement</a>
                <UButton v-if="sale.status === 'draft' && !agreementOpen" variant="outline" :disabled="draftFormOpen || saving || reloadRequired" @click="agreementOpen = true">
                  {{ sale.agreement ? 'Upload new agreement version' : 'Upload signed agreement' }}
                </UButton>
              </div>
            </template>
          </UCard>
          <SaleAgreementUploadForm
            v-if="agreementOpen"
            :sale-id="sale.id"
            :sale-version="sale.version"
            :previous-upload-version="sale.agreement?.uploadVersion ?? 0"
            @uploaded="agreementUploaded"
            @reload="reloadSale"
            @close="agreementOpen = false"
          />
          <UCard v-if="sale.importReference && (!sale.paymentTargets || sale.canTransferImportPayments)">
            <template #header><h2 class="font-semibold">Import payment transfers</h2></template>
            <p>Advance transferred LKR {{ formatLkrForDisplay(sale.transferredAdvanceMinor) }} of LKR {{ formatLkrForDisplay(sale.advanceMinor) }} required.</p>
            <p v-if="sale.status === 'draft'">Down payment transferred LKR {{ formatLkrForDisplay(sale.transferredDownPaymentMinor) }} of LKR {{ formatLkrForDisplay(sale.downPaymentMinor) }} agreed.</p>
            <UButton v-if="sale.canTransferImportPayments && !transferOpen" class="mt-3" variant="outline" :disabled="draftFormOpen || saving || reloadRequired || priceRevisionOpen || revisionEvidenceOpen || !!revisionDecision" @click="transferOpen = true">
              Select verified payments
            </UButton>
          </UCard>
          <ImportPaymentTransferForm
            v-if="transferOpen"
            :sale-id="sale.id"
            :version="sale.version"
            :remaining-advance-minor="Math.max(0, sale.advanceMinor - sale.transferredAdvanceMinor)"
            :remaining-down-payment-minor="Math.max(0, sale.downPaymentMinor - sale.transferredDownPaymentMinor)"
            @close="transferOpen = false"
            @reload="reloadSale"
            @transferred="importPaymentsTransferred"
          />
          <UCard v-if="sale.status === 'draft'">
            <template #header><h2 class="font-semibold">Confirmation checklist</h2></template>
            <ul class="divide-y divide-default">
              <li v-for="check in sale.confirmationChecks" :key="check.label" class="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{{ check.label }}</span>
                <UBadge :color="check.met ? 'success' : 'warning'" variant="subtle">{{ check.met ? 'Met' : 'Pending' }}</UBadge>
              </li>
            </ul>
            <template #footer>
              <div v-if="reloadRequired && !draftFormOpen" class="space-y-2">
                <p role="alert" class="text-error">{{ actionError }}</p>
                <UButton variant="outline" @click="reloadSale">Reload sale</UButton>
              </div>
              <UButton v-else :disabled="!canConfirm || draftFormOpen || saving" :loading="saving && !draftFormOpen" @click="confirmDraft">
                Confirm sale
              </UButton>
            </template>
          </UCard>
        </div>
        <div class="record-side">
          <SaleRepresentativeAssignment
            v-if="sale.status === 'confirmed'" :sale-id="sale.id"
            :current-representative-id="sale.representativeId" :has-commission-policy="sale.hasCommissionPolicy" @updated="refresh" />
          <SaleCommissionSummary
            v-if="sale.representativeId && (sale.status === 'confirmed' || sale.status === 'completed')"
            :key="sale.representativeId" :sale-id="sale.id" />
          <SaleHandoverPreparation v-if="sale.status === 'confirmed' || sale.status === 'completed'" :key="sale.id" :sale-id="sale.id" />
          <UCard v-if="approvalRows.length">
            <template #header><h2 class="font-semibold">CEO approvals</h2></template>
            <ul class="divide-y divide-default">
              <li v-for="{ kind, result } in approvalRows" :key="kind" class="flex flex-wrap items-start justify-between gap-3 py-3">
                <div>
                  <p class="font-medium">{{ approvalLabels[kind] }}</p>
                  <p class="text-sm">{{ result ? result.decision === 'approve' ? 'Approved' : 'Rejected' : 'Pending' }}</p>
                  <p v-if="result" class="whitespace-pre-wrap break-words text-sm">{{ result.reason }}</p>
                </div>
                <UButton v-if="sale.canReviewDraft && !result" variant="outline" :disabled="draftFormOpen || saving || reloadRequired" @click="openApproval(kind)">
                  Review {{ approvalLabels[kind].toLowerCase() }}
                </UButton>
              </li>
            </ul>
          </UCard>
          <UCard v-if="approval">
            <template #header><h2 class="font-semibold">Review {{ approvalLabels[approval.kind].toLowerCase() }}</h2></template>
            <form class="space-y-4" @submit.prevent="recordApproval">
              <fieldset class="space-y-4" :disabled="saving || reloadRequired">
                <UFormField label="Decision" required>
                  <USelect v-model="approval.decision" :items="decisionOptions" placeholder="Select a decision" />
                </UFormField>
                <UFormField label="Reason" required>
                  <UTextarea v-model="approval.reason" class="w-full" :maxlength="500" required />
                </UFormField>
              </fieldset>
              <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
              <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadSale">Reload sale</UButton>
              <UButton v-else type="submit" :loading="saving" :disabled="saving">Record decision</UButton>
            </form>
            <template #footer>
              <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && closeApproval()">Close form</UButton>
            </template>
          </UCard>
          <div v-if="(sale.status === 'draft' && !sale.hasImportPaymentTransfers && !draftFormOpen) || (sale.canAuthorizeCancellation && !cancelling && !priceRevisionOpen && !revisionEvidenceOpen && !revisionDecision && !transferOpen)" class="vehicle-record-actions">
            <button v-if="sale.status === 'draft' && !sale.hasImportPaymentTransfers && !draftFormOpen" type="button" class="inventory-danger" :disabled="saving || reloadRequired" @click="cancelling = true">
              Cancel draft
            </button>
            <button v-if="sale.canAuthorizeCancellation && !cancelling && !priceRevisionOpen && !revisionEvidenceOpen && !revisionDecision && !transferOpen" type="button" class="inventory-danger" :disabled="saving || reloadRequired" @click="cancelling = true">
              Authorize cancellation
            </button>
          </div>
          <UCard v-if="cancelling">
            <template #header><h2 class="font-semibold">{{ sale.status === 'confirmed' ? 'Authorize sale cancellation' : 'Cancel draft' }}</h2></template>
            <form class="space-y-4" @submit.prevent="submitCancellation">
              <p v-if="sale.status === 'confirmed'">The vehicle stays allocated until the financial settlement is resolved.</p>
              <UFormField label="Reason" required>
                <UTextarea v-model="reason" class="w-full" :maxlength="500" :disabled="saving || reloadRequired" required />
              </UFormField>
              <p v-if="actionError" role="alert" class="text-error">{{ actionError }}</p>
              <UButton v-if="reloadRequired" type="button" variant="outline" @click="reloadSale">Reload sale</UButton>
              <UButton v-else type="submit" color="error" :loading="saving" :disabled="saving">Confirm cancellation</UButton>
            </form>
            <template #footer>
              <UButton type="button" variant="ghost" :disabled="saving" @click="canLeave() && closeCancellation()">Close form</UButton>
            </template>
          </UCard>
        </div>
      </div>
    </template>
  </main>
</template>
