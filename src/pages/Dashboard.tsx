import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useMembers } from '../hooks/useMembers'
import { useCotisations } from '../hooks/useCotisations'
import { useEvents } from '../hooks/useEvents'
import { useAnnonces } from '../hooks/useAnnonces'
import { Card } from '../components/ui/Card'
import { useCaisseSync } from '../hooks/useCaisse'
import { useBrand } from '../contexts/BrandContext'
import { currentMonth, currentYear, formatDate, formatMoney, today } from '../lib/format'

export function Dashboard() {
  const brand = useBrand()
  const { data: members, loading: loadingMembers } = useMembers()
  const { data: cotisations, loading: loadingCotisations } = useCotisations()
  const { data: events, loading: loadingEvents } = useEvents()
  const { data: annonces } = useAnnonces()
  useCaisseSync(cotisations, loadingCotisations, brand.currency, true)

  const membresActifs = members.filter((m) => m.statut === 'actif')

  // « À jour » = cotisation payée pour le mois en cours OU pour l'année en cours (annuelle).
  const { membresAJour, encaisseCeMois } = useMemo(() => {
    const month = currentMonth()
    const year = currentYear()
    const actifIds = new Set(members.filter((m) => m.statut === 'actif').map((m) => m.id))
    const aJour = new Set(
      cotisations
        .filter((c) => c.statut === 'paye' && (c.periode === month || c.periode === year))
        .map((c) => c.memberId)
        .filter((id) => actifIds.has(id)),
    )
    const encaisse = cotisations
      .filter((c) => (c.datePaiement ?? '').startsWith(month))
      .reduce((sum, c) => sum + (c.montantPaye || 0), 0)
    return { membresAJour: aJour.size, encaisseCeMois: encaisse }
  }, [cotisations, members])

  const prochainsEvenements = useMemo(() => {
    const t = today()
    return events
      .filter((e) => e.date >= t)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3)
  }, [events])

  const annoncesEpinglees = annonces.filter((a) => a.epingle).slice(0, 3)

  const loading = loadingMembers || loadingCotisations || loadingEvents

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Tableau de bord</h1>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-gray-500">Membres actifs</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">{loading ? '—' : membresActifs.length}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">À jour ce mois</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {loading ? '—' : `${membresAJour} / ${membresActifs.length}`}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Encaissé ce mois</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {loading ? '—' : formatMoney(encaisseCeMois, brand.currency)}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Événements à venir</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {loading ? '—' : prochainsEvenements.length}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Prochains événements</h2>
            <Link to="/evenements" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {prochainsEvenements.length === 0 ? (
            <p className="text-sm text-gray-500">Aucun événement à venir pour {brand.associationName}.</p>
          ) : (
            <ul className="space-y-2">
              {prochainsEvenements.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
                  <span className="text-gray-900">{e.titre}</span>
                  <span className="text-gray-500">
                    {formatDate(e.date)} · {e.lieu}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Annonces épinglées</h2>
            <Link to="/annonces" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {annoncesEpinglees.length === 0 ? (
            <p className="text-sm text-gray-500">Aucune annonce épinglée.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {annoncesEpinglees.map((a) => (
                <li key={a.id}>
                  <p className="font-medium text-gray-900">{a.titre}</p>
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
