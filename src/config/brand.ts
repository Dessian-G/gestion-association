import type { BrandConfig } from '../types'

export const brand: BrandConfig = {
  associationName: "Nom de l'Association",
  logoUrl: '/logo.png',
  colors: { primary: '#0F766E', secondary: '#F59E0B' },
  currency: 'USD',
  locale: 'fr',
  paymentMethods: ['Espèces', 'Zelle'],
  contact: { email: '', whatsapp: '' },
}
