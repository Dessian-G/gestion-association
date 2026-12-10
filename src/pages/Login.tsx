import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
import { Card } from '../components/ui/Card'
import { BrandMark } from '../components/layout/BrandMark'
import { Copyright } from '../components/layout/Copyright'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { isPhoneLoginEmail, resolvePhoneLogin } from '../lib/accounts'
import { buildPhone, displayPhone } from '../lib/countries'

export function Login() {
  const { user, loading, allowed, login, logout } = useAuth()
  const brand = useBrand()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && allowed) {
    return <Navigate to="/" replace />
  }

  // Connecté côté Firebase mais sans accès (pas de fiche users/, compte désactivé ou remplacé) :
  // on l'explique au lieu de boucler entre la connexion et l'accueil.
  const deniedAccount = !loading && user && !allowed
  const isEmail = identifier.includes('@')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      let email = identifier.trim()
      if (!isEmail) {
        const phone = buildPhone(brand.defaultCountryCode, identifier)
        const resolved = phone ? await resolvePhoneLogin(phone) : null
        if (!resolved) {
          setError(
            `Aucun accès pour le numéro ${displayPhone(phone, brand.defaultCountryCode) || identifier}. ` +
              "Demande au bureau de t'ouvrir un accès.",
          )
          return
        }
        email = resolved
      }
      await login(email, password)
    } catch (err) {
      setError(firebaseErrorMessage(err, 'Identifiant ou mot de passe incorrect.'))
    } finally {
      setSubmitting(false)
    }
  }

  const deniedLabel = user?.email && !isPhoneLoginEmail(user.email) ? user.email : 'connecté'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-4">
      <Card className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandMark size={112} />
          <h1 className="mt-3 text-lg font-semibold text-gray-900">{brand.associationName}</h1>
          <p className="text-sm text-gray-500">Espace membres</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="identifier">Numéro de téléphone ou email</Label>
            <Input
              id="identifier"
              type="text"
              inputMode={isEmail ? 'email' : 'tel'}
              autoComplete="username"
              autoCapitalize="none"
              placeholder="07 07 12 34 56"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
            {!isEmail && (
              <p className="mt-1 text-xs text-gray-500">
                Hors Côte d'Ivoire : commence par + et l'indicatif (ex. +33 6 12 34 56 78).
              </p>
            )}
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
              Le compte {deniedLabel} n'a plus accès à l'application (accès désactivé ou remplacé par un
              nouveau mot de passe). Contacte le bureau de l'association.{' '}
              <button type="button" className="underline" onClick={() => logout()}>
                Changer de compte
              </button>
            </p>
          )}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Connexion…' : 'Se connecter'}
          </Button>
          <p className="text-center text-xs text-gray-500">
            Mot de passe oublié ? Demande au bureau de t'en donner un nouveau.
          </p>
        </form>
      </Card>
      <Copyright />
    </div>
  )
}
