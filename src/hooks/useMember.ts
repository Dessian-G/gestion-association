import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { Member } from '../types'

export function useMember(id: string | undefined) {
  const [member, setMember] = useState<Member | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }
    return onSnapshot(
      doc(db, 'members', id),
      (snap) => {
        setMember(snap.exists() ? ({ id: snap.id, ...snap.data() } as Member) : null)
        setLoading(false)
      },
      () => setLoading(false),
    )
  }, [id])
  return { member, loading }
}
