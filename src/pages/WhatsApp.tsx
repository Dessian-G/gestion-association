import { useMemo, useState } from 'react'
import { useMembers } from '../hooks/useMembers'
import { buildBulkWhatsAppLinks } from '../lib/whatsapp'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Label, Textarea } from '../components/ui/Input'

export function WhatsApp() {
  const { data: members } = useMembers()
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [generated, setGenerated] = useState<Array<{ id: string; nom: string; lien: string }> | null>(
    null,
  )
  const [sequentialIndex, setSequentialIndex] = useState(0)

  const withPhone = useMemo(() => members.filter((m) => m.telephone), [members])

  function toggleAll() {
    if (selected.size === withPhone.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(withPhone.map((m) => m.id)))
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  function handleGenerate() {
    const recipients = withPhone
      .filter((m) => selected.has(m.id))
      .map((m) => ({ id: m.id, nom: `${m.prenom} ${m.nom}`, telephone: m.telephone }))
    setGenerated(buildBulkWhatsAppLinks(recipients, message))
    setSequentialIndex(0)
  }

  function openNext() {
    if (!generated || sequentialIndex >= generated.length) return
    window.open(generated[sequentialIndex].lien, '_blank')
    setSequentialIndex((i) => i + 1)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">WhatsApp — envoi en bloc</h1>

      <Card>
        <Label>Message</Label>
        <Textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Rédige le message à envoyer aux membres sélectionnés…"
        />
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">
            Destinataires ({selected.size}/{withPhone.length})
          </h2>
          <button className="text-sm text-primary hover:underline" onClick={toggleAll}>
            {selected.size === withPhone.length ? 'Tout désélectionner' : 'Tout sélectionner'}
          </button>
        </div>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {withPhone.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.has(m.id)}
                onChange={() => toggleOne(m.id)}
              />
              {m.prenom} {m.nom} — {m.telephone}
            </label>
          ))}
          {withPhone.length === 0 && (
            <p className="text-sm text-gray-500">Aucun membre avec un numéro de téléphone.</p>
          )}
        </div>
        <Button
          className="mt-4"
          disabled={selected.size === 0 || !message.trim()}
          onClick={handleGenerate}
        >
          Générer les liens WhatsApp
        </Button>
      </Card>

      {generated && generated.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-gray-900">
            Ouverture séquentielle assistée ({sequentialIndex}/{generated.length})
          </h2>
          <p className="mb-3 text-sm text-gray-500">
            Clique sur "Ouvrir le suivant" — chaque clic ouvre WhatsApp pour un destinataire, un onglet à la
            fois (limite imposée par le navigateur, pas par nous).
          </p>
          <Button onClick={openNext} disabled={sequentialIndex >= generated.length}>
            {sequentialIndex >= generated.length ? 'Terminé' : 'Ouvrir le suivant'}
          </Button>

          <h3 className="mt-6 mb-2 text-sm font-semibold text-gray-900">
            Ou liste des liens (clic un par un)
          </h3>
          <ul className="space-y-1 text-sm">
            {generated.map((g, i) => (
              <li key={g.id} className="flex items-center gap-2">
                <span className={i < sequentialIndex ? 'text-gray-400 line-through' : 'text-gray-700'}>
                  {g.nom}
                </span>
                <a
                  href={g.lien}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Ouvrir
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
