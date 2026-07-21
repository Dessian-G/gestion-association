import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useBrand } from '../../contexts/BrandContext'
import { useAuth } from '../../contexts/AuthContext'

const navItems = [
  { to: '/', label: 'Tableau de bord', end: true },
  { to: '/membres', label: 'Membres' },
  { to: '/cotisations', label: 'Cotisations' },
  { to: '/evenements', label: 'Événements' },
  { to: '/annonces', label: 'Annonces' },
  { to: '/galerie', label: 'Galerie' },
  { to: '/whatsapp', label: 'WhatsApp' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const brand = useBrand()
  const { profile, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/connexion')
  }

  return (
    <div className="min-h-screen bg-gray-50 md:flex">
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-gray-200 md:bg-white">
        <div className="flex items-center gap-2 px-4 py-5">
          <div
            className="h-8 w-8 rounded-lg"
            style={{ backgroundColor: brand.colors.primary }}
            aria-hidden
          />
          <span className="font-semibold text-gray-900">{brand.associationName}</span>
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          {profile?.role === 'superadmin' && (
            <NavLink
              to="/parametres"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-primary/10 text-primary' : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              Paramètres
            </NavLink>
          )}
        </nav>
        <div className="border-t border-gray-200 p-4">
          <p className="text-sm font-medium text-gray-900">{profile?.nom}</p>
          <p className="text-xs text-gray-500">{profile?.role}</p>
          <button
            onClick={handleLogout}
            className="mt-2 text-sm text-red-600 hover:underline"
          >
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:hidden">
          <span className="font-semibold text-gray-900">{brand.associationName}</span>
          <button onClick={handleLogout} className="text-sm text-red-600">
            Déconnexion
          </button>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-gray-200 bg-white px-2 py-2 md:hidden">
          {navItems.concat(profile?.role === 'superadmin' ? [{ to: '/parametres', label: 'Paramètres' }] : []).map(
            (item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : undefined}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${
                    isActive ? 'bg-primary/10 text-primary' : 'text-gray-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ),
          )}
        </nav>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}
