import type { drizzle } from 'drizzle-orm/d1'
import { aggregateCorrectedEarnedCommissions } from '../commissions/list-representative-leaderboard'

type Database = ReturnType<typeof drizzle>
type SummaryRow = {
  assignedSales: number
  completedHandovers: number
  handoversCurrentPeriod: number
  handoversPreviousPeriod: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readRepresentativeDashboard(db: Database, representativeId: string, now: number, periodDays = 30) {
  const currentStart = now - periodDays * dayMs
  const previousStart = now - 2 * periodDays * dayMs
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
          AND completion.finalized_at >= ? AND completion.finalized_at <= ?) AS handoversCurrentPeriod,
      (SELECT COUNT(*) FROM sales AS sale
        JOIN sale_handovers AS handover ON handover.sale_id = sale.id
        JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
        WHERE sale.representative_id = ? AND sale.status = 'draft'
          AND completion.finalized_at >= ? AND completion.finalized_at < ?) AS handoversPreviousPeriod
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
      currentPeriod: row.handoversCurrentPeriod,
      previousPeriod: row.handoversPreviousPeriod,
    },
  }
}
