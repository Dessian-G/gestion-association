import { useEffect, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { CaisseStats, Cotisation } from '../types'

const ref = () => doc(db, 'stats', 'caisse')

/** Total de la caisse, lisible par tous les connectés (sans le détail par membre). */
export function useCaisse() {
  return useCaisseState().stats
}

function useCaisseState() {
  const [state, setState] = useState<{ stats: CaisseStats | null; loaded: boolean }>({
    stats: null,
    loaded: false,
  })
  useEffect(
    () =>
      onSnapshot(
        ref(),
        (snap) => setState({ stats: snap.exists() ? (snap.data() as CaisseStats) : null, loaded: true }),
        () => setState({ stats: null, loaded: false }),
      ),
    [],
  )
  return state
}

// Comparaison indépendante de l'ordre des clés (Firestore ne garantit pas l'ordre des maps).
function canonical(parAnnee: Record<string, number>) {
  return Object.keys(parAnnee)
    .sort()
    .map((k) => `${k}:${parAnnee[k]}`)
    .join('|')
}

function computeStats(cotisations: Cotisation[], devise: string): Omit<CaisseStats, 'majLe'> {
  const parAnnee: Record<string, number> = {}
  let totalEncaisse = 0
  for (const c of cotisations) {
    const montant = c.montantPaye || 0
    if (!montant) continue
    totalEncaisse += montant
    const annee = (c.datePaiement || '').slice(0, 4) || 'inconnue'
    parAnnee[annee] = (parAnnee[annee] ?? 0) + montant
  }
  return { totalEncaisse, parAnnee, devise }
}

/**
 * Côté bureau : recalcule le total à partir de toutes les cotisations et met à jour
 * stats/caisse s'il a changé. Les membres ne pouvant pas lire les cotisations des autres,
 * c'est ce document qui leur donne le total.
 */
export function useCaisseSync(cotisations: Cotisation[], loading: boolean, devise: string, enabled: boolean) {
  const { stats: current, loaded } = useCaisseState()
  useEffect(() => {
    if (!enabled || loading || !loaded) return
    const next = computeStats(cotisations, devise)
    const same =
      current &&
      current.totalEncaisse === next.totalEncaisse &&
      current.devise === next.devise &&
      canonical(current.parAnnee ?? {}) === canonical(next.parAnnee)
    if (same) return
    setDoc(ref(), { ...next, majLe: new Date().toISOString() }).catch(() => {})
  }, [cotisations, loading, devise, enabled, current, loaded])
}
