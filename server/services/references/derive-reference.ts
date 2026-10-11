function deriveReference(parent: string, parentPrefix: 'PAY' | 'SAL', derivedPrefix: 'REC' | 'HND') {
  const match = /^(PAY|SAL)-([1-9]\d{3})-(\d{6})$/.exec(parent)

  if (!match || match[0] !== parent || match[1] !== parentPrefix || match[3] === '000000') {
    throw new RangeError(`Expected a valid ${parentPrefix} reference`)
  }

  return `${derivedPrefix}-${match[2]}-${match[3]}`
}

/** Call when issuing a receipt for a verified payment. */
export function deriveReceiptReference(paymentReference: string) {
  return deriveReference(paymentReference, 'PAY', 'REC')
}

/** Call when completing the handover for a sale. */
export function deriveHandoverReference(saleReference: string) {
  return deriveReference(saleReference, 'SAL', 'HND')
}
