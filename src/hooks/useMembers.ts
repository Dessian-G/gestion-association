import { useCollection } from './useCollection'
import type { Member } from '../types'

export function useMembers() {
  return useCollection<Member>('members')
}
