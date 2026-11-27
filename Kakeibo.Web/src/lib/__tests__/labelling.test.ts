import { describe, expect, it } from 'vitest'
import { normaliseTruncated, pickLabel, type LabelExpense } from '../labelling'

function expense(partial: Partial<LabelExpense>): LabelExpense {
  return {
    transactionType: null,
    details: null,
    particulars: null,
    code: null,
    reference: null,
    description: null,
    ...partial,
  }
}

describe('normaliseTruncated', () => {
  it('expands exactly-12-char known chains', () => {
    expect(normaliseTruncated('Woolworths N')).toBe('Woolworths')
    expect(normaliseTruncated('The Warehous')).toBe('The Warehouse')
    expect(normaliseTruncated('State Insura')).toBe('State Insurance')
    expect(normaliseTruncated('Chemist Ware')).toBe('Chemist Warehouse')
  })

  it('leaves non-12-char values alone', () => {
    expect(normaliseTruncated('Woolworths')).toBe('Woolworths')
    expect(normaliseTruncated('Woolworths New Zealand')).toBe('Woolworths New Zealand')
  })

  it('leaves unknown 12-char values alone', () => {
    expect(normaliseTruncated('Random Merch')).toBe('Random Merch')
  })

  it('handles empty input safely', () => {
    expect(normaliseTruncated('')).toBe('')
  })
})

describe('pickLabel', () => {
  it('Visa Purchase returns Code when Details is a masked card', () => {
    expect(pickLabel(expense({
      transactionType: 'Visa Purchase',
      details: '4835-****-****-4824 Df',
      code: 'State Insura',
    }))).toBe('State Insurance') // and expanded by normaliseTruncated
  })

  it('Visa Purchase falls back to Reference if Code is empty', () => {
    expect(pickLabel(expense({
      transactionType: 'Visa Purchase',
      details: '4835-****-****-4824 Df',
      code: '',
      reference: 'Grabone',
    }))).toBe('Grabone')
  })

  it('Eft-Pos shows the merchant from Details', () => {
    expect(pickLabel(expense({
      transactionType: 'Eft-Pos',
      details: 'Blossom Court',
      code: '4835********',
      reference: '578764',
    }))).toBe('Blossom Court')
  })

  it('Automatic Payment prefers Particulars over Details', () => {
    expect(pickLabel(expense({
      transactionType: 'Automatic Payment',
      details: 'Kang Xu',
      particulars: 'Rent',
    }))).toBe('Rent · Kang Xu')
  })

  it('Automatic Payment without Details just shows Particulars', () => {
    expect(pickLabel(expense({
      transactionType: 'Automatic Payment',
      details: '',
      particulars: 'SGINZ Focus',
    }))).toBe('SGINZ Focus')
  })

  it('Direct Debit with digit-only Particulars falls back to Details', () => {
    expect(pickLabel(expense({
      transactionType: 'Direct Debit',
      details: 'Aia New Zealand Ltd',
      particulars: '12345',
    }))).toBe('Aia New Zealand Ltd')
  })

  it('returns an empty string when nothing is populated', () => {
    expect(pickLabel(expense({ transactionType: 'Payment' }))).toBe('')
  })
})
