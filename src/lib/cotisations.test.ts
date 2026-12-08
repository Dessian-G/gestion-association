import { describe, expect, it } from 'vitest'
import {
  computeCaisseStats,
  computeMontantPaye,
  filtrerCotisations,
  membresSansCotisation,
  personaliserMessage,
  pointCotisations,
  resteDu,
  resteDuParMembre,
  toCsv,
} from './cotisations'
import type { Cotisation, Member } from '../types'

const membre = (id: string, statut: Member['statut'] = 'actif', nom = id): Member => ({
  id,
  prenom: 'P' + id,
  nom,
  telephone: '',
  email: '',
  dateAdhesion: '2026-01-01',
  statut,
})

let n = 0
const cot = (c: Partial<Cotisation>): Cotisation => ({
  id: `c${n++}`,
  memberId: 'a',
  type: 'mensuelle',
  periode: '2026-12',
  montant: 5000,
  devise: 'XOF',
  methode: 'Wave',
  statut: 'paye',
  montantPaye: 5000,
  datePaiement: '2026-12-01',
  enregistrePar: 'u1',
  ...c,
})

describe('computeMontantPaye', () => {
  it('impayé = 0', () => expect(computeMontantPaye('impaye', 5000, 3000)).toBe(0))
  it('payé = montant dû si rien saisi', () => expect(computeMontantPaye('paye', 5000)).toBe(5000))
  it('payé = saisie si elle existe', () => expect(computeMontantPaye('paye', 5000, 6000)).toBe(6000))
  it('partiel plafonné au montant dû', () => {
    expect(computeMontantPaye('partiel', 5000, 2000)).toBe(2000)
    expect(computeMontantPaye('partiel', 5000, 9000)).toBe(5000)
    expect(computeMontantPaye('partiel', 5000)).toBe(0)
  })
})

describe('resteDu', () => {
  it('0 si payé, différence sinon, jamais négatif', () => {
    expect(resteDu(cot({}))).toBe(0)
    expect(resteDu(cot({ statut: 'partiel', montantPaye: 2000 }))).toBe(3000)
    expect(resteDu(cot({ statut: 'impaye', montantPaye: 0 }))).toBe(5000)
    expect(resteDu(cot({ statut: 'partiel', montantPaye: 7000 }))).toBe(0)
  })
  it('cumul par membre', () => {
    const map = resteDuParMembre([
      cot({ memberId: 'a', statut: 'impaye', montantPaye: 0 }),
      cot({ memberId: 'a', statut: 'partiel', montantPaye: 1000, periode: '2026-11' }),
      cot({ memberId: 'b' }),
    ])
    expect(map.get('a')).toBe(9000)
    expect(map.has('b')).toBe(false)
  })
})

describe('point des cotisations', () => {
  const members = [membre('a'), membre('b'), membre('c', 'inactif')]
  const all = [
    cot({ memberId: 'a', datePaiement: '2026-12-02' }),
    cot({ memberId: 'b', statut: 'partiel', montantPaye: 2000, datePaiement: '2026-12-05' }),
    cot({ memberId: 'a', periode: '2026-11', datePaiement: '2026-11-03' }),
    cot({ memberId: 'a', type: 'annuelle', periode: '2026', montant: 10000, montantPaye: 10000 }),
  ]

  it('filtre par période et type, du plus récent au plus ancien', () => {
    const f = filtrerCotisations(all, { periode: '2026-12', type: 'mensuelle' })
    expect(f.map((c) => c.memberId)).toEqual(['b', 'a'])
    expect(filtrerCotisations(all, {}).length).toBe(4)
  })

  it('à jour / en retard sur les membres actifs seulement', () => {
    const p = pointCotisations(filtrerCotisations(all, { periode: '2026-12' }), members)
    expect(p.totalEncaisse).toBe(7000)
    expect(p.totalDu).toBe(10000)
    expect(p.membresActifs.map((m) => m.id)).toEqual(['a', 'b'])
    expect(p.membresAJour.map((m) => m.id)).toEqual(['a'])
    expect(p.membresEnRetard.map((m) => m.id)).toEqual(['b'])
    expect(p.tauxRecouvrement).toBe(50)
  })

  it('taux 0 sans membre actif', () => expect(pointCotisations([], []).tauxRecouvrement).toBe(0))
})

describe('appel de cotisations', () => {
  const members = [membre('a', 'actif', 'Zadi'), membre('b', 'actif', 'Bamba'), membre('c', 'inactif'), membre('d')]
  const existing = [
    cot({ memberId: 'a', statut: 'impaye', montantPaye: 0 }),
    cot({ memberId: 'b', periode: '2026-11' }),
    cot({ memberId: 'd', type: 'annuelle', periode: '2026-12' }),
  ]

  it('ignore les inactifs et ceux qui ont déjà la cotisation (même impayée)', () => {
    const r = membresSansCotisation(members, existing, 'mensuelle', '2026-12')
    expect(r.map((m) => m.id)).toEqual(['b', 'd'])
  })

  it('relancer après création ne produit aucun doublon', () => {
    const created = [
      ...existing,
      cot({ memberId: 'b', statut: 'impaye' }),
      cot({ memberId: 'd', statut: 'impaye' }),
    ]
    expect(membresSansCotisation(members, created, 'mensuelle', '2026-12')).toEqual([])
  })

  it('ignore les espaces autour de la période', () => {
    expect(membresSansCotisation(members, existing, 'mensuelle', ' 2026-12 ').map((m) => m.id)).toEqual(['b', 'd'])
  })
})

describe('caisse', () => {
  it('total et répartition par année, sans les impayés', () => {
    const s = computeCaisseStats(
      [
        cot({ montantPaye: 5000, datePaiement: '2025-12-30' }),
        cot({ montantPaye: 3000, datePaiement: '2026-01-02' }),
        cot({ statut: 'impaye', montantPaye: 0, datePaiement: '' }),
        cot({ montantPaye: 1000, datePaiement: '' }),
      ],
      'XOF',
    )
    expect(s).toEqual({ totalEncaisse: 9000, parAnnee: { '2025': 5000, '2026': 3000, inconnue: 1000 }, devise: 'XOF' })
  })
})

describe('messages et export', () => {
  it('personnalise {prenom}, {nom}, {reste} (toutes les occurrences)', () => {
    expect(personaliserMessage('{prenom} {nom} : {reste}. Merci {prenom}', { prenom: 'Awa', nom: 'Guiro' }, '5 000 CFA')).toBe(
      'Awa Guiro : 5 000 CFA. Merci Awa',
    )
  })
  it('CSV échappe les guillemets', () => {
    expect(toCsv([{ a: 'x "y"', b: 2 }])).toBe('a,b\n"x ""y""","2"')
    expect(toCsv([])).toBe('')
  })
})
