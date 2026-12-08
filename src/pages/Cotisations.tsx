import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useCotisations } from '../hooks/useCotisations'
import { useMembers } from '../hooks/useMembers'
import { useAuth } from '../contexts/AuthContext'
import { useBrand } from '../contexts/BrandContext'
import { useOnline } from '../hooks/useOnline'
import { useCaisseSync } from '../hooks/useCaisse'
import { useCollection } from '../hooks/useCollection'
import { currencyLabel, formatDate, formatMoney, today, currentMonth } from '../lib/format'
import {
  computeMontantPaye,
  filtrerCotisations,
  membresSansCotisation,
  pointCotisations,
  resteDuParMembre,
  statutLabels,
  toCsv,
  typeLabels,
} from '../lib/cotisations'
import type { Cotisation, CotisationStatut, CotisationType, Member, UserDoc } from '../types'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input, Label, Select } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'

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

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function periodeParDefaut(type: CotisationType) {
  return type === 'annuelle' ? String(new Date().getFullYear()) : type === 'mensuelle' ? currentMonth() : ''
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
  const { data: users } = useCollection<UserDoc & { id: string }>('users')
  useCaisseSync(cotisations, loading, brand.currency, true)

  const [form, setForm] = useState<FormState>(makeEmptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [filterPeriode, setFilterPeriode] = useState(currentMonth())
  const [filterType, setFilterType] = useState<'' | CotisationType>('')
  const [appel, setAppel] = useState({ type: 'mensuelle' as CotisationType, periode: currentMonth(), montant: '' })
  const [appelBusy, setAppelBusy] = useState(false)
  const [appelMsg, setAppelMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members])
  const userNames = useMemo(() => new Map(users.map((u) => [u.id, u.nom])), [users])
  const sortedMembers = useMemo(
    () => [...members].sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`)),
    [members],
  )
  const periodes = useMemo(
    () => Array.from(new Set(cotisations.map((c) => c.periode))).sort().reverse(),
    [cotisations],
  )

  const filtered = useMemo(
    () => filtrerCotisations(cotisations, { periode: filterPeriode, type: filterType }),
    [cotisations, filterPeriode, filterType],
  )
  const { totalEncaisse, totalDu, membresActifs, membresAJour, membresEnRetard, tauxRecouvrement } = useMemo(
    () => pointCotisations(filtered, members),
    [filtered, members],
  )
  const resteParMembre = useMemo(() => resteDuParMembre(filtered), [filtered])
  const aAppeler = useMemo(
    () => (appel.periode.trim() ? membresSansCotisation(members, cotisations, appel.type, appel.periode) : []),
    [members, cotisations, appel.type, appel.periode],
  )

  function enregistreParNom(uid: string) {
    if (!uid) return '—'
    return userNames.get(uid) ?? '—'
  }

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
      montantPaye: computeMontantPaye(form.statut, Number(form.montant), Number(form.montantPaye) || undefined),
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

  async function handleAppel(e: FormEvent) {
    e.preventDefault()
    const montant = Number(appel.montant)
    const periode = appel.periode.trim()
    if (!periode || !(montant > 0) || aAppeler.length === 0) return
    const libelle = `${typeLabels[appel.type].toLowerCase()} ${periode}`
    if (
      !confirm(
        `Créer la cotisation ${libelle} de ${formatMoney(montant, brand.currency)} (impayée) pour ${aAppeler.length} membre(s) ?`,
      )
    )
      return
    setAppelBusy(true)
    setAppelMsg(null)
    try {
      // Un lot Firestore accepte 500 écritures au maximum.
      for (let i = 0; i < aAppeler.length; i += 400) {
        const batch = writeBatch(db)
        for (const m of aAppeler.slice(i, i + 400)) {
          batch.set(doc(collection(db, 'cotisations')), {
            memberId: m.id,
            type: appel.type,
            periode,
            montant,
            devise: brand.currency,
            methode: '',
            statut: 'impaye',
            montantPaye: 0,
            datePaiement: '',
            note: 'Appel de cotisations',
            enregistrePar: profile?.uid ?? '',
          })
        }
        await batch.commit()
      }
      setAppelMsg({ ok: true, text: `${aAppeler.length} cotisation(s) ${libelle} créée(s), en attente de paiement.` })
      setFilterPeriode(periode)
      setFilterType(appel.type)
    } catch (err) {
      setAppelMsg({ ok: false, text: err instanceof Error ? err.message : "Erreur lors de l'appel de cotisations." })
    } finally {
      setAppelBusy(false)
    }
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
      enregistrePar: enregistreParNom(c.enregistrePar),
    }))
    downloadCsv(`cotisations-${filterPeriode || 'toutes'}.csv`, toCsv(rows))
  }

  const showMontantPaye = form.statut === 'partiel'
  const showPaymentFields = form.statut !== 'impaye'

  return (
    <div className="space-y-6">
      <h1 className="no-print text-xl font-semibold text-gray-900">Cotisations</h1>

      <Card className="no-print">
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
                setForm({ ...form, type, periode: periodeParDefaut(type) })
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

      <Card className="no-print">
        <h2 className="text-sm font-semibold text-gray-900">Appel de cotisations</h2>
        <p className="mb-4 text-sm text-gray-500">
          Crée en une fois la cotisation (impayée) de tous les membres actifs pour une période. Les membres
          qui ont déjà une cotisation de ce type pour cette période sont ignorés : pas de doublon.
        </p>
        <form onSubmit={handleAppel} className="grid grid-cols-1 gap-4 sm:grid-cols-4 sm:items-end">
          <div>
            <Label htmlFor="a-type">Type</Label>
            <Select
              id="a-type"
              value={appel.type}
              onChange={(e) => {
                const type = e.target.value as CotisationType
                setAppel({ ...appel, type, periode: periodeParDefaut(type) })
                setAppelMsg(null)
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
            <Label htmlFor="a-periode">Période</Label>
            <Input
              id="a-periode"
              required
              value={appel.periode}
              onChange={(e) => {
                setAppel({ ...appel, periode: e.target.value })
                setAppelMsg(null)
              }}
            />
          </div>
          <div>
            <Label htmlFor="a-montant">Montant par membre ({currencyLabel(brand.currency)})</Label>
            <Input
              id="a-montant"
              type="number"
              inputMode="decimal"
              min="1"
              step={brand.currency === 'XOF' ? '1' : '0.01'}
              required
              value={appel.montant}
              onChange={(e) => setAppel({ ...appel, montant: e.target.value })}
            />
          </div>
          <Button type="submit" disabled={appelBusy || !online || aAppeler.length === 0}>
            {appelBusy ? 'Création…' : `Lancer l'appel (${aAppeler.length})`}
          </Button>
        </form>
        <p className="mt-2 text-xs text-gray-500">
          {appel.periode.trim()
            ? aAppeler.length === 0
              ? 'Tous les membres actifs ont déjà cette cotisation.'
              : `${aAppeler.length} membre(s) actif(s) concerné(s).`
            : 'Indique une période.'}
        </p>
        {appelMsg && (
          <p className={`mt-2 text-sm ${appelMsg.ok ? 'text-green-700' : 'text-red-600'}`}>{appelMsg.text}</p>
        )}
      </Card>

      <Card>
        <div className="print-only mb-4">
          <p className="text-lg font-semibold text-gray-900">{brand.associationName}</p>
          <p className="text-sm text-gray-700">
            Bilan des cotisations — {filterPeriode ? `période ${filterPeriode}` : 'toutes périodes'}
            {filterType ? ` — ${typeLabels[filterType]}` : ''}
          </p>
          <p className="text-xs text-gray-500">Édité le {formatDate(today())}</p>
        </div>
        <div className="no-print mb-4 flex flex-wrap items-end justify-between gap-4">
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
            <Button type="button" variant="ghost" onClick={() => window.print()}>
              Imprimer le bilan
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
                {membresEnRetard.map((m) => {
                  const reste = resteParMembre.get(m.id)
                  return (
                    <li key={m.id} className="flex justify-between gap-2">
                      <span>
                        {m.prenom} {m.nom}
                      </span>
                      <span className="text-gray-500">
                        {reste ? `reste ${formatMoney(reste, brand.currency)}` : 'rien enregistré'}
                      </span>
                    </li>
                  )
                })}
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
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500">
                  <th className="py-2 pr-4">Membre</th>
                  <th className="py-2 pr-4">Période</th>
                  <th className="py-2 pr-4">Montant</th>
                  <th className="py-2 pr-4">Méthode</th>
                  <th className="py-2 pr-4">Statut</th>
                  <th className="py-2 pr-4">Enregistré par</th>
                  <th className="no-print py-2 pr-4"></th>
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
                    <td className="py-2 pr-4 text-gray-600">{enregistreParNom(c.enregistrePar)}</td>
                    <td className="no-print whitespace-nowrap py-2 pr-4 text-right">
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
