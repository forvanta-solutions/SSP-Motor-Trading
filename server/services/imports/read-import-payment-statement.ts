import type { drizzle } from 'drizzle-orm/d1'
import { paymentStatementEntriesSql } from '../documents/payment-statement-entries-sql'
import type { PaymentStatement, PaymentStatementContext, PaymentStatementEntry } from '../sales/read-sale-payment-statement'

type Database = ReturnType<typeof drizzle>
type ImportStatement = PaymentStatementContext & { linkedSaleId: string | null }

export async function readImportPaymentStatement(db: Database, importId: string): Promise<({ linkedSaleId: string } | { statement: PaymentStatement }) | null> {
  const binding = db.$client
  const [summary, history]: [{ results: ImportStatement[] }, { results: PaymentStatementEntry[] }] = await binding.batch([
    binding.prepare(`
      SELECT vehicle_imports.reference, NULL AS importReference, customers.name AS customerName, customers.reference AS customerReference,
        vehicles.reference AS vehicleReference, vehicles.make AS vehicleMake, vehicles.model AS vehicleModel,
        vehicle_imports.vehicle_requirements AS vehicleRequirements, terms.down_payment_timing AS downPaymentTiming,
        COALESCE(final_price.amount_minor, terms.selling_price_minor) AS sellingPriceMinor,
        final_price.id IS NULL AND terms.price_basis = 'estimated' AS estimatedPrice,
        terms.advance_minor AS advanceMinor, terms.down_payment_minor AS downPaymentMinor, terms.final_settlement_source AS settlementSource,
        CASE WHEN vehicle_imports.cancelled_at IS NOT NULL THEN 'Cancelled'
          WHEN vehicle_imports.status = 'purchased' THEN 'Purchased' ELSE 'Confirmed' END AS status,
        (SELECT sale.id FROM sales AS sale JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
          WHERE sale.import_id = vehicle_imports.id AND sale.status = 'draft') AS linkedSaleId
      FROM vehicle_imports JOIN customer_import_terms AS terms ON terms.import_id = vehicle_imports.id
      JOIN customers ON customers.id = terms.customer_id
      LEFT JOIN vehicles ON vehicles.id = vehicle_imports.vehicle_id
      LEFT JOIN customer_import_final_prices AS final_price ON final_price.import_id = vehicle_imports.id
      WHERE vehicle_imports.id = ? AND vehicle_imports.type = 'customer_specific' AND vehicle_imports.status IN ('confirmed', 'purchased')
    `).bind(importId),
    binding.prepare(`
      WITH originals AS (
        SELECT NULL AS sale_payment_id, id AS import_payment_id, stage, amount_minor, status
        FROM import_payments WHERE import_id = ? AND status = 'verified'
      ), ${paymentStatementEntriesSql}
    `).bind(importId),
  ])
  const [row] = summary.results
  if (!row) return null
  const { linkedSaleId, ...sale } = row
  if (linkedSaleId) return { linkedSaleId }

  const entries = history.results
  const stages = { advance: BigInt(0), down_payment: BigInt(0), final_balance: BigInt(0) }
  let gross = BigInt(0)
  let refunds = BigInt(0)
  let corrections = BigInt(0)
  for (const entry of entries) {
    const amount = BigInt(entry.amountMinor)
    stages[entry.stage] += amount
    if (entry.kind === 'payment') gross += amount
    else if (entry.kind === 'refund') refunds -= amount
    else corrections -= amount
  }
  return { statement: { sale, entries, totals: {
    advanceMinor: Number(stages.advance), downPaymentMinor: Number(stages.down_payment), finalBalanceMinor: Number(stages.final_balance),
    totalMinor: Number(gross - refunds - corrections), grossMinor: String(gross), refundMinor: String(refunds), correctionReductionMinor: String(corrections),
  } } }
}
