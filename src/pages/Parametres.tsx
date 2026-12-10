import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { brand as defaultBrand } from '../config/brand'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useBrand } from '../contexts/BrandContext'
import { useAuth } from '../contexts/AuthContext'
import { useCollection } from '../hooks/useCollection'
import { useOnline } from '../hooks/useOnline'
import {
  createEmailAccount,
  generateTempPassword,
  isPhoneLoginEmail,
  issuePhoneAccess,
  resetPasswordByEmail,
} from '../lib/accounts'
import { buildPhone, displayPhone } from '../lib/countries'
import { uploadImage } from '../lib/cloudinary'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import type { BrandConfig, Role, UserDoc } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

const roleLabels: Record<Role, string> = {
  superadmin: 'Super-admin',
  bureau: 'Bureau',
  membre: 'Membre',
}

const emptyAccount = { nom: '', identifiant: '', password: '', role: 'bureau' as Role }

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

  // Tant que le formulaire est en cours de modification, on ne l'écrase JAMAIS avec les données
  // qui arrivent du serveur (sur un téléphone lent, la réponse pouvait arriver après la saisie et
  // remettre les anciennes valeurs, enregistrées ensuite sans s'en rendre compte).
  const [brandDirty, setBrandDirty] = useState(false)
  useEffect(() => {
    if (brandDirty) return
    setBrandForm(brand)
    setPaymentText(brand.paymentMethods.join(', '))
  }, [brand, brandDirty])

  function restoreDefaults() {
    setBrandDirty(true)
    setLogoFile(null)
    setBrandMessage(null)
    setBrandForm({
      ...brandForm,
      associationName: defaultBrand.associationName,
      logoUrl: defaultBrand.logoUrl,
      colors: { ...defaultBrand.colors },
      currency: defaultBrand.currency,
      paymentMethods: [...defaultBrand.paymentMethods],
      defaultCountryCode: defaultBrand.defaultCountryCode,
    })
    setPaymentText(defaultBrand.paymentMethods.join(', '))
  }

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
      setBrandDirty(false)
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
      const identifiant = newAccount.identifiant.trim()
      const profileData = { nom: newAccount.nom.trim(), role: newAccount.role }
      let label = identifiant
      if (identifiant.includes('@')) {
        await createEmailAccount(identifiant, newAccount.password, profileData)
      } else {
        const phone = buildPhone(brand.defaultCountryCode, identifiant)
        await issuePhoneAccess(phone, newAccount.password, profileData)
        label = displayPhone(phone, brand.defaultCountryCode)
      }
      setAccountMessage({
        ok: true,
        text: `Compte créé pour ${label} (mot de passe : ${newAccount.password}). Transmets-lui ces identifiants.`,
      })
      setNewAccount(emptyAccount)
    } catch (err) {
      setAccountMessage({ ok: false, text: firebaseErrorMessage(err, 'Erreur lors de la création du compte.') })
    } finally {
      setCreating(false)
    }
  }

  async function handleResetPassword(u: UserDoc & { id: string }) {
    try {
      if (u.telephone && isPhoneLoginEmail(u.email)) {
        // Compte par téléphone : pas d'email possible, on délivre un nouveau mot de passe.
        const password = generateTempPassword(brand.associationName.split(/[:—–-]/)[0].trim())
        const label = displayPhone(u.telephone, brand.defaultCountryCode)
        if (!confirm(`Donner un nouveau mot de passe à ${u.nom} (${label}) ? L'ancien ne marchera plus.`)) return
        await issuePhoneAccess(
          u.telephone,
          password,
          { nom: u.nom, role: u.role, memberId: u.memberId },
          { uid: u.id },
        )
        alert(`Nouveau mot de passe de ${u.nom} :

${password}

Numéro de connexion : ${label}`)
        return
      }
      if (!confirm(`Envoyer un email de réinitialisation du mot de passe à ${u.email} ?`)) return
      await resetPasswordByEmail(u.email)
      alert(`Email de réinitialisation envoyé à ${u.email}.`)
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
        <h2 className="mb-1 text-sm font-semibold text-gray-900">Identité de l'association</h2>
        <p className="mb-4 text-xs text-gray-500">
          <button type="button" className="text-primary hover:underline" onClick={restoreDefaults}>
            Remettre les réglages d'origine
          </button>{' '}
          ({defaultBrand.associationName.split(/[:—–-]/)[0].trim()} : nom, logo, couleurs, devise, moyens de paiement), puis
          Enregistrer.
        </p>
        <form
          onSubmit={handleBrandSubmit}
          onChange={() => setBrandDirty(true)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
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
                  onClick={() => {
                    setBrandDirty(true)
                    setBrandForm({ ...brandForm, logoUrl: '' })
                  }}
                >
                  Retirer
                </button>
              )}
              {defaultBrand.logoUrl && (brandForm.logoUrl !== defaultBrand.logoUrl || logoFile) && (
                <button
                  type="button"
                  className="text-sm text-primary hover:underline"
                  onClick={() => {
                    setBrandDirty(true)
                    setLogoFile(null)
                    setBrandForm({ ...brandForm, logoUrl: defaultBrand.logoUrl })
                  }}
                >
                  Remettre le logo d'origine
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

      <Card>
        <h2 className="mb-1 text-sm font-semibold text-gray-900">Créer un compte bureau</h2>
        <p className="mb-4 text-xs text-gray-500">
          Pour les membres, ouvre leur accès depuis la page Membres (colonne « Accès appli »).
        </p>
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
            <Label htmlFor="a-email">Email ou numéro de téléphone</Label>
            <Input
              id="a-email"
              type="text"
              autoCapitalize="none"
              placeholder="ex. 07 07 12 34 56 ou nom@gmail.com"
              required
              value={newAccount.identifiant}
              onChange={(e) => setNewAccount({ ...newAccount, identifiant: e.target.value })}
            />
            <p className="mt-1 text-xs text-gray-500">
              Sans email : mets son numéro. Hors Côte d'Ivoire, commence par + et l'indicatif.
            </p>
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
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Comptes du bureau</h2>
        {loadingUsers ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Nom</th>
                  <th className="py-2 pr-4">Identifiant</th>
                  <th className="py-2 pr-4">Rôle</th>
                  <th className="py-2 pr-4">État</th>
                  <th className="py-2 pr-4"></th>
                </tr>
              </thead>
              <tbody>
                {users
                  .filter((u) => u.role !== 'membre' && !u.remplacePar)
                  .map((u) => {
                  const isSelf = u.id === profile?.uid
                  return (
                    <tr key={u.id} className="border-b border-gray-100">
                      <td className="py-2 pr-4 font-medium text-gray-900">
                        {u.nom}
                        {isSelf && <span className="ml-1 text-xs text-gray-500">(toi)</span>}
                      </td>
                      <td className="py-2 pr-4 text-gray-600">
                        {u.telephone ? displayPhone(u.telephone, brand.defaultCountryCode) : u.email}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge tone={u.role === 'superadmin' ? 'yellow' : 'gray'}>
                          {roleLabels[u.role] ?? u.role}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4">
                        <Badge tone={u.actif ? 'green' : 'red'}>{u.actif ? 'Actif' : 'Désactivé'}</Badge>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-4 text-right">
                        {isSelf && u.telephone ? (
                          <span className="text-xs text-gray-500">Change le tien dans « Mon compte »</span>
                        ) : (
                          <button className="text-primary hover:underline" onClick={() => handleResetPassword(u)}>
                            {u.telephone ? 'Nouveau mot de passe' : 'Réinitialiser le mot de passe'}
                          </button>
                        )}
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
