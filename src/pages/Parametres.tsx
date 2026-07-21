import { useEffect, useState, type FormEvent } from 'react'
import { doc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useBrand } from '../contexts/BrandContext'
import { useCollection } from '../hooks/useCollection'
import { createUserAsAdmin, resetPasswordByEmail } from '../lib/adminCreateUser'
import type { Role, UserDoc } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

export function Parametres() {
  const brand = useBrand()
  const { data: users, loading: loadingUsers } = useCollection<UserDoc>('users')

  const [brandForm, setBrandForm] = useState(brand)
  const [savingBrand, setSavingBrand] = useState(false)
  const [brandSaved, setBrandSaved] = useState(false)

  useEffect(() => setBrandForm(brand), [brand])

  const [newAccount, setNewAccount] = useState({ nom: '', email: '', password: '', role: 'bureau' as Role })
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  async function handleBrandSubmit(e: FormEvent) {
    e.preventDefault()
    setSavingBrand(true)
    setBrandSaved(false)
    try {
      await setDoc(doc(db, 'settings', 'config'), brandForm)
      setBrandSaved(true)
    } finally {
      setSavingBrand(false)
    }
  }

  async function handleCreateAccount(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    setCreateError(null)
    try {
      await createUserAsAdmin(newAccount.email, newAccount.password, {
        nom: newAccount.nom,
        role: newAccount.role,
      })
      setNewAccount({ nom: '', email: '', password: '', role: 'bureau' })
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Erreur lors de la création du compte.')
    } finally {
      setCreating(false)
    }
  }

  async function handleResetPassword(email: string) {
    await resetPasswordByEmail(email)
    alert(`Email de réinitialisation envoyé à ${email}.`)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Paramètres</h1>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Identité de l'association</h2>
        <form onSubmit={handleBrandSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Nom de l'association</Label>
            <Input
              required
              value={brandForm.associationName}
              onChange={(e) => setBrandForm({ ...brandForm, associationName: e.target.value })}
            />
          </div>
          <div>
            <Label>Couleur principale</Label>
            <Input
              type="color"
              value={brandForm.colors.primary}
              onChange={(e) =>
                setBrandForm({ ...brandForm, colors: { ...brandForm.colors, primary: e.target.value } })
              }
            />
          </div>
          <div>
            <Label>Couleur secondaire</Label>
            <Input
              type="color"
              value={brandForm.colors.secondary}
              onChange={(e) =>
                setBrandForm({ ...brandForm, colors: { ...brandForm.colors, secondary: e.target.value } })
              }
            />
          </div>
          <div>
            <Label>Devise</Label>
            <Select
              value={brandForm.currency}
              onChange={(e) => setBrandForm({ ...brandForm, currency: e.target.value })}
            >
              <option value="USD">USD</option>
              <option value="XOF">XOF (FCFA)</option>
              <option value="EUR">EUR</option>
            </Select>
          </div>
          <div>
            <Label>Méthodes de paiement (séparées par une virgule)</Label>
            <Input
              value={brandForm.paymentMethods.join(', ')}
              onChange={(e) =>
                setBrandForm({
                  ...brandForm,
                  paymentMethods: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
            />
          </div>
          <div>
            <Label>Email de contact</Label>
            <Input
              type="email"
              value={brandForm.contact.email}
              onChange={(e) =>
                setBrandForm({ ...brandForm, contact: { ...brandForm.contact, email: e.target.value } })
              }
            />
          </div>
          <div>
            <Label>WhatsApp de contact</Label>
            <Input
              value={brandForm.contact.whatsapp}
              onChange={(e) =>
                setBrandForm({ ...brandForm, contact: { ...brandForm.contact, whatsapp: e.target.value } })
              }
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <Button type="submit" disabled={savingBrand}>
              {savingBrand ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
            {brandSaved && <span className="text-sm text-green-600">Enregistré ✓</span>}
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Créer un compte</h2>
        <form onSubmit={handleCreateAccount} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label>Nom</Label>
            <Input
              required
              value={newAccount.nom}
              onChange={(e) => setNewAccount({ ...newAccount, nom: e.target.value })}
            />
          </div>
          <div>
            <Label>Rôle</Label>
            <Select
              value={newAccount.role}
              onChange={(e) => setNewAccount({ ...newAccount, role: e.target.value as Role })}
            >
              <option value="bureau">Bureau</option>
              <option value="superadmin">Super-admin</option>
            </Select>
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              required
              value={newAccount.email}
              onChange={(e) => setNewAccount({ ...newAccount, email: e.target.value })}
            />
          </div>
          <div>
            <Label>Mot de passe temporaire</Label>
            <Input
              type="text"
              required
              minLength={6}
              value={newAccount.password}
              onChange={(e) => setNewAccount({ ...newAccount, password: e.target.value })}
            />
          </div>
          {createError && <p className="text-sm text-red-600 sm:col-span-2">{createError}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={creating}>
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
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Nom</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Rôle</th>
                <th className="py-2 pr-4"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.uid} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium text-gray-900">{u.nom}</td>
                  <td className="py-2 pr-4 text-gray-600">{u.email}</td>
                  <td className="py-2 pr-4">
                    <Badge tone={u.role === 'superadmin' ? 'yellow' : 'gray'}>{u.role}</Badge>
                  </td>
                  <td className="py-2 pr-4 text-right">
                    <button
                      className="text-primary hover:underline"
                      onClick={() => handleResetPassword(u.email)}
                    >
                      Réinitialiser le mot de passe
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
