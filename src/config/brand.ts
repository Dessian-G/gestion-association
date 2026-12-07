import type { BrandConfig } from '../types/index.ts'

export const brand: BrandConfig = {
  associationName: 'ADEG : Association Des Enfants Guiro',
  logoUrl: '',
  colors: { primary: '#0F766E', secondary: '#F59E0B' },
  currency: 'XOF',
  locale: 'fr',
  paymentMethods: ['Espèces', 'Wave'],
  // Indicatif ajouté aux numéros saisis sans "+" ni "00" (1 = USA/Canada, 225 = Côte d'Ivoire…)
  defaultCountryCode: '225',
  contact: { email: '', whatsapp: '' },
}
