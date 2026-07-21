import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useCotisations } from '../hooks/useCotisations'
import { useMembers } from '../hooks/useMembers'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import type { CotisationStatut, CotisationType } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

const emptyForm = {
  memberId: '',
  type: 'mensuelle' as CotisationType,
  periode: new Date().toISOString().slice(0, 7),
  montant: '',
  methode: '',
  statut: 'paye' as CotisationStatut,
  montantPaye: '',
  note: '',
}

function toCsv(rows: Array<Record<string, string | number>>): string {
  if (rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const lines = [headers.join(',')]
  for (const row of rows) {
    lines.push(headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','))
  }
  return lines.join('\n')
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function Cotisations() {
  const brand = useBrand()
  const { profile } = useAuth()
  const { data: cotisations, loading } = useCotisations()
  const { data: members } = useMembers()

  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [filterPeriode, setFilterPeriode] = useState('')
  const [filterType, setFilterType] = useState<'' | CotisationType>('')

  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])

  const filtered = cotisations.filter((c) => {
    if (filterPeriode && c.periode !== filterPeriode) return false
    if (filterType && c.type !== filterType) return false
    return true
  })

  const totalEncaisse = filtered.reduce((sum, c) => sum + (c.montantPaye || 0), 0)
  const membresAJourIds = new Set(filtered.filter((c) => c.statut === 'paye').map((c) => c.memberId))
  const membresActifs = members.filter((m) => m.statut === 'actif')
  const tauxRecouvrement = membresActifs.length
    ? Math.round((membresAJourIds.size / membresActifs.length) * 100)
    : 0

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await addDoc(collection(db, 'cotisations'), {
        memberId: form.memberId,
        type: form.type,
        periode: form.periode,
        montant: Number(form.montant),
        devise: brand.currency,
        methode: form.methode || brand.paymentMethods[0],
        statut: form.statut,
        montantPaye: Number(form.montantPaye || form.montant),
        datePaiement: new Date().toISOString().slice(0, 10),
        note: form.note,
        enregistrePar: profile?.uid ?? '',
      })
      setForm(emptyForm)
    } finally {
      setSaving(false)
    }
  }

  function handleExport() {
    const rows = filtered.map((c) => {
      const member = membersById.get(c.memberId)
      return {
        membre: member ? `${member.prenom} ${member.nom}` : c.memberId,
        type: c.type,
        periode: c.periode,
        montant: c.montant,
        devise: c.devise,
        methode: c.methode,
        statut: c.statut,
        montantPaye: c.montantPaye,
        datePaiement: c.datePaiement ?? '',
      }
    })
    downloadCsv(`cotisations-${filterPeriode || 'toutes'}.csv`, toCsv(rows))
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Cotisations</h1>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Enregistrer une cotisation</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <Label>Membre</Label>
            <Select
              required
              value={form.memberId}
              onChange={(e) => setForm({ ...form, memberId: e.target.value })}
            >
              <option value="">Choisir…</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.prenom} {m.nom}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Type</Label>
            <Select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as CotisationType })}
            >
              <option value="mensuelle">Mensuelle</option>
              <option value="annuelle">Annuelle</option>
              <option value="evenement">Événementielle</option>
            </Select>
          </div>
          <div>
            <Label>Période (ex: 2026-07, 2026, AG-2026)</Label>
            <Input
              required
              value={form.periode}
              onChange={(e) => setForm({ ...form, periode: e.target.value })}
            />
          </div>
          <div>
            <Label>Montant ({brand.currency})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.montant}
              onChange={(e) => setForm({ ...form, montant: e.target.value })}
            />
          </div>
          <div>
            <Label>Montant payé (si différent)</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder={form.montant}
              value={form.montantPaye}
              onChange={(e) => setForm({ ...form, montantPaye: e.target.value })}
            />
          </div>
          <div>
            <Label>Méthode</Label>
            <Select
              value={form.methode}
              onChange={(e) => setForm({ ...form, methode: e.target.value })}
            >
              <option value="">Choisir…</option>
              {brand.paymentMethods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Statut</Label>
            <Select
              value={form.statut}
              onChange={(e) => setForm({ ...form, statut: e.target.value as CotisationStatut })}
            >
              <option value="paye">Payé</option>
              <option value="partiel">Partiel</option>
              <option value="impaye">Impayé</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Note / référence</Label>
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-sm font-semibold text-gray-900">Point des cotisations</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label>Période</Label>
              <Input
                placeholder="ex: 2026-07"
                value={filterPeriode}
                onChange={(e) => setFilterPeriode(e.target.value)}
              />
            </div>
            <div>
              <Label>Type</Label>
              <Select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as '' | CotisationType)}
              >
                <option value="">Tous</option>
                <option value="mensuelle">Mensuelle</option>
                <option value="annuelle">Annuelle</option>
                <option value="evenement">Événementielle</option>
              </Select>
            </div>
            <Button type="button" variant="ghost" onClick={handleExport}>
              Export CSV
            </Button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Total encaissé</p>
            <p className="text-2xl font-semibold text-gray-900">
              {totalEncaisse.toLocaleString()} {brand.currency}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Membres à jour</p>
            <p className="text-2xl font-semibold text-gray-900">
              {membresAJourIds.size} / {membresActifs.length}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Taux de recouvrement</p>
            <p className="text-2xl font-semibold text-gray-900">{tauxRecouvrement}%</p>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune cotisation pour ces filtres.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-4">Membre</th>
                <th className="py-2 pr-4">Période</th>
                <th className="py-2 pr-4">Montant</th>
                <th className="py-2 pr-4">Statut</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const member = membersById.get(c.memberId)
                return (
                  <tr key={c.id} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-medium text-gray-900">
                      {member ? `${member.prenom} ${member.nom}` : c.memberId}
                    </td>
                    <td className="py-2 pr-4 text-gray-600">{c.periode}</td>
                    <td className="py-2 pr-4 text-gray-600">
                      {c.montantPaye} / {c.montant} {c.devise}
                    </td>
                    <td className="py-2 pr-4">
                      <Badge
                        tone={c.statut === 'paye' ? 'green' : c.statut === 'partiel' ? 'yellow' : 'red'}
                      >
                        {c.statut}
                      </Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}
