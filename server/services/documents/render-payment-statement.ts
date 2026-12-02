import { formatLkrMinorUnits } from '../../../shared/money/lkr'
import { businessTimeZone, formatColomboDateInput } from '../../../shared/time/colombo'
import { createDocumentPreview } from './create-document-preview'
import type { PaymentStatement } from '../sales/read-sale-payment-statement'

const stages = { advance: 'Advance', down_payment: 'Down payment', final_balance: 'Final balance' }
const kinds = { payment: 'Verified payment', refund: 'Verified refund', description: 'Description correction', amount: 'Amount correction', reversal: 'Reversal' }
const sources = { customer: 'Customer', finance_company: 'Finance company', both: 'Customer and finance company' }
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: businessTimeZone })

function money(amount: number | bigint) {
  return `${amount < 0 ? '-' : ''}LKR ${formatLkrMinorUnits(amount < 0 ? -amount : amount)}`
}

export async function renderPaymentStatement({ sale, totals, entries }: PaymentStatement, generatedAt = Date.now()) {
  const { write, writeTable, save } = await createDocumentPreview(`Customer Payment Statement | ${sale.reference}`)
  write(`Generated: ${dateTime.format(generatedAt)} (Sri Lanka time)`)
  write(`Status: ${sale.status}`)
  write(`Customer: ${sale.customerName} (${sale.customerReference})`)
  if (sale.vehicleReference) write(`Vehicle: ${sale.vehicleMake} ${sale.vehicleModel} (${sale.vehicleReference})`)
  else if (sale.vehicleRequirements) write(`Vehicle requirements: ${sale.vehicleRequirements}`)
  if (sale.importReference) write(`Linked import: ${sale.importReference}`)
  write(`${sale.estimatedPrice ? 'Estimated selling price' : 'Approved price'}: ${money(sale.sellingPriceMinor)}`)
  if (sale.downPaymentTiming) write(`Down payment timing: ${sale.downPaymentTiming}`)
  write(`Planned final settlement: ${sources[sale.settlementSource]}`)

  const targets = [
    ...(sale.advanceMinor > 0 ? [{ label: stages.advance, required: sale.advanceMinor, verified: totals.advanceMinor }] : []),
    { label: stages.down_payment, required: sale.downPaymentMinor, verified: totals.downPaymentMinor },
    { label: stages.final_balance, required: sale.sellingPriceMinor - sale.advanceMinor - sale.downPaymentMinor, verified: totals.finalBalanceMinor },
  ]
  for (const { label, required, verified } of targets) {
    const gap = required - verified
    const remaining = sale.status === 'Cancelled' ? '' : ` | ${gap < 0 ? 'excess' : 'remaining'} ${money(Math.abs(gap))}`
    write(`${label}: target ${money(required)} | net verified ${money(verified)}${remaining}`)
  }
  write(`Gross verified payments: ${money(BigInt(totals.grossMinor))}`)
  write(`Verified refunds: ${money(BigInt(totals.refundMinor))}`)
  write(`Net deduction from corrections and reversals: ${money(BigInt(totals.correctionReductionMinor))}`)
  write(`Net verified receipts: ${money(totals.totalMinor)}`)
  const outstanding = sale.sellingPriceMinor - totals.totalMinor
  if (sale.status !== 'Cancelled') write(`${outstanding < 0 ? 'Excess verified funds' : 'Outstanding balance'}: ${money(Math.abs(outstanding))}`)

  write('')
  if (!entries.length) write('No verified payment activity.')
  const rows: [string, string][] = entries.map((entry) => {
    const reference = entry.reference ? `${entry.paymentReference} / ${entry.reference}` : entry.paymentReference
    const payer = entry.payerName ?? (entry.payer === 'customer' ? 'Customer' : 'Finance company')
    const amount = entry.kind === 'description' ? '' : ` | ${money(entry.amountMinor)}`
    const details = [
      `${kinds[entry.kind]} | ${reference} | ${stages[entry.stage]} | ${payer}${amount}`,
      entry.description,
      entry.reason ? `Reason: ${entry.reason}` : null,
    ].filter(Boolean).join(' | ')
    return [formatColomboDateInput(entry.occurredAt), details]
  })
  if (rows.length) writeTable(['Date', 'Verified payment activity'], rows)
  return save()
}
