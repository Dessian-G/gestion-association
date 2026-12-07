import { useState } from 'react'
import { useMembers } from '../hooks/useMembers'
import { useBrand } from '../contexts/BrandContext'
import { displayPhone } from '../lib/countries'
import { normalizePhone } from '../lib/whatsapp'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { MemberAvatar } from '../components/MemberAvatar'

// Liste des membres actifs en lecture seule (vue des membres).
export function Annuaire() {
  const brand = useBrand()
  const { data: members, loading } = useMembers()
  const [search, setSearch] = useState('')

  const list = members
    .filter((m) => m.statut === 'actif')
    .filter((m) => `${m.prenom} ${m.nom}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`))

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Les membres</h1>
      <Input placeholder="Rechercher un membre…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Card>
        {loading ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : list.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun membre trouvé.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {list.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <MemberAvatar member={m} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">
                    {m.prenom} {m.nom}
                  </p>
                  <p className="text-xs text-gray-500">{displayPhone(m.telephone, brand.defaultCountryCode)}</p>
                </div>
                {m.telephone && (
                  <a
                    href={`https://wa.me/${normalizePhone(m.telephone, brand.defaultCountryCode)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-gray-200 px-3 py-1 text-xs font-medium text-primary hover:bg-gray-50"
                  >
                    WhatsApp
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
