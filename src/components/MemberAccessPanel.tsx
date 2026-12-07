import { useState, type FormEvent } from 'react'
import { useBrand } from '../contexts/BrandContext'
import { useOnline } from '../hooks/useOnline'
import { generateTempPassword, issuePhoneAccess } from '../lib/accounts'
import { displayPhone } from '../lib/countries'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { buildWhatsAppLink } from '../lib/whatsapp'
import type { Member, UserDoc } from '../types'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import { Input, Label } from './ui/Input'

interface Props {
  member: Member
  /** Accès actuel du membre (absent = premier accès). */
  access?: UserDoc & { id: string }
  onClose: () => void
}

// Ouvre l'accès d'un membre, ou lui délivre un nouveau mot de passe, puis aide à lui
// transmettre ses identifiants par WhatsApp.
export function MemberAccessPanel({ member, access, onClose }: Props) {
  const brand = useBrand()
  const online = useOnline()
  const shortName = brand.associationName.split(/[:—–-]/)[0].trim()
  const [password, setPassword] = useState(() => generateTempPassword(shortName))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const phone = member.telephone
  const phoneLabel = displayPhone(phone, brand.defaultCountryCode)
  const [isRenewal] = useState(() => !!access)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await issuePhoneAccess(
        phone,
        password,
        { nom: `${member.prenom} ${member.nom}`, role: 'membre', memberId: member.id },
        access ? { uid: access.id } : undefined,
      )
      setDone(true)
    } catch (err) {
      setError(firebaseErrorMessage(err, "Impossible d'ouvrir l'accès."))
    } finally {
      setSaving(false)
    }
  }

  const message =
    `Bonjour ${member.prenom}, voici ton accès à l'espace membres ${shortName} :\n` +
    `${window.location.origin}\n` +
    `Numéro : ${phoneLabel}\n` +
    `Mot de passe : ${password}\n` +
    `Pense à le changer dans « Mon compte » après ta première connexion.`

  return (
    <Card className="border-primary/40">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-sm font-semibold text-gray-900">
          {isRenewal ? 'Nouveau mot de passe pour' : 'Ouvrir un accès pour'} {member.prenom} {member.nom}
        </h2>
        <button className="text-sm text-gray-500 hover:underline" onClick={onClose}>
          Fermer
        </button>
      </div>

      {!phone ? (
        <p className="text-sm text-red-600">
          Ce membre n'a pas de numéro de téléphone : ajoute-le d'abord dans sa fiche.
        </p>
      ) : done ? (
        <div className="space-y-3 text-sm">
          <p className="text-green-700">
            {isRenewal ? 'Nouveau mot de passe enregistré ✓ L’ancien ne marche plus.' : 'Accès ouvert ✓'}
          </p>
          <div className="rounded-lg bg-gray-50 p-3 font-mono text-gray-800">
            <p>Numéro : {phoneLabel}</p>
            <p>Mot de passe : {password}</p>
          </div>
          <p className="text-gray-500">
            Transmets-lui ces identifiants (ils ne seront plus affichés après fermeture).
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={buildWhatsAppLink(phone, message, brand.defaultCountryCode)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Envoyer par WhatsApp
            </a>
            <Button variant="ghost" onClick={onClose}>
              Terminé
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label>Identifiant (numéro WhatsApp)</Label>
            <p className="py-2 text-sm font-medium text-gray-900">{phoneLabel}</p>
          </div>
          <div>
            <Label htmlFor="acc-pass">{isRenewal ? 'Nouveau mot de passe' : 'Mot de passe temporaire'}</Label>
            <Input
              id="acc-pass"
              required
              minLength={6}
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {isRenewal && (
            <p className="text-xs text-gray-500 sm:col-span-2">
              L'ancien mot de passe cessera de fonctionner. Le membre garde le même numéro de connexion.
            </p>
          )}
          {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving || !online}>
              {saving ? 'Enregistrement…' : isRenewal ? 'Valider le nouveau mot de passe' : "Ouvrir l'accès"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
