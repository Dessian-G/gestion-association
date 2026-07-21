import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useMembers } from '../hooks/useMembers'
import { uploadImage } from '../lib/cloudinary'
import type { Member, MemberStatut } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

const emptyForm = {
  prenom: '',
  nom: '',
  telephone: '',
  email: '',
  dateAdhesion: new Date().toISOString().slice(0, 10),
  statut: 'actif' as MemberStatut,
}

export function Membres() {
  const { data: members, loading } = useMembers()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const filtered = members.filter((m) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return `${m.prenom} ${m.nom} ${m.telephone}`.toLowerCase().includes(q)
  })

  function startEdit(member: Member) {
    setEditingId(member.id)
    setForm({
      prenom: member.prenom,
      nom: member.nom,
      telephone: member.telephone,
      email: member.email,
      dateAdhesion: member.dateAdhesion,
      statut: member.statut,
    })
    setShowForm(true)
  }

  function startCreate() {
    setEditingId(null)
    setForm(emptyForm)
    setPhotoFile(null)
    setShowForm(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      let photoUrl: string | undefined
      if (photoFile) {
        photoUrl = await uploadImage(photoFile)
      }

      if (editingId) {
        await updateDoc(doc(db, 'members', editingId), {
          ...form,
          ...(photoUrl ? { photoUrl } : {}),
        })
      } else {
        await addDoc(collection(db, 'members'), {
          ...form,
          ...(photoUrl ? { photoUrl } : {}),
        })
      }
      setShowForm(false)
      setPhotoFile(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Supprimer ce membre ?')) return
    await deleteDoc(doc(db, 'members', id))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Membres</h1>
        <Button onClick={startCreate}>+ Ajouter un membre</Button>
      </div>

      <Input
        placeholder="Rechercher un membre (nom, téléphone)…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {showForm && (
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-gray-900">
            {editingId ? 'Modifier le membre' : 'Nouveau membre'}
          </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Prénom</Label>
              <Input
                required
                value={form.prenom}
                onChange={(e) => setForm({ ...form, prenom: e.target.value })}
              />
            </div>
            <div>
              <Label>Nom</Label>
              <Input
                required
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
              />
            </div>
            <div>
              <Label>Téléphone</Label>
              <Input
                required
                value={form.telephone}
                onChange={(e) => setForm({ ...form, telephone: e.target.value })}
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <Label>Date d'adhésion</Label>
              <Input
                type="date"
                value={form.dateAdhesion}
                onChange={(e) => setForm({ ...form, dateAdhesion: e.target.value })}
              />
            </div>
            <div>
              <Label>Statut</Label>
              <Select
                value={form.statut}
                onChange={(e) => setForm({ ...form, statut: e.target.value as MemberStatut })}
              >
                <option value="actif">Actif</option>
                <option value="inactif">Inactif</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>Photo</Label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
                Annuler
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-x-auto">
        {loading ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun membre trouvé.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Nom</th>
                <th className="py-2 pr-4">Téléphone</th>
                <th className="py-2 pr-4">Adhésion</th>
                <th className="py-2 pr-4">Statut</th>
                <th className="py-2 pr-4"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium text-gray-900">
                    {m.prenom} {m.nom}
                  </td>
                  <td className="py-2 pr-4 text-gray-600">{m.telephone}</td>
                  <td className="py-2 pr-4 text-gray-600">{m.dateAdhesion}</td>
                  <td className="py-2 pr-4">
                    <Badge tone={m.statut === 'actif' ? 'green' : 'gray'}>{m.statut}</Badge>
                  </td>
                  <td className="py-2 pr-4 text-right">
                    <button className="text-primary hover:underline" onClick={() => startEdit(m)}>
                      Modifier
                    </button>
                    <button
                      className="ml-3 text-red-600 hover:underline"
                      onClick={() => handleDelete(m.id)}
                    >
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}
