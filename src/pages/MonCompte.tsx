import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { displayPhone } from '../lib/countries'
import { ChangePasswordCard } from '../components/ChangePasswordCard'
import { Card } from '../components/ui/Card'

const roleLabels = { superadmin: 'Président (super-admin)', bureau: 'Bureau', membre: 'Membre' } as const

export function MonCompte() {
  const brand = useBrand()
  const { profile } = useAuth()
  const identifiant = profile?.telephone
    ? displayPhone(profile.telephone, brand.defaultCountryCode)
    : profile?.email

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Mon compte</h1>
      <Card>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-gray-500">Nom</dt>
            <dd className="font-medium text-gray-900">{profile?.nom}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Identifiant de connexion</dt>
            <dd className="font-medium text-gray-900">{identifiant}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Rôle</dt>
            <dd className="font-medium text-gray-900">{profile ? roleLabels[profile.role] : ''}</dd>
          </div>
        </dl>
      </Card>
      <ChangePasswordCard />
    </div>
  )
}
