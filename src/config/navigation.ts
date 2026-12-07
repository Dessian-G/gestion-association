import type { Role } from '../types'

export interface NavItem {
  to: string
  label: string
  roles: Role[]
  end?: boolean
}

const STAFF: Role[] = ['superadmin', 'bureau']
const ALL: Role[] = ['superadmin', 'bureau', 'membre']

// Une seule liste sert au menu ET aux routes : un lien n'apparaît que si la page est permise.
export const navItems: NavItem[] = [
  { to: '/', label: 'Accueil', roles: ALL, end: true },
  { to: '/membres', label: 'Membres', roles: STAFF },
  { to: '/annuaire', label: 'Les membres', roles: ['membre'] },
  { to: '/cotisations', label: 'Cotisations', roles: STAFF },
  { to: '/evenements', label: 'Événements', roles: ALL },
  { to: '/annonces', label: 'Annonces', roles: ALL },
  { to: '/galerie', label: 'Galerie', roles: ALL },
  { to: '/whatsapp', label: 'WhatsApp', roles: STAFF },
  { to: '/parametres', label: 'Paramètres', roles: ['superadmin'] },
  { to: '/compte', label: 'Mon compte', roles: ALL },
]
