// Pure display helpers for transaction rows. Kept outside components
// so they can be unit-tested without rendering React.

export type LabelExpense = {
  transactionType: string | null
  details: string | null
  particulars: string | null
  code: string | null
  reference: string | null
  description: string | null
}

// ANZ clips a handful of fields at exactly 12 chars in the xlsx export.
// Expand back to the full name for known chains, only when length === 12.
const TRUNCATION_MAP: Record<string, string> = {
  'Woolworths N': 'Woolworths',
  'Tobys Seafoo': 'Tobys Seafood',
  'The Warehous': 'The Warehouse',
  'Chemist Ware': 'Chemist Warehouse',
  'State Insura': 'State Insurance',
  'Tower Insura': 'Tower Insurance',
  'AMI Insuranc': 'AMI Insurance',
  'Life Pharmac': 'Life Pharmacy',
  'Contact Ener': 'Contact Energy',
  'Electric Kiw': 'Electric Kiwi',
  'Event Cinema': 'Event Cinemas',
  'Harvey Norma': 'Harvey Norman',
  'Interislande': 'Interislander',
  'Air New Zeal': 'Air New Zealand',
  'Noel Leemin': 'Noel Leeming',
}

export function normaliseTruncated(value: string): string {
  if (!value || value.length !== 12) return value
  return TRUNCATION_MAP[value] ?? value
}

const hasLetters = (s: string) => /[a-zA-Z]{2,}/.test(s)

export function pickLabel(e: LabelExpense): string {
  const type = (e.transactionType ?? '').toUpperCase()
  const details = normaliseTruncated(e.details?.trim() ?? '')
  const particulars = normaliseTruncated(e.particulars?.trim() ?? '')
  const code = normaliseTruncated(e.code?.trim() ?? '')
  const reference = normaliseTruncated(e.reference?.trim() ?? '')

  // Visa Purchase / Hold: masked card in Details → merchant is in Code / Reference.
  if (type.includes('VISA')) {
    return code || reference || details || e.description || ''
  }

  // User-managed payments: prefer Particulars (what the user wrote like "Rent")
  // unless it's empty or just numbers/codes.
  const userManaged =
    type.includes('AUTOMATIC') ||
    type.includes('DIRECT') ||
    type === 'PAYMENT' ||
    type === 'TRANSFER'
  if (userManaged && hasLetters(particulars)) {
    if (hasLetters(details) && details.toLowerCase() !== particulars.toLowerCase()) {
      return `${particulars} · ${details}`
    }
    return particulars
  }

  // Default (Eft-Pos / Payment without Particulars / etc.): Details.
  return details || particulars || code || reference || e.description || ''
}
