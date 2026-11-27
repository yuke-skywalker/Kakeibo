// Suggests a merchant pattern for the Reconcile page by stripping the
// generic ANZ transaction-type tokens and the masked card number from
// a composite description.

const SKIP_PREFIXES = [
  'EFT-POS', 'EFTPOS', 'EFT POS',
  'VISA', 'MASTERCARD', 'CREDIT CARD', 'VISA PURCHASE',
  'DIRECT DEBIT', 'DIRECT CREDIT', 'DD', 'DC',
  'AUTOMATIC PAYMENT', 'AP', 'STANDING ORDER',
  'TRANSFER', 'PAYMENT',
  'CASH WITHDRAWAL', 'ATM', 'WITHDRAWAL',
  'FEE', 'INTEREST',
  'DEBIT', 'CREDIT',
]

export function suggestPattern(description: string | null): string {
  if (!description) return '(no merchant)'
  const parts = description.split(' | ').map(p => p.trim()).filter(Boolean)
  const merchant = parts.find(p => {
    if (p.includes('****')) return false // masked card numbers
    if (/^[\d\s\-*]+$/.test(p)) return false // mostly digits/dashes
    const up = p.toUpperCase()
    return !SKIP_PREFIXES.some(s => up === s || up.startsWith(s + ' '))
  }) ?? ''
  if (!merchant) return '(no merchant)'
  return merchant.split(/\s+/).slice(0, 3).join(' ')
}
