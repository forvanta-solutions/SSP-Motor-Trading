import type { drizzle } from 'drizzle-orm/d1'
import { aggregateCorrectedEarnedCommissions } from '../commissions/list-representative-leaderboard'

type Database = ReturnType<typeof drizzle>
type SummaryRow = {
  assignedSales: number
  completedHandovers: number
  handoversLast30Days: number
  handoversPrevious30Days: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readRepresentativeDashboard(db: Database, representativeId: string, now: number) {
  const currentStart = now - 30 * dayMs
  const previousStart = now - 60 * dayMs
  const row = await db.$client.prepare(`
    SELECT
      (SELECT COUNT(*) FROM sales AS sale
        JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
        WHERE sale.representative_id = ? AND sale.status = 'draft') AS assignedSales,
      (SELECT COUNT(*) FROM sales AS sale
        JOIN sale_handovers AS handover ON handover.sale_id = sale.id
        JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
        WHERE sale.representative_id = ? AND sale.status = 'draft') AS completedHandovers,
      (SELECT COUNT(*) FROM sales AS sale
        JOIN sale_handovers AS handover ON handover.sale_id = sale.id
        JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
        WHERE sale.representative_id = ? AND sale.status = 'draft'
          AND completion.finalized_at >= ? AND completion.finalized_at <= ?) AS handoversLast30Days,
      (SELECT COUNT(*) FROM sales AS sale
        JOIN sale_handovers AS handover ON handover.sale_id = sale.id
        JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
        WHERE sale.representative_id = ? AND sale.status = 'draft'
          AND completion.finalized_at >= ? AND completion.finalized_at < ?) AS handoversPrevious30Days
  `).bind(representativeId, representativeId, representativeId, currentStart, now,
    representativeId, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('Representative dashboard summary unavailable')
  const ranked = await aggregateCorrectedEarnedCommissions(db)
  const own = ranked.find(entry => entry.id === representativeId)
  return {
    assignedSales: row.assignedSales,
    completedHandovers: row.completedHandovers,
    correctedEarnedCommissionMinor: own?.amountMinor.toString() ?? '0',
    leaderboardRank: own ? ranked.indexOf(own) + 1 : null,
    handoverComparison: {
      last30Days: row.handoversLast30Days,
      previous30Days: row.handoversPrevious30Days,
    },
  }
}
