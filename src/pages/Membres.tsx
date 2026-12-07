import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useMembers } from '../hooks/useMembers'
import { uploadImage } from '../lib/cloudinary'
import { buildPhone, countries, displayPhone, splitPhone } from '../lib/countries'
import { formatDate, today } from '../lib/format'
import { useBrand } from '../contexts/BrandContext'
import { useOnline } from '../hooks/useOnline'
import type { Member, MemberStatut, UserDoc } from '../types'
import { useCollection } from '../hooks/useCollection'
import { MemberAccessPanel } from '../components/MemberAccessPanel'
import { MemberAvatar } from '../components/MemberAvatar'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

const emptyForm = {
  prenom: '',
  nom: '',
  telephone: '',
  phoneCode: '',
  email: '',
  dateAdhesion: today(),
  statut: 'actif' as MemberStatut,
}

export function Membres() {
  const brand = useBrand()
  const online = useOnline()
  const { data: members, loading } = useMembers()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [filterStatut, setFilterStatut] = useState<'' | MemberStatut>('')
  const [accessFor, setAccessFor] = useState<Member | null>(null)
  const { data: users } = useCollection<UserDoc & { id: string }>('users')

  // Accès actuel de chaque membre : le compte « membre » lié, hors comptes remplacés.
  const accessByMember = useMemo(() => {
    const map = new Map<string, UserDoc & { id: string }>()
    for (const u of users) {
      if (u.role !== 'membre' || !u.memberId || u.remplacePar) continue
      const prev = map.get(u.memberId)
      if (!prev || (u.actif && !prev.actif)) map.set(u.memberId, u)
    }
    return map
  }, [users])

  const filtered = members
    .filter((m) => {
      if (filterStatut && m.statut !== filterStatut) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return `${m.prenom} ${m.nom} ${m.telephone} ${m.email}`.toLowerCase().includes(q)
    })
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`))

  function startEdit(member: Member) {
    setEditingId(member.id)
    setForm({
      prenom: member.prenom,
      nom: member.nom,
      ...(() => {
        const { code, local } = splitPhone(member.telephone, brand.defaultCountryCode)
        return { telephone: local, phoneCode: code }
      })(),
      email: member.email,
      dateAdhesion: member.dateAdhesion,
      statut: member.statut,
    })
    setPhotoFile(null)
    setFormError(null)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function startCreate() {
    setEditingId(null)
    setForm({ ...emptyForm, phoneCode: brand.defaultCountryCode })
    setPhotoFile(null)
    setFormError(null)
    setShowForm(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      let photoUrl: string | undefined
      if (photoFile) {
        photoUrl = await uploadImage(photoFile)
      }

      const { phoneCode, ...fields } = form
      const data = {
        ...fields,
        prenom: form.prenom.trim(),
        nom: form.nom.trim(),
        email: form.email.trim(),
        telephone: buildPhone(phoneCode, form.telephone),
        ...(photoUrl ? { photoUrl } : {}),
      }

      if (editingId) {
        await updateDoc(doc(db, 'members', editingId), data)
      } else {
        await addDoc(collection(db, 'members'), data)
      }
      setShowForm(false)
      setPhotoFile(null)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(member: Member) {
    const ok = confirm(
      `Supprimer ${member.prenom} ${member.nom} ?\n\nSes cotisations restent dans l'historique. ` +
        'Pour garder la fiche sans la compter, passe plutôt son statut à « Inactif ».',
    )
    if (!ok) return
    const access = accessByMember.get(member.id)
    if (access?.actif) await updateDoc(doc(db, 'users', access.id), { actif: false })
    await deleteDoc(doc(db, 'members', member.id))
  }

  async function setAccessActive(member: Member, actif: boolean) {
    const access = accessByMember.get(member.id)
    if (!access) return
    const question = actif
      ? `Réactiver l'accès de ${member.prenom} ${member.nom} ?`
      : `Retirer l'accès de ${member.prenom} ${member.nom} ? Il ne pourra plus se connecter (sa fiche est conservée).`
    if (!confirm(question)) return
    try {
      await updateDoc(doc(db, 'users', access.id), { actif })
    } catch (err) {
      alert(firebaseErrorMessage(err))
    }
  }

  function openAccess(member: Member) {
    setAccessFor(member)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Membres</h1>
        <Button onClick={startCreate}>+ Ajouter un membre</Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="Rechercher un membre (nom, téléphone, email)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Filtrer par statut"
          value={filterStatut}
          onChange={(e) => setFilterStatut(e.target.value as '' | MemberStatut)}
          className="sm:max-w-[12rem]"
        >
          <option value="">Tous les statuts</option>
          <option value="actif">Actifs</option>
          <option value="inactif">Inactifs</option>
        </Select>
      </div>

      {accessFor && (
        <MemberAccessPanel
          key={accessFor.id}
          member={accessFor}
          access={accessByMember.get(accessFor.id)}
          onClose={() => setAccessFor(null)}
        />
      )}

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
              <Label htmlFor="m-tel">Téléphone (WhatsApp)</Label>
              <div className="flex gap-2">
                <Select
                  aria-label="Pays"
                  value={form.phoneCode}
                  onChange={(e) => setForm({ ...form, phoneCode: e.target.value })}
                  className="max-w-[9.5rem]"
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name} +{c.code}
                    </option>
                  ))}
                  <option value="">Autre pays (saisir +…)</option>
                </Select>
                <Input
                  id="m-tel"
                  required
                  type="tel"
                  inputMode="tel"
                  placeholder={form.phoneCode === '225' ? '07 07 12 34 56' : form.phoneCode ? 'numéro local' : '+…'}
                  value={form.telephone}
                  onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                />
              </div>
              {form.telephone.trim() && (
                <p className="mt-1 text-xs text-gray-500">
                  WhatsApp : {displayPhone(buildPhone(form.phoneCode, form.telephone), brand.defaultCountryCode)}
                </p>
              )}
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
            {formError && <p className="text-sm text-red-600 sm:col-span-2">{formError}</p>}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving || !online}>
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
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Nom</th>
                <th className="py-2 pr-4">Téléphone</th>
                <th className="py-2 pr-4">Adhésion</th>
                <th className="py-2 pr-4">Statut</th>
                <th className="py-2 pr-4">Accès appli</th>
                <th className="py-2 pr-4"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium text-gray-900">
                    <span className="flex items-center gap-2">
                      <MemberAvatar member={m} />
                      {m.prenom} {m.nom}
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-gray-600">{displayPhone(m.telephone, brand.defaultCountryCode)}</td>
                  <td className="py-2 pr-4 text-gray-600">{formatDate(m.dateAdhesion)}</td>
                  <td className="py-2 pr-4">
                    <Badge tone={m.statut === 'actif' ? 'green' : 'gray'}>{m.statut === 'actif' ? 'Actif' : 'Inactif'}</Badge>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-4">
                    {(() => {
                      const access = accessByMember.get(m.id)
                      if (!access) {
                        return (
                          <button
                            className="text-primary hover:underline disabled:opacity-50"
                            disabled={!online || !m.telephone}
                            title={m.telephone ? undefined : 'Ajoute d’abord un numéro de téléphone'}
                            onClick={() => openAccess(m)}
                          >
                            Ouvrir un accès
                          </button>
                        )
                      }
                      if (!access.actif) {
                        return (
                          <span className="flex items-center gap-2">
                            <Badge tone="gray">Retiré</Badge>
                            <button className="text-primary hover:underline" onClick={() => setAccessActive(m, true)}>
                              Réactiver
                            </button>
                          </span>
                        )
                      }
                      return (
                        <span className="flex items-center gap-2">
                          <Badge tone="green">Actif</Badge>
                          <button className="text-primary hover:underline" onClick={() => openAccess(m)}>
                            Nouveau mot de passe
                          </button>
                          <button className="text-red-600 hover:underline" onClick={() => setAccessActive(m, false)}>
                            Retirer
                          </button>
                        </span>
                      )
                    })()}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-4 text-right">
                    <button className="text-primary hover:underline" onClick={() => startEdit(m)}>
                      Modifier
                    </button>
                    <button
                      className="ml-3 text-red-600 hover:underline"
                      onClick={() => handleDelete(m)}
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
