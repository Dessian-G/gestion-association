import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuth } from '../contexts/AuthContext'
import { useGallery } from '../hooks/useGallery'
import { uploadImage } from '../lib/cloudinary'
import { today } from '../lib/format'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'

export function Galerie() {
  const { isStaff } = useAuth()
  const { data: items, loading } = useGallery()
  const [titre, setTitre] = useState('')
  const [album, setAlbum] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [filterAlbum, setFilterAlbum] = useState('')
  const [error, setError] = useState<string | null>(null)

  const albums = useMemo(
    () => Array.from(new Set(items.map((i) => i.album).filter(Boolean))) as string[],
    [items],
  )

  const filtered = (filterAlbum ? items.filter((i) => i.album === filterAlbum) : items)
    .slice()
    .sort((a, b) => b.dateAjout.localeCompare(a.dateAjout))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setSaving(true)
    setError(null)
    try {
      const imageUrl = await uploadImage(file)
      await addDoc(collection(db, 'gallery'), {
        titre,
        imageUrl,
        album: album || null,
        dateAjout: today(),
      })
      setTitre('')
      setAlbum('')
      setFile(null)
      ;(e.target as HTMLFormElement).reset()
    } catch (err) {
      setError(firebaseErrorMessage(err, "Échec de l'envoi de la photo."))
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

      {isStaff && (
        <>
      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Ajouter une photo</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label>Titre</Label>
            <Input value={titre} onChange={(e) => setTitre(e.target.value)} />
          </div>
          <div>
            <Label>Album (optionnel)</Label>
            <Input list="albums" value={album} onChange={(e) => setAlbum(e.target.value)} />
            <datalist id="albums">
              {albums.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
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
          {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
          <div className="sm:col-span-3">
            <Button type="submit" disabled={saving || !file}>
              {saving ? 'Envoi…' : 'Ajouter'}
            </Button>
          </div>
        </form>
      </Card>
        </>
      )}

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
              <a href={item.imageUrl} target="_blank" rel="noreferrer">
                <img src={item.imageUrl} alt={item.titre} loading="lazy" className="h-40 w-full object-cover" />
              </a>
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 to-transparent p-2 transition md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                <p className="truncate text-xs text-white">{item.titre}</p>
                {isStaff && (
                  <button
                    className="pointer-events-auto mt-1 self-start text-xs text-red-300 hover:underline"
                    onClick={() => handleDelete(item.id)}
                  >
                    Supprimer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
