import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import type { Role } from '../../types'
import { AppShell } from './AppShell'

export function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { profile, loading, allowed } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Chargement…
      </div>
    )
  }

  if (!allowed || !profile) {
    return <Navigate to="/connexion" replace />
  }

  if (roles && !roles.includes(profile.role)) {
    return <Navigate to="/" replace />
  }

  return <AppShell>{children}</AppShell>
}
