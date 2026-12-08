// Calculs « purs » sur les cotisations : aucun accès Firestore ici, tout est testable.
import type { CaisseStats, Cotisation, CotisationStatut, CotisationType, Member } from '../types'

export const typeLabels: Record<CotisationType, string> = {
  mensuelle: 'Mensuelle',
  annuelle: 'Annuelle',
  evenement: 'Événementielle',
}

export const statutLabels: Record<CotisationStatut, string> = {
  paye: 'Payé',
  partiel: 'Partiel',
  impaye: 'Impayé',
}

/**
 * Montant réellement encaissé selon le statut : 0 si impayé, le montant dû (ou la saisie)
 * si payé, la saisie plafonnée au montant dû si partiel.
 */
export function computeMontantPaye(statut: CotisationStatut, montant: number, montantPayeSaisi?: number): number {
  const du = montant || 0
  if (statut === 'impaye') return 0
  if (statut === 'paye') return montantPayeSaisi ? montantPayeSaisi : du
  return Math.min(montantPayeSaisi || 0, du)
}

/** Ce qu'il reste à payer sur une cotisation (0 si payée). */
export function resteDu(c: Pick<Cotisation, 'statut' | 'montant' | 'montantPaye'>): number {
  if (c.statut === 'paye') return 0
  return Math.max((c.montant || 0) - (c.montantPaye || 0), 0)
}

/** Reste à payer cumulé par membre, toutes périodes confondues. */
export function resteDuParMembre(cotisations: Cotisation[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const c of cotisations) {
    const r = resteDu(c)
    if (r > 0) map.set(c.memberId, (map.get(c.memberId) ?? 0) + r)
  }
  return map
}

export interface PointFiltre {
  periode?: string
  type?: '' | CotisationType
}

export function filtrerCotisations(cotisations: Cotisation[], { periode, type }: PointFiltre): Cotisation[] {
  return cotisations
    .filter((c) => (!periode || c.periode === periode) && (!type || c.type === type))
    .sort((a, b) => (b.datePaiement ?? '').localeCompare(a.datePaiement ?? ''))
}

export interface PointCotisations {
  totalEncaisse: number
  totalDu: number
  membresActifs: Member[]
  membresAJour: Member[]
  membresEnRetard: Member[]
  tauxRecouvrement: number
}

/** Point de la période : encaissé, dû, membres actifs à jour / en retard, taux. */
export function pointCotisations(filtered: Cotisation[], members: Member[]): PointCotisations {
  const totalEncaisse = filtered.reduce((sum, c) => sum + (c.montantPaye || 0), 0)
  const totalDu = filtered.reduce((sum, c) => sum + (c.montant || 0), 0)
  const membresActifs = members.filter((m) => m.statut === 'actif')
  const aJourIds = new Set(filtered.filter((c) => c.statut === 'paye').map((c) => c.memberId))
  const membresAJour = membresActifs.filter((m) => aJourIds.has(m.id))
  const membresEnRetard = membresActifs.filter((m) => !aJourIds.has(m.id))
  const tauxRecouvrement = membresActifs.length ? Math.round((membresAJour.length / membresActifs.length) * 100) : 0
  return { totalEncaisse, totalDu, membresActifs, membresAJour, membresEnRetard, tauxRecouvrement }
}

/**
 * Appel de cotisations : membres actifs qui n'ont encore AUCUNE cotisation de ce type pour
 * cette période (payée ou non). Relancer l'appel ne crée donc jamais de doublon.
 */
export function membresSansCotisation(
  members: Member[],
  cotisations: Cotisation[],
  type: CotisationType,
  periode: string,
): Member[] {
  const p = periode.trim()
  const deja = new Set(cotisations.filter((c) => c.type === type && c.periode === p).map((c) => c.memberId))
  return members
    .filter((m) => m.statut === 'actif' && !deja.has(m.id))
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`))
}

/** Total de la caisse publié pour les membres (sans détail par membre). */
export function computeCaisseStats(cotisations: Cotisation[], devise: string): Omit<CaisseStats, 'majLe'> {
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

/** Remplace {prenom}, {nom} et {reste} dans un message WhatsApp. */
export function personaliserMessage(message: string, m: Pick<Member, 'prenom' | 'nom'>, reste: string): string {
  return message.replaceAll('{prenom}', m.prenom).replaceAll('{nom}', m.nom).replaceAll('{reste}', reste)
}

export function toCsv(rows: Array<Record<string, string | number>>): string {
  if (rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const lines = [headers.join(',')]
  for (const row of rows) {
    lines.push(headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
  }
  return lines.join('\n')
}
