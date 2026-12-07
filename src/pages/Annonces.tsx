import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { formatDate, today } from '../lib/format'
import { useAnnonces } from '../hooks/useAnnonces'
import { useAuth } from '../contexts/AuthContext'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

export function Annonces() {
  const { profile, isStaff } = useAuth()
  const { data: annonces, loading } = useAnnonces()
  const [titre, setTitre] = useState('')
  const [contenu, setContenu] = useState('')
  const [saving, setSaving] = useState(false)

  const sorted = [...annonces].sort((a, b) => {
    if (a.epingle !== b.epingle) return a.epingle ? -1 : 1
    return b.date.localeCompare(a.date)
  })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await addDoc(collection(db, 'annonces'), {
        titre,
        contenu,
        date: today(),
        auteurUid: profile?.uid ?? '',
        epingle: false,
      })
      setTitre('')
      setContenu('')
    } finally {
      setSaving(false)
    }
  }

  async function togglePin(id: string, current: boolean) {
    await updateDoc(doc(db, 'annonces', id), { epingle: !current })
  }

  async function handleDelete(id: string) {
    if (!confirm('Supprimer cette annonce ?')) return
    await deleteDoc(doc(db, 'annonces', id))
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Annonces</h1>

      {isStaff && (
        <>
      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Nouvelle annonce</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Titre</Label>
            <Input required value={titre} onChange={(e) => setTitre(e.target.value)} />
          </div>
          <div>
            <Label>Contenu</Label>
            <Textarea required rows={3} value={contenu} onChange={(e) => setContenu(e.target.value)} />
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? 'Publication…' : 'Publier'}
          </Button>
        </form>
      </Card>
        </>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Chargement…</p>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-gray-500">Aucune annonce pour l'instant.</p>
      ) : (
        <div className="space-y-3">
          {sorted.map((a) => (
            <Card key={a.id}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-gray-900">{a.titre}</h3>
                    {a.epingle && <Badge tone="yellow">Épinglée</Badge>}
                  </div>
                  <p className="text-xs text-gray-500">{formatDate(a.date)}</p>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{a.contenu}</p>
              {isStaff && (
                <div className="mt-3 flex gap-3 text-sm">
                  <button className="text-primary hover:underline" onClick={() => togglePin(a.id, a.epingle)}>
                    {a.epingle ? 'Désépingler' : 'Épingler'}
                  </button>
                  <button className="text-red-600 hover:underline" onClick={() => handleDelete(a.id)}>
                    Supprimer
                  </button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
