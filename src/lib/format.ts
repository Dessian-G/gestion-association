// Dates au format ISO local (YYYY-MM-DD / YYYY-MM) — toISOString() est en UTC et
// donnerait la date de la veille le soir aux USA.
function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function currentYear(): string {
  return String(new Date().getFullYear())
}

// Libellé court affiché à l'écran : « CFA » pour le franc CFA (XOF/XAF), sinon le code ISO.
export function currencyLabel(currency: string): string {
  return currency === 'XOF' || currency === 'XAF' ? 'CFA' : currency
}

export function formatMoney(amount: number, currency: string): string {
  if (currency === 'XOF' || currency === 'XAF') {
    return `${Math.round(amount || 0).toLocaleString('fr-FR')} CFA`
  }
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'XOF' ? 0 : 2,
    }).format(amount || 0)
  } catch {
    // Code devise inconnu d'Intl : on affiche le nombre + le code tel quel.
    return `${(amount || 0).toLocaleString('fr-FR')} ${currency}`
  }
}

export function formatDate(iso: string): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
