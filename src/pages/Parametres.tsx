import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useBrand } from '../contexts/BrandContext'
import { useAuth } from '../contexts/AuthContext'
import { useCollection } from '../hooks/useCollection'
import { useOnline } from '../hooks/useOnline'
import { createUserAsAdmin, resetPasswordByEmail } from '../lib/adminCreateUser'
import { uploadImage } from '../lib/cloudinary'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import type { BrandConfig, Role, UserDoc } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { ChangePasswordCard } from '../components/ChangePasswordCard'

const roleLabels: Record<Role, string> = {
  superadmin: 'Super-admin',
  bureau: 'Bureau',
  membre: 'Membre',
}

const emptyAccount = { nom: '', email: '', password: '', role: 'bureau' as Role }

export function Parametres() {
  const brand = useBrand()
  const { profile } = useAuth()
  const online = useOnline()
  const { data: users, loading: loadingUsers } = useCollection<UserDoc & { id: string }>('users')

  const [brandForm, setBrandForm] = useState<BrandConfig>(brand)
  const [paymentText, setPaymentText] = useState(brand.paymentMethods.join(', '))
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [savingBrand, setSavingBrand] = useState(false)
  const [brandMessage, setBrandMessage] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    setBrandForm(brand)
    setPaymentText(brand.paymentMethods.join(', '))
  }, [brand])

  const [newAccount, setNewAccount] = useState(emptyAccount)
  const [creating, setCreating] = useState(false)
  const [accountMessage, setAccountMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function handleBrandSubmit(e: FormEvent) {
    e.preventDefault()
    setSavingBrand(true)
    setBrandMessage(null)
    try {
      const logoUrl = logoFile ? await uploadImage(logoFile) : brandForm.logoUrl
      const paymentMethods = paymentText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      await setDoc(doc(db, 'settings', 'config'), {
        ...brandForm,
        logoUrl,
        paymentMethods,
        defaultCountryCode: brandForm.defaultCountryCode.replace(/\D/g, ''),
      })
      setLogoFile(null)
      setBrandMessage({ ok: true, text: 'Enregistré ✓' })
    } catch (err) {
      setBrandMessage({ ok: false, text: firebaseErrorMessage(err) })
    } finally {
      setSavingBrand(false)
    }
  }

  async function handleCreateAccount(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    setAccountMessage(null)
    try {
      await createUserAsAdmin(newAccount.email.trim(), newAccount.password, {
        nom: newAccount.nom.trim(),
        role: newAccount.role,
      })
      setAccountMessage({
        ok: true,
        text: `Compte créé pour ${newAccount.email}. Transmets-lui son mot de passe temporaire.`,
      })
      setNewAccount(emptyAccount)
    } catch (err) {
      setAccountMessage({ ok: false, text: firebaseErrorMessage(err, 'Erreur lors de la création du compte.') })
    } finally {
      setCreating(false)
    }
  }

  async function handleResetPassword(email: string) {
    if (!confirm(`Envoyer un email de réinitialisation du mot de passe à ${email} ?`)) return
    try {
      await resetPasswordByEmail(email)
      alert(`Email de réinitialisation envoyé à ${email}.`)
    } catch (err) {
      alert(firebaseErrorMessage(err))
    }
  }

  async function toggleActif(u: UserDoc & { id: string }) {
    const action = u.actif ? 'Désactiver' : 'Réactiver'
    if (!confirm(`${action} le compte de ${u.nom} ?`)) return
    try {
      await updateDoc(doc(db, 'users', u.id), { actif: !u.actif })
    } catch (err) {
      alert(firebaseErrorMessage(err))
    }
  }

  const logoObjectUrl = useMemo(() => (logoFile ? URL.createObjectURL(logoFile) : ''), [logoFile])
  useEffect(() => () => {
    if (logoObjectUrl) URL.revokeObjectURL(logoObjectUrl)
  }, [logoObjectUrl])
  const previewLogo = logoObjectUrl || brandForm.logoUrl

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Paramètres</h1>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Identité de l'association</h2>
        <form onSubmit={handleBrandSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="p-nom">Nom de l'association</Label>
            <Input
              id="p-nom"
              required
              value={brandForm.associationName}
              onChange={(e) => setBrandForm({ ...brandForm, associationName: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="p-logo">Logo</Label>
            <div className="flex items-center gap-4">
              {previewLogo ? (
                <img src={previewLogo} alt="Logo actuel" className="h-14 w-14 rounded-lg border object-cover" />
              ) : (
                <div
                  className="h-14 w-14 rounded-lg"
                  style={{ backgroundColor: brandForm.colors.primary }}
                  aria-hidden
                />
              )}
              <input
                id="p-logo"
                type="file"
                accept="image/*"
                onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                className="text-sm"
              />
              {brandForm.logoUrl && !logoFile && (
                <button
                  type="button"
                  className="text-sm text-red-600 hover:underline"
                  onClick={() => setBrandForm({ ...brandForm, logoUrl: '' })}
                >
                  Retirer
                </button>
              )}
            </div>
          </div>
          <div>
            <Label htmlFor="p-c1">Couleur principale</Label>
            <Input
              id="p-c1"
              type="color"
              className="h-10"
              value={brandForm.colors.primary}
              onChange={(e) => setBrandForm({ ...brandForm, colors: { ...brandForm.colors, primary: e.target.value } })}
            />
          </div>
          <div>
            <Label htmlFor="p-c2">Couleur secondaire</Label>
            <Input
              id="p-c2"
              type="color"
              className="h-10"
              value={brandForm.colors.secondary}
              onChange={(e) =>
                setBrandForm({ ...brandForm, colors: { ...brandForm.colors, secondary: e.target.value } })
              }
            />
          </div>
          <div>
            <Label htmlFor="p-devise">Devise</Label>
            <Select
              id="p-devise"
              value={brandForm.currency}
              onChange={(e) => setBrandForm({ ...brandForm, currency: e.target.value })}
            >
              <option value="USD">USD (dollar)</option>
              <option value="XOF">CFA (franc CFA)</option>
              <option value="EUR">EUR (euro)</option>
              <option value="CAD">CAD (dollar canadien)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="p-pay">Méthodes de paiement (séparées par une virgule)</Label>
            <Input
              id="p-pay"
              placeholder="Espèces, Wave, Orange Money, MTN…"
              value={paymentText}
              onChange={(e) => setPaymentText(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="p-indicatif">Indicatif téléphonique par défaut</Label>
            <Input
              id="p-indicatif"
              inputMode="numeric"
              placeholder="1 (USA), 225 (Côte d'Ivoire), 33 (France)…"
              value={brandForm.defaultCountryCode}
              onChange={(e) => setBrandForm({ ...brandForm, defaultCountryCode: e.target.value })}
            />
            <p className="mt-1 text-xs text-gray-500">Ajouté aux numéros saisis sans « + ».</p>
          </div>
          <div>
            <Label htmlFor="p-email">Email de contact</Label>
            <Input
              id="p-email"
              type="email"
              value={brandForm.contact.email}
              onChange={(e) => setBrandForm({ ...brandForm, contact: { ...brandForm.contact, email: e.target.value } })}
            />
          </div>
          <div>
            <Label htmlFor="p-wa">WhatsApp de contact</Label>
            <Input
              id="p-wa"
              type="tel"
              value={brandForm.contact.whatsapp}
              onChange={(e) =>
                setBrandForm({ ...brandForm, contact: { ...brandForm.contact, whatsapp: e.target.value } })
              }
            />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={savingBrand || !online}>
              {savingBrand ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
            {brandMessage && (
              <span className={`text-sm ${brandMessage.ok ? 'text-green-600' : 'text-red-600'}`}>
                {brandMessage.text}
              </span>
            )}
          </div>
        </form>
      </Card>

      <ChangePasswordCard />

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Créer un compte</h2>
        <form onSubmit={handleCreateAccount} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="a-nom">Nom</Label>
            <Input
              id="a-nom"
              required
              value={newAccount.nom}
              onChange={(e) => setNewAccount({ ...newAccount, nom: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="a-role">Rôle</Label>
            <Select
              id="a-role"
              value={newAccount.role}
              onChange={(e) => setNewAccount({ ...newAccount, role: e.target.value as Role })}
            >
              <option value="bureau">Bureau (trésorier, secrétaire…)</option>
              <option value="superadmin">Super-admin (président)</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="a-email">Email</Label>
            <Input
              id="a-email"
              type="email"
              required
              value={newAccount.email}
              onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="a-pass">Mot de passe temporaire</Label>
            <Input
              id="a-pass"
              type="text"
              required
              minLength={6}
              autoComplete="off"
              value={newAccount.password}
              onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
            />
          </div>
          {accountMessage && (
            <p className={`text-sm sm:col-span-2 ${accountMessage.ok ? 'text-green-600' : 'text-red-600'}`}>
              {accountMessage.text}
            </p>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={creating || !online}>
              {creating ? 'Création…' : 'Créer le compte'}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Comptes existants</h2>
        {loadingUsers ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Nom</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Rôle</th>
                  <th className="py-2 pr-4">État</th>
                  <th className="py-2 pr-4"></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === profile?.uid
                  return (
                    <tr key={u.id} className="border-b border-gray-100">
                      <td className="py-2 pr-4 font-medium text-gray-900">
                        {u.nom}
                        {isSelf && <span className="ml-1 text-xs text-gray-500">(toi)</span>}
                      </td>
                      <td className="py-2 pr-4 text-gray-600">{u.email}</td>
                      <td className="py-2 pr-4">
                        <Badge tone={u.role === 'superadmin' ? 'yellow' : 'gray'}>
                          {roleLabels[u.role] ?? u.role}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4">
                        <Badge tone={u.actif ? 'green' : 'red'}>{u.actif ? 'Actif' : 'Désactivé'}</Badge>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right">
                        <button className="text-primary hover:underline" onClick={() => handleResetPassword(u.email)}>
                          Réinitialiser le mot de passe
                        </button>
                        {!isSelf && (
                          <button
                            className={`ml-3 hover:underline ${u.actif ? 'text-red-600' : 'text-green-700'}`}
                            onClick={() => toggleActif(u)}
                          >
                            {u.actif ? 'Désactiver' : 'Réactiver'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
