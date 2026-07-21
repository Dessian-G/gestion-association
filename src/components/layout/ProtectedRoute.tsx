import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import type { Role } from '../../types'
import { AppShell } from './AppShell'

export function ProtectedRoute({
  children,
  requiredRole,
}: {
  children: ReactNode
  requiredRole?: Role
}) {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Chargement…
      </div>
    )
  }

  if (!user || !profile || !profile.actif) {
    return <Navigate to="/connexion" replace />
  }

  if (requiredRole && profile.role !== requiredRole) {
    return <Navigate to="/" replace />
  }

  return <AppShell>{children}</AppShell>
}
