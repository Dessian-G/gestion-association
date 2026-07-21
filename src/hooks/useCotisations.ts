import { useCollection } from './useCollection'
import type { Cotisation } from '../types'

export function useCotisations() {
  return useCollection<Cotisation>('cotisations')
}
