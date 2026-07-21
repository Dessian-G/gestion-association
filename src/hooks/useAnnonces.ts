import { useCollection } from './useCollection'
import type { Annonce } from '../types'

export function useAnnonces() {
  return useCollection<Annonce>('annonces')
}
