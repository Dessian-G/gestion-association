import { where } from 'firebase/firestore'
import { useCollection } from './useCollection'
import type { Cotisation } from '../types'

// Les règles Firestore n'autorisent un membre à lire QUE ses cotisations : la requête doit
// donc filtrer sur son memberId, sinon elle serait refusée en bloc.
export function useMyCotisations(memberId: string) {
  return useCollection<Cotisation>('cotisations', where('memberId', '==', memberId))
}
