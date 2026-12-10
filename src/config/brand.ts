import type { BrandConfig } from '../types/index.ts'

export const brand: BrandConfig = {
  associationName: 'ADEG : Association Des Enfants Guiro',
  logoUrl: '/logo.jpg',
  // Vert et orange du logo ADEG
  colors: { primary: '#175818', secondary: '#F27E0D' },
  currency: 'XOF',
  locale: 'fr',
  paymentMethods: ['Espèces', 'Wave', 'Orange Money'],
  // Indicatif ajouté aux numéros saisis sans "+" ni "00" (1 = USA/Canada, 225 = Côte d'Ivoire…)
  defaultCountryCode: '225',
  contact: { email: '', whatsapp: '' },
}
