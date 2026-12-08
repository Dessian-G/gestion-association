import { describe, expect, it } from 'vitest'
import { buildPhone, displayPhone, splitPhone } from './countries'
import { buildWhatsAppLink, normalizePhone } from './whatsapp'
import { currencyLabel, formatDate, formatMoney } from './format'

const nbsp = (s: string) => s.replace(/[  ]/g, ' ')

describe('numéros de téléphone', () => {
  it("Côte d'Ivoire garde le 0, la France le retire", () => {
    expect(buildPhone('225', '07 07 12 34 56')).toBe('+2250707123456')
    expect(buildPhone('33', '06 12 34 56 78')).toBe('+33612345678')
    expect(buildPhone('39', '06 1234 5678')).toBe('+390612345678')
  })
  it('un numéro déjà international est gardé tel quel', () => {
    expect(buildPhone('225', '+33 6 12 34 56 78')).toBe('+33612345678')
    expect(buildPhone('225', '0033612345678')).toBe('+33612345678')
    expect(buildPhone('225', '')).toBe('')
  })
  it('découpe et affiche', () => {
    expect(splitPhone('+2250707123456', '225')).toEqual({ code: '225', local: '0707123456' })
    expect(splitPhone('0707123456', '225')).toEqual({ code: '225', local: '0707123456' })
    expect(displayPhone('+2250707123456', '225')).toBe('+225 07 07 12 34 56')
    expect(displayPhone('+33612345678', '225')).toBe('+33 6 12 34 56 78')
    expect(displayPhone('+15145551234', '225')).toBe('+1 514 555 1234')
  })
  it('WhatsApp : indicatif par défaut et lien encodé', () => {
    expect(normalizePhone('07 07 12 34 56', '225')).toBe('2250707123456')
    expect(normalizePhone('+33 6 12 34 56 78', '225')).toBe('33612345678')
    expect(buildWhatsAppLink('+2250707123456', 'Salut à toi', '225')).toBe(
      'https://wa.me/2250707123456?text=Salut%20%C3%A0%20toi',
    )
  })
})

describe('format', () => {
  it('franc CFA sans décimales', () => {
    expect(currencyLabel('XOF')).toBe('CFA')
    expect(nbsp(formatMoney(25000, 'XOF'))).toBe('25 000 CFA')
    expect(nbsp(formatMoney(2499.6, 'XOF'))).toBe('2 500 CFA')
  })
  it('date lisible en français', () => {
    expect(formatDate('2026-12-08')).toBe('8 décembre 2026')
    expect(formatDate('')).toBe('')
  })
})
