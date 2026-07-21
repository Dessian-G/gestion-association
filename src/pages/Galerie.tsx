import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useGallery } from '../hooks/useGallery'
import { uploadImage } from '../lib/cloudinary'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'

export function Galerie() {
  const { data: items, loading } = useGallery()
  const [titre, setTitre] = useState('')
  const [album, setAlbum] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [filterAlbum, setFilterAlbum] = useState('')

  const albums = useMemo(
    () => Array.from(new Set(items.map((i) => i.album).filter(Boolean))) as string[],
    [items],
  )

  const filtered = filterAlbum ? items.filter((i) => i.album === filterAlbum) : items

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setSaving(true)
    try {
      const imageUrl = await uploadImage(file)
      await addDoc(collection(db, 'gallery'), {
        titre,
        imageUrl,
        album: album || null,
        dateAjout: new Date().toISOString().slice(0, 10),
      })
      setTitre('')
      setAlbum('')
      setFile(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Supprimer cette photo ?')) return
    await deleteDoc(doc(db, 'gallery', id))
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Galerie</h1>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Ajouter une photo</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label>Titre</Label>
            <Input value={titre} onChange={(e) => setTitre(e.target.value)} />
          </div>
          <div>
            <Label>Album (optionnel)</Label>
            <Input value={album} onChange={(e) => setAlbum(e.target.value)} />
          </div>
          <div>
            <Label>Photo</Label>
            <input
              type="file"
              accept="image/*"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={saving || !file}>
              {saving ? 'Envoi…' : 'Ajouter'}
            </Button>
          </div>
        </form>
      </Card>

      {albums.length > 0 && (
        <div className="flex items-center gap-3">
          <Label>Album</Label>
          <Select value={filterAlbum} onChange={(e) => setFilterAlbum(e.target.value)} className="max-w-xs">
            <option value="">Tous</option>
            {albums.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Chargement…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-500">Aucune photo pour l'instant.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => (
            <div key={item.id} className="group relative overflow-hidden rounded-lg">
              <img src={item.imageUrl} alt={item.titre} className="h-40 w-full object-cover" />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 to-transparent p-2 opacity-0 transition group-hover:opacity-100">
                <p className="truncate text-xs text-white">{item.titre}</p>
                <button
                  className="mt-1 self-start text-xs text-red-300 hover:underline"
                  onClick={() => handleDelete(item.id)}
                >
                  Supprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
