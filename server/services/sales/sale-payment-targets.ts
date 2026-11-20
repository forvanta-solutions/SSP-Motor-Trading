interface SalePaymentPlan {
  sellingPriceMinor: number
  advanceMinor: number
  downPaymentMinor: number
}

export function salePaymentTargets(plan: SalePaymentPlan, transferredAdvanceMinor: number) {
  return {
    advance: {
      targetMinor: plan.advanceMinor,
      transferredMinor: transferredAdvanceMinor,
    },
    downPayment: {
      targetMinor: plan.downPaymentMinor,
    },
    finalBalance: {
      targetMinor: plan.sellingPriceMinor - plan.advanceMinor - plan.downPaymentMinor,
    },
  }
}
