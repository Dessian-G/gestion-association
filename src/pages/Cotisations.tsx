import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useCotisations } from '../hooks/useCotisations'
import { useMembers } from '../hooks/useMembers'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { useOnline } from '../hooks/useOnline'
import { useCaisseSync } from '../hooks/useCaisse'
import { currencyLabel, formatMoney, today, currentMonth } from '../lib/format'
import type { Cotisation, CotisationStatut, CotisationType, Member } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

const typeLabels: Record<CotisationType, string> = {
  mensuelle: 'Mensuelle',
  annuelle: 'Annuelle',
  evenement: 'Événementielle',
}

const statutLabels: Record<CotisationStatut, string> = {
  paye: 'Payé',
  partiel: 'Partiel',
  impaye: 'Impayé',
}

function makeEmptyForm() {
  return {
    memberId: '',
    type: 'mensuelle' as CotisationType,
    periode: currentMonth(),
    montant: '',
    methode: '',
    statut: 'paye' as CotisationStatut,
    montantPaye: '',
    datePaiement: today(),
    note: '',
  }
}

type FormState = ReturnType<typeof makeEmptyForm>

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

// Montant réellement encaissé selon le statut : 0 si impayé, le montant dû si payé,
// la saisie du trésorier si partiel.
function computeMontantPaye(form: FormState): number {
  const montant = Number(form.montant) || 0
  if (form.statut === 'impaye') return 0
  if (form.statut === 'paye') return form.montantPaye ? Number(form.montantPaye) : montant
  return Math.min(Number(form.montantPaye) || 0, montant)
}

function memberName(m: Member | undefined, fallback: string) {
  return m ? `${m.prenom} ${m.nom}` : fallback
}

