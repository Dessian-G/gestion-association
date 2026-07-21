import { useMemo } from 'react'
import { useMembers } from '../hooks/useMembers'
import { useCotisations } from '../hooks/useCotisations'
import { useEvents } from '../hooks/useEvents'
import { Card } from '../components/ui/Card'
import { useBrand } from '../contexts/BrandContext'

function isPeriodeAJour(periode: string): boolean {
  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  return periode >= currentMonth
}

export function Dashboard() {
  const brand = useBrand()
  const { data: members, loading: loadingMembers } = useMembers()
  const { data: cotisations, loading: loadingCotisations } = useCotisations()
  const { data: events, loading: loadingEvents } = useEvents()

  const membresActifs = members.filter((m) => m.statut === 'actif').length

  const membresAJour = useMemo(() => {
    const memberIdsAJour = new Set(
      cotisations.filter((c) => c.statut === 'paye' && isPeriodeAJour(c.periode)).map((c) => c.memberId),
    )
    return memberIdsAJour.size
  }, [cotisations])

  const prochainsEvenements = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return events
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3)
  }, [events])

  const loading = loadingMembers || loadingCotisations || loadingEvents

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Tableau de bord</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-gray-500">Membres actifs</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {loading ? '—' : membresActifs}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Cotisations à jour ce mois</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {loading ? '—' : membresAJour}
          </p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">Prochains événements</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {loading ? '—' : prochainsEvenements.length}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Prochains événements</h2>
        {prochainsEvenements.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun événement à venir pour {brand.associationName}.</p>
        ) : (
          <ul className="space-y-2">
            {prochainsEvenements.map((e) => (
              <li key={e.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-900">{e.titre}</span>
                <span className="text-gray-500">
                  {e.date} · {e.lieu}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
