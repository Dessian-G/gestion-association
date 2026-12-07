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
  const { profile, loading, allowed } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Chargement…
      </div>
    )
  }

  // MVP : seuls le super-admin et le bureau ont accès (portail membre = phase 2).
  if (!allowed || !profile) {
    return <Navigate to="/connexion" replace />
  }

  if (requiredRole && profile.role !== requiredRole) {
    return <Navigate to="/" replace />
  }

  return <AppShell>{children}</AppShell>
}
