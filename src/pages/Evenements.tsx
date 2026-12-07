import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuth } from '../contexts/AuthContext'
import { useEvents } from '../hooks/useEvents'
import { uploadImage } from '../lib/cloudinary'
import { formatDate, today } from '../lib/format'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Textarea } from '../components/ui/Input'

const emptyForm = { titre: '', description: '', date: '', lieu: '' }

export function Evenements() {
  const { data: events, loading } = useEvents()
  const { isStaff } = useAuth()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const t = today()
  const upcoming = events.filter((e) => e.date >= t).sort((a, b) => a.date.localeCompare(b.date))
  const past = events.filter((e) => e.date < t).sort((a, b) => b.date.localeCompare(a.date))
  const sorted = [...upcoming, ...past]

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      let imageUrl: string | undefined
      if (imageFile) imageUrl = await uploadImage(imageFile)

      await addDoc(collection(db, 'events'), {
        ...form,
        ...(imageUrl ? { imageUrl } : {}),
        createdAt: new Date().toISOString(),
      })
      setForm(emptyForm)
      setImageFile(null)
      setShowForm(false)
    } catch (err) {
      setError(firebaseErrorMessage(err, "Erreur lors de l'enregistrement."))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Supprimer cet événement ?')) return
    await deleteDoc(doc(db, 'events', id))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Événements</h1>
        {isStaff && (
          <Button onClick={() => setShowForm((s) => !s)}>
            {showForm ? 'Fermer' : '+ Ajouter un événement'}
          </Button>
        )}
      </div>

      {isStaff && showForm && (
        <Card>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Titre</Label>
              <Input
                required
                value={form.titre}
                onChange={(e) => setForm({ ...form, titre: e.target.value })}
              />
            </div>
            <div>
              <Label>Date</Label>
              <Input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Lieu</Label>
              <Input
                required
                value={form.lieu}
                onChange={(e) => setForm({ ...form, lieu: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Image</Label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
            </div>
            {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Chargement…</p>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-gray-500">Aucun événement pour l'instant.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((e) => (
            <Card key={e.id} className={e.date < t ? 'opacity-60' : ''}>
              {e.imageUrl && (
                <img src={e.imageUrl} alt={e.titre} className="mb-3 h-32 w-full rounded-lg object-cover" />
              )}
              <h3 className="font-semibold text-gray-900">{e.titre}</h3>
              <p className="text-sm text-gray-500">
                {formatDate(e.date)} · {e.lieu}
                {e.date < t && ' · passé'}
              </p>
              {e.description && <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{e.description}</p>}
              {isStaff && (
                <button
                  className="mt-3 text-sm text-red-600 hover:underline"
                  onClick={() => handleDelete(e.id)}
                >
                  Supprimer
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
