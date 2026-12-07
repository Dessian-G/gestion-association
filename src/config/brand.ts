import type { BrandConfig } from '../types/index.ts'

export const brand: BrandConfig = {
  associationName: "Nom de l'Association",
  logoUrl: '',
  colors: { primary: '#0F766E', secondary: '#F59E0B' },
  currency: 'USD',
  locale: 'fr',
  paymentMethods: ['Espèces', 'Zelle'],
  // Indicatif ajouté aux numéros saisis sans "+" ni "00" (1 = USA/Canada, 225 = Côte d'Ivoire…)
  defaultCountryCode: '1',
  contact: { email: '', whatsapp: '' },
}
