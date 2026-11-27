import { describe, expect, it } from 'vitest'
import { suggestPattern } from '../suggestPattern'

describe('suggestPattern', () => {
  it('returns "(no merchant)" for empty / null input', () => {
    expect(suggestPattern(null)).toBe('(no merchant)')
    expect(suggestPattern('')).toBe('(no merchant)')
  })

  it('strips Eft-Pos prefix and returns the merchant', () => {
    expect(suggestPattern('Eft-Pos | Blossom Court | 4835******** | 578764'))
      .toBe('Blossom Court')
  })

  it('strips Visa Purchase and the masked card number', () => {
    expect(suggestPattern('Visa Purchase | 4835-****-****-4824 Df | Grabone'))
      .toBe('Grabone')
  })

  it('strips Automatic Payment and returns the Particulars-ish merchant', () => {
    expect(suggestPattern('Automatic Payment | Kang Xu | Rent | 8/11Harrison'))
      .toBe('Kang Xu')
  })

  it('caps the merchant at three words', () => {
    expect(suggestPattern('Eft-Pos | Four Word Merchant Name | 4835')).toBe('Four Word Merchant')
  })

  it('falls back to "(no merchant)" when only generic tokens remain', () => {
    expect(suggestPattern('Eft-Pos | EFTPOS | FEE')).toBe('(no merchant)')
  })
})
