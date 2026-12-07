import { useState, type FormEvent } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { firebaseErrorMessage } from '../lib/firebaseErrors'
import { useOnline } from '../hooks/useOnline'
import { Card } from './ui/Card'
import { Button } from './ui/Button'
import { Input, Label } from './ui/Input'

const empty = { current: '', next: '', confirm: '' }

// Changement du mot de passe du compte connecté. Firebase exige une connexion récente :
// on revalide d'abord l'ancien mot de passe, puis on applique le nouveau.
export function ChangePasswordCard() {
  const online = useOnline()
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setMessage(null)
    if (form.next !== form.confirm) {
      setMessage({ ok: false, text: 'Les deux nouveaux mots de passe ne sont pas identiques.' })
      return
    }
    if (form.next === form.current) {
      setMessage({ ok: false, text: "Le nouveau mot de passe doit être différent de l'ancien." })
      return
    }
    const user = auth.currentUser
    if (!user?.email) return
    setSaving(true)
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, form.current))
      await updatePassword(user, form.next)
      setForm(empty)
      setMessage({ ok: true, text: 'Mot de passe changé ✓ Utilise-le à ta prochaine connexion.' })
    } catch (err) {
      const code = (err as { code?: string }).code
      const wrongCurrent = code === 'auth/invalid-credential' || code === 'auth/wrong-password'
      setMessage({
        ok: false,
        text: wrongCurrent ? 'Mot de passe actuel incorrect.' : firebaseErrorMessage(err),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <h2 className="mb-1 text-sm font-semibold text-gray-900">Mon mot de passe</h2>
      <p className="mb-4 text-xs text-gray-500">Change le mot de passe de ton propre compte.</p>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="pw-current">Mot de passe actuel</Label>
          <Input
            id="pw-current"
            type="password"
            autoComplete="current-password"
            required
            value={form.current}
            onChange={(e) => setForm({ ...form, current: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="pw-next">Nouveau mot de passe</Label>
          <Input
            id="pw-next"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.next}
            onChange={(e) => setForm({ ...form, next: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="pw-confirm">Confirmer le nouveau</Label>
          <Input
            id="pw-confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
        </div>
        {message && (
          <p className={`text-sm sm:col-span-3 ${message.ok ? 'text-green-600' : 'text-red-600'}`}>
            {message.text}
          </p>
        )}
        <div className="sm:col-span-3">
          <Button type="submit" disabled={saving || !online}>
            {saving ? 'Modification…' : 'Changer mon mot de passe'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