export function Cotisations() {
  const brand = useBrand()
  const { profile } = useAuth()
  const online = useOnline()
  const { data: cotisations, loading } = useCotisations()
  const { data: members } = useMembers()
  useCaisseSync(cotisations, loading, brand.currency, true)

  const [form, setForm] = useState<FormState>(makeEmptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [filterPeriode, setFilterPeriode] = useState(currentMonth())
  const [filterType, setFilterType] = useState<'' | CotisationType>('')

  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const sortedMembers = useMemo(
    () => [...members].sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`)),
    [members],
  )
  const periodes = useMemo(
    () => Array.from(new Set(cotisations.map((c) => c.periode))).sort().reverse(),
    [cotisations],
  )

  const filtered = useMemo(
    () =>
      cotisations
        .filter((c) => (!filterPeriode || c.periode === filterPeriode) && (!filterType || c.type === filterType))
        .sort((a, b) => (b.datePaiement ?? '').localeCompare(a.datePaiement ?? '')),
    [cotisations, filterPeriode, filterType],
  )

  const totalEncaisse = filtered.reduce((sum, c) => sum + (c.montantPaye || 0), 0)
  const totalDu = filtered.reduce((sum, c) => sum + (c.montant || 0), 0)
  const membresActifs = members.filter((m) => m.statut === 'actif')
  const aJourIds = new Set(filtered.filter((c) => c.statut === 'paye').map((c) => c.memberId))
  const membresAJour = membresActifs.filter((m) => aJourIds.has(m.id))
  const membresEnRetard = membresActifs.filter((m) => !aJourIds.has(m.id))
  const tauxRecouvrement = membresActifs.length
    ? Math.round((membresAJour.length / membresActifs.length) * 100)
    : 0

  function resetForm() {
    setForm(makeEmptyForm())
    setEditingId(null)
    setFormError(null)
  }

  function startEdit(c: Cotisation) {
    setEditingId(c.id)
    setFormError(null)
    setForm({
      memberId: c.memberId,
      type: c.type,
      periode: c.periode,
      montant: String(c.montant),
      methode: c.methode,
      statut: c.statut,
      montantPaye: String(c.montantPaye),
      datePaiement: c.datePaiement ?? today(),
      note: c.note ?? '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    const payload = {
      memberId: form.memberId,
      type: form.type,
      periode: form.periode.trim(),
      montant: Number(form.montant),
      devise: brand.currency,
      methode: form.statut === 'impaye' ? '' : form.methode || brand.paymentMethods[0] || '',
      statut: form.statut,
      montantPaye: computeMontantPaye(form),
      datePaiement: form.statut === 'impaye' ? '' : form.datePaiement,
      note: form.note.trim(),
      enregistrePar: profile?.uid ?? '',
    }
    try {
      if (editingId) await updateDoc(doc(db, 'cotisations', editingId), payload)
      else await addDoc(collection(db, 'cotisations'), payload)
      resetForm()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.")
    } finally {
      setSaving(false)
    }
  }

  async function markPaid(c: Cotisation) {
    const methode = c.methode || brand.paymentMethods[0] || ''
    if (!confirm(`Confirmer la réception de ${formatMoney(c.montant, c.devise)} (${methode}) ?`)) return
    await updateDoc(doc(db, 'cotisations', c.id), {
      statut: 'paye',
      montantPaye: c.montant,
      methode,
      datePaiement: today(),
      enregistrePar: profile?.uid ?? '',
    })
  }

  async function handleDelete(c: Cotisation) {
    const nom = memberName(membersById.get(c.memberId), 'ce membre')
    if (!confirm(`Supprimer la cotisation ${c.periode} de ${nom} ?`)) return
    await deleteDoc(doc(db, 'cotisations', c.id))
    if (editingId === c.id) resetForm()
  }

  function handleExport() {
    const rows = filtered.map((c) => ({
      membre: memberName(membersById.get(c.memberId), c.memberId),
      type: typeLabels[c.type] ?? c.type,
      periode: c.periode,
      montant: c.montant,
      montantPaye: c.montantPaye,
      devise: c.devise,
      methode: c.methode,
      statut: statutLabels[c.statut] ?? c.statut,
      datePaiement: c.datePaiement ?? '',
      note: c.note ?? '',
    }))
    downloadCsv(`cotisations-${filterPeriode || 'toutes'}.csv`, toCsv(rows))
  }

  const showMontantPaye = form.statut === 'partiel'
  const showPaymentFields = form.statut !== 'impaye'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Cotisations</h1>

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-gray-900">
          {editingId ? 'Modifier la cotisation' : 'Enregistrer une cotisation'}
        </h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="c-membre">Membre</Label>
            <Select
              id="c-membre"
              required
              value={form.memberId}
              onChange={(e) => setForm({ ...form, memberId: e.target.value })}
            >
              <option value="">Choisir…</option>
              {sortedMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.prenom} {m.nom}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="c-type">Type</Label>
            <Select
              id="c-type"
              value={form.type}
              onChange={(e) => {
                const type = e.target.value as CotisationType
                const periode =
                  type === 'annuelle' ? String(new Date().getFullYear()) : type === 'mensuelle' ? currentMonth() : ''
                setForm({ ...form, type, periode })
              }}
            >
              {Object.entries(typeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="c-periode">Période (ex : 2026-07, 2026, AG-2026)</Label>
            <Input
              id="c-periode"
              required
              value={form.periode}
              onChange={(e) => setForm({ ...form, periode: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="c-montant">Montant ({currencyLabel(brand.currency)})</Label>
            <Input
              id="c-montant"
              type="number"
              inputMode="decimal"
              min="0"
              step={brand.currency === "XOF" ? "1" : "0.01"}
              required
              value={form.montant}
              onChange={(e) => setForm({ ...form, montant: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="c-statut">Statut</Label>
            <Select
              id="c-statut"
              value={form.statut}
              onChange={(e) => setForm({ ...form, statut: e.target.value as CotisationStatut })}
            >
              {Object.entries(statutLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          {showMontantPaye && (
            <div>
              <Label htmlFor="c-paye">Montant reçu ({currencyLabel(brand.currency)})</Label>
              <Input
                id="c-paye"
                type="number"
                inputMode="decimal"
                min="0"
                step={brand.currency === "XOF" ? "1" : "0.01"}
                required
                value={form.montantPaye}
                onChange={(e) => setForm({ ...form, montantPaye: e.target.value })}
              />
            </div>
          )}
          {showPaymentFields && (
            <>
              <div>
                <Label htmlFor="c-methode">Méthode</Label>
                <Select
                  id="c-methode"
                  value={form.methode || brand.paymentMethods[0] || ''}
                  onChange={(e) => setForm({ ...form, methode: e.target.value })}
                >
                  {form.methode && !brand.paymentMethods.includes(form.methode) && (
                    <option value={form.methode}>{form.methode}</option>
                  )}
                  {brand.paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="c-date">Date de réception</Label>
                <Input
                  id="c-date"
                  type="date"
                  required
                  value={form.datePaiement}
                  onChange={(e) => setForm({ ...form, datePaiement: e.target.value })}
                />
              </div>
            </>
          )}
          <div className="sm:col-span-3">
            <Label htmlFor="c-note">Note / référence (ex : n° de transaction Wave)</Label>
            <Input id="c-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          {formError && <p className="text-sm text-red-600 sm:col-span-3">{formError}</p>}
          <div className="flex gap-2 sm:col-span-3">
            <Button type="submit" disabled={saving || !online}>
              {saving ? 'Enregistrement…' : editingId ? 'Mettre à jour' : 'Enregistrer'}
            </Button>
            {editingId && (
              <Button type="button" variant="ghost" onClick={resetForm}>
                Annuler
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-sm font-semibold text-gray-900">Point des cotisations</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="f-periode">Période</Label>
              <Input
                id="f-periode"
                list="periodes"
                placeholder="Toutes"
                value={filterPeriode}
                onChange={(e) => setFilterPeriode(e.target.value)}
              />
              <datalist id="periodes">
                {periodes.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="f-type">Type</Label>
              <Select
                id="f-type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as '' | CotisationType)}
              >
                <option value="">Tous</option>
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="button" variant="ghost" onClick={handleExport} disabled={filtered.length === 0}>
              Export CSV
            </Button>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Total encaissé</p>
            <p className="text-2xl font-semibold text-gray-900">{formatMoney(totalEncaisse, brand.currency)}</p>
            {totalDu > totalEncaisse && (
              <p className="text-xs text-gray-500">
                Reste à percevoir : {formatMoney(totalDu - totalEncaisse, brand.currency)}
              </p>
            )}
          </div>
          <div>
            <p className="text-sm text-gray-500">Membres actifs à jour</p>
            <p className="text-2xl font-semibold text-gray-900">
              {membresAJour.length} / {membresActifs.length}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Taux de recouvrement</p>
            <p className="text-2xl font-semibold text-gray-900">{tauxRecouvrement} %</p>
          </div>
        </div>

        {filterPeriode && membresActifs.length > 0 && (
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <details className="rounded-lg border border-gray-200 p-3" open={membresEnRetard.length > 0}>
              <summary className="cursor-pointer text-sm font-medium text-red-700">
                En retard ({membresEnRetard.length})
              </summary>
              <ul className="mt-2 space-y-1 text-sm text-gray-700">
                {membresEnRetard.map((m) => (
                  <li key={m.id}>
                    {m.prenom} {m.nom}
                  </li>
                ))}
              </ul>
            </details>
            <details className="rounded-lg border border-gray-200 p-3">
              <summary className="cursor-pointer text-sm font-medium text-green-700">
                À jour ({membresAJour.length})
              </summary>
              <ul className="mt-2 space-y-1 text-sm text-gray-700">
                {membresAJour.map((m) => (
                  <li key={m.id}>
                    {m.prenom} {m.nom}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}

        {loading ? (
          <p className="text-sm text-gray-500">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune cotisation pour ces filtres.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Membre</th>
                  <th className="py-2 pr-4">Période</th>
                  <th className="py-2 pr-4">Montant</th>
                  <th className="py-2 pr-4">Méthode</th>
                  <th className="py-2 pr-4">Statut</th>
                  <th className="py-2 pr-4"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-medium text-gray-900">
                      {memberName(membersById.get(c.memberId), 'Membre supprimé')}
                    </td>
                    <td className="py-2 pr-4 text-gray-600">{c.periode}</td>
                    <td className="py-2 pr-4 text-gray-600">
                      {c.statut === 'paye'
                        ? formatMoney(c.montantPaye, c.devise)
                        : `${formatMoney(c.montantPaye, c.devise)} / ${formatMoney(c.montant, c.devise)}`}
                    </td>
                    <td className="py-2 pr-4 text-gray-600">{c.methode || '—'}</td>
                    <td className="py-2 pr-4">
                      <Badge tone={c.statut === 'paye' ? 'green' : c.statut === 'partiel' ? 'yellow' : 'red'}>
                        {statutLabels[c.statut] ?? c.statut}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">
                      {c.statut !== 'paye' && (
                        <button
                          className="text-green-700 hover:underline disabled:opacity-50"
                          disabled={!online}
                          onClick={() => markPaid(c)}
                        >
                          Marquer payé
                        </button>
                      )}
                      <button className="ml-3 text-primary hover:underline" onClick={() => startEdit(c)}>
                        Modifier
                      </button>
                      <button
                        className="ml-3 text-red-600 hover:underline disabled:opacity-50"
                        disabled={!online}
                        onClick={() => handleDelete(c)}
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
