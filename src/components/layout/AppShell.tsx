import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useBrand } from '../../contexts/BrandContext'
import { useAuth } from '../../contexts/AuthContext'
import { useOnline } from '../../hooks/useOnline'
import { BrandMark } from './BrandMark'
import { Copyright } from './Copyright'
import { navItems } from '../../config/navigation'

const roleLabels: Record<string, string> = {
  superadmin: 'Super-admin',
  bureau: 'Bureau',
  membre: 'Membre',
}


export function AppShell({ children }: { children: ReactNode }) {
  const brand = useBrand()
  const { profile, isStaff, logout } = useAuth()
  const navigate = useNavigate()
  const online = useOnline()
  const items = navItems.filter((item) => profile && item.roles.includes(profile.role))

  async function handleLogout() {
    await logout()
    navigate('/connexion')
  }

  return (
    <div className="min-h-screen bg-gray-50 md:flex print:block print:bg-white">
      <aside className="hidden no-print md:flex md:w-64 md:flex-col md:border-r md:border-gray-200 md:bg-white">
        <div className="flex items-center gap-2 px-4 py-5">
          <BrandMark />
          <span className="font-semibold text-gray-900">{brand.associationName}</span>
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {items.map((item) => (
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
        </nav>
        <div className="border-t border-gray-200 p-4">
          <p className="text-sm font-medium text-gray-900">{profile?.nom}</p>
          <p className="text-xs text-gray-500">{profile ? roleLabels[profile.role] : ''}</p>
          <button
            onClick={handleLogout}
            className="mt-2 text-sm text-red-600 hover:underline"
          >
            Déconnexion
          </button>
          <Copyright className="mt-3" />
        </div>
      </aside>

      <div className="flex-1">
        <header className="flex no-print items-center justify-between border-b border-gray-200 bg-white px-4 py-3 md:hidden">
          <span className="flex items-center gap-2 font-semibold text-gray-900">
            <BrandMark size={28} />
            {brand.associationName}
          </span>
          <button onClick={handleLogout} className="text-sm text-red-600">
            Déconnexion
          </button>
        </header>
        <nav className="flex no-print gap-1 overflow-x-auto border-b border-gray-200 bg-white px-2 py-2 md:hidden">
          {items.map(
            (item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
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
        {!online && (
          <div role="status" className="no-print bg-amber-100 px-4 py-2 text-sm text-amber-900">
            Hors ligne : les données affichées sont celles du dernier chargement.
            {isStaff && ' Les ajouts et modifications nécessitent une connexion.'}
          </div>
        )}
        <main className="p-4 md:p-6 print:p-0">{children}</main>
        <Copyright className="no-print pb-6 text-center md:hidden" />
      </div>
    </div>
  )
}
