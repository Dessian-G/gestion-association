import { useEffect, useState } from 'react'
import { collection, onSnapshot, type QueryConstraint, query } from 'firebase/firestore'
import { db } from '../lib/firebase'

export function useCollection<T>(collectionName: string, ...constraints: QueryConstraint[]) {
  const [data, setData] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    setLoading(true)
    const q = query(collection(db, collectionName), ...constraints)
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T))
        setLoading(false)
      },
      (err) => {
        setError(err)
        setLoading(false)
      },
    )
    return unsubscribe
    // Les constraints (where/orderBy) doivent être mémoïsées par l'appelant si elles changent :
    // on ne réabonne ici que lorsque le nom de collection change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectionName])

  return { data, loading, error }
}
