import { useMemo, useState } from 'react'
import { useMembers } from '../hooks/useMembers'
import { useCotisations } from '../hooks/useCotisations'
import { buildWhatsAppLink } from '../lib/whatsapp'
import { displayPhone } from '../lib/countries'
import { useBrand } from '../contexts/BrandContext'
import { currentMonth, currentYear, formatMoney } from '../lib/format'
import { personaliserMessage, resteDuParMembre } from '../lib/cotisations'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Label, Textarea } from '../components/ui/Input'

export function WhatsApp() {
  const brand = useBrand()
  const { data: members } = useMembers()
  const { data: cotisations } = useCotisations()
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [generated, setGenerated] = useState<Array<{ id: string; nom: string; lien: string }> | null>(
    null,
  )
  const [sequentialIndex, setSequentialIndex] = useState(0)

  const withPhone = useMemo(
    () =>
      members
        .filter((m) => m.telephone)
        .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`)),
    [members],
  )

  // Reste à payer cumulé de chaque membre, pour {reste} dans le message.
  const restes = useMemo(() => resteDuParMembre(cotisations), [cotisations])

  // Membres actifs sans cotisation payée pour le mois ou l'année en cours (relances).
  const enRetardIds = useMemo(() => {
    const month = currentMonth()
    const year = currentYear()
    const aJour = new Set(
      cotisations
        .filter((c) => c.statut === 'paye' && (c.periode === month || c.periode === year))
        .map((c) => c.memberId),
    )
    return withPhone.filter((m) => m.statut === 'actif' && !aJour.has(m.id)).map((m) => m.id)
  }, [cotisations, withPhone])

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

  function selectOnly(ids: string[]) {
    setSelected(new Set(ids))
  }

  function handleGenerate() {
    // {prenom}, {nom} et {reste} dans le message sont remplacés pour chaque destinataire.
    const links = withPhone
      .filter((m) => selected.has(m.id))
      .map((m) => ({
        id: m.id,
        nom: `${m.prenom} ${m.nom}`,
        lien: buildWhatsAppLink(
          m.telephone,
          personaliserMessage(message, m, formatMoney(restes.get(m.id) ?? 0, brand.currency)),
          brand.defaultCountryCode,
        ),
      }))
    setGenerated(links)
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
          placeholder="Bonjour {prenom}, …"
        />
        <p className="mt-1 text-xs text-gray-500">
          Astuce : {'{prenom}'} et {'{nom}'} sont remplacés par le nom du destinataire, {'{reste}'} par ce
          qu'il lui reste à payer sur ses cotisations enregistrées.
        </p>
        <button
          type="button"
          className="mt-2 text-xs text-primary hover:underline"
          onClick={() =>
            setMessage(
              `Bonjour {prenom}, petit rappel de ${brand.associationName} : il te reste {reste} à régler sur tes cotisations. Merci d'avance !`,
            )
          }
        >
          Utiliser le modèle de relance
        </button>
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
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <button
            className="rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-50"
            onClick={() => selectOnly(withPhone.filter((m) => m.statut === 'actif').map((m) => m.id))}
          >
            Membres actifs
          </button>
          <button
            className="rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-50"
            onClick={() => selectOnly(enRetardIds)}
          >
            En retard de cotisation ({enRetardIds.length})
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
              {m.prenom} {m.nom} — {displayPhone(m.telephone, brand.defaultCountryCode)}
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
          Préparer les messages
        </Button>
      </Card>

      {generated && generated.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-gray-900">
            Ouverture séquentielle assistée ({sequentialIndex}/{generated.length})
          </h2>
          <p className="mb-3 text-sm text-gray-500">
            Clique sur "Ouvrir le suivant" — chaque clic ouvre WhatsApp pour un destinataire, un onglet à la
            fois (le navigateur bloque l'ouverture de plusieurs fenêtres d'un coup).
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
