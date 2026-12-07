import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { useMember } from '../hooks/useMember'
import { useMyCotisations } from '../hooks/useMyCotisations'
import { useCaisse } from '../hooks/useCaisse'
import { useEvents } from '../hooks/useEvents'
import { useAnnonces } from '../hooks/useAnnonces'
import { displayPhone } from '../lib/countries'
import { currentMonth, currentYear, formatDate, formatMoney, today } from '../lib/format'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { MemberAvatar } from '../components/MemberAvatar'

const statutLabels = { paye: 'Payé', partiel: 'Partiel', impaye: 'Impayé' } as const

// Accueil d'un membre connecté : sa fiche, ses cotisations, la caisse, l'actualité.
export function MemberHome() {
  const brand = useBrand()
  const { profile } = useAuth()
  const memberId = profile?.memberId ?? ''
  const { member, loading: loadingMember } = useMember(memberId)
  const { data: cotisations, loading: loadingCotisations } = useMyCotisations(memberId)
  const caisse = useCaisse()
  const { data: events } = useEvents()
  const { data: annonces } = useAnnonces()

  const mesCotisations = useMemo(
    () => [...cotisations].sort((a, b) => b.periode.localeCompare(a.periode)),
    [cotisations],
  )
  const aJour = cotisations.some(
    (c) => c.statut === 'paye' && (c.periode === currentMonth() || c.periode === currentYear()),
  )
  const totalVerse = cotisations.reduce((s, c) => s + (c.montantPaye || 0), 0)
  const resteDu = cotisations
    .filter((c) => c.statut !== 'paye')
    .reduce((s, c) => s + Math.max((c.montant || 0) - (c.montantPaye || 0), 0), 0)

  const prochains = events
    .filter((e) => e.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
  const dernieresAnnonces = [...annonces]
    .sort((a, b) => (a.epingle !== b.epingle ? (a.epingle ? -1 : 1) : b.date.localeCompare(a.date)))
    .slice(0, 3)

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">
        Bonjour {member?.prenom ?? profile?.nom ?? ''} 👋
      </h1>

      <Card>
        {loadingMember ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : !member ? (
          <p className="text-sm text-gray-500">Ta fiche membre est introuvable. Contacte le bureau.</p>
        ) : (
          <div className="flex items-center gap-4">
            <MemberAvatar member={member} size={64} />
            <div className="min-w-0">
              <p className="font-semibold text-gray-900">
                {member.prenom} {member.nom}
              </p>
              <p className="text-sm text-gray-600">{displayPhone(member.telephone, brand.defaultCountryCode)}</p>
              <p className="text-sm text-gray-500">Membre depuis le {formatDate(member.dateAdhesion)}</p>
            </div>
            <div className="ml-auto">
              <Badge tone={aJour ? 'green' : 'red'}>{aJour ? 'À jour' : 'Pas à jour'}</Badge>
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-gray-500">J'ai versé au total</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">{formatMoney(totalVerse, brand.currency)}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Reste à payer</p>
          <p className={`mt-1 text-2xl font-semibold ${resteDu > 0 ? 'text-red-700' : 'text-gray-900'}`}>
            {formatMoney(resteDu, brand.currency)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Caisse de l'association</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {caisse ? formatMoney(caisse.totalEncaisse, caisse.devise || brand.currency) : '—'}
          </p>
          {caisse?.parAnnee?.[currentYear()] !== undefined && (
            <p className="text-xs text-gray-500">
              dont {formatMoney(caisse.parAnnee[currentYear()], caisse.devise || brand.currency)} en {currentYear()}
            </p>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Mes cotisations</h2>
        {loadingCotisations ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : mesCotisations.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune cotisation enregistrée pour l'instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Période</th>
                  <th className="py-2 pr-4">Montant</th>
                  <th className="py-2 pr-4">Statut</th>
                  <th className="py-2 pr-4">Payé le</th>
                </tr>
              </thead>
              <tbody>
                {mesCotisations.map((c) => (
                  <tr key={c.id} className="border-b border-gray-100">
                    <td className="py-2 pr-4 text-gray-900">{c.periode}</td>
                    <td className="py-2 pr-4 text-gray-600">
                      {c.statut === 'paye'
                        ? formatMoney(c.montantPaye, c.devise)
                        : `${formatMoney(c.montantPaye, c.devise)} / ${formatMoney(c.montant, c.devise)}`}
                    </td>
                    <td className="py-2 pr-4">
                      <Badge tone={c.statut === 'paye' ? 'green' : c.statut === 'partiel' ? 'yellow' : 'red'}>
                        {statutLabels[c.statut] ?? c.statut}
                      </Badge>
                    </td>
                    <td className="py-2 pr-4 text-gray-600">{c.datePaiement ? formatDate(c.datePaiement) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Prochains événements</h2>
            <Link to="/evenements" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {prochains.length === 0 ? (
            <p className="text-sm text-gray-500">Aucun événement à venir.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {prochains.map((e) => (
                <li key={e.id}>
                  <p className="font-medium text-gray-900">{e.titre}</p>
                  <p className="text-gray-500">
                    {formatDate(e.date)} · {e.lieu}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Annonces</h2>
            <Link to="/annonces" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {dernieresAnnonces.length === 0 ? (
            <p className="text-sm text-gray-500">Aucune annonce.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {dernieresAnnonces.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-gray-900">
                    {a.epingle && '📌 '}
                    {a.titre}
                  </p>
                  <p className="line-clamp-2 text-gray-600">{a.contenu}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
