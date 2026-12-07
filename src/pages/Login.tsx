import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
import { Card } from '../components/ui/Card'
import { BrandMark } from '../components/layout/BrandMark'
import { firebaseErrorMessage } from '../lib/firebaseErrors'

export function Login() {
  const { user, loading, allowed, login, logout } = useAuth()
  const brand = useBrand()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && allowed) {
    return <Navigate to="/" replace />
  }

  // Connecté côté Firebase mais sans accès (pas de fiche users/, compte désactivé, ou rôle
  // « membre » dont le portail arrive en phase 2) : on l'explique au lieu de boucler.
  const deniedAccount = !loading && user && !allowed

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(firebaseErrorMessage(err, 'Email ou mot de passe incorrect.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandMark size={112} />
          <h1 className="mt-3 text-lg font-semibold text-gray-900">{brand.associationName}</h1>
          <p className="text-sm text-gray-500">Connexion bureau</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {deniedAccount && (
            <p className="text-sm text-red-600">
              Le compte {user.email} n'a pas accès à l'application (compte désactivé ou non autorisé).
              Contacte le président de l'association.{' '}
              <button type="button" className="underline" onClick={() => logout()}>
                Changer de compte
              </button>
            </p>
          )}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Connexion…' : 'Se connecter'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
