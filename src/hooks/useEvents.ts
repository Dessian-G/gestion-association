import { useCollection } from './useCollection'
import type { EventDoc } from '../types'

export function useEvents() {
  return useCollection<EventDoc>('events')
}
