// Pays proposés dans la fiche membre (indicatif + règle du 0 initial).
// keepZero : le 0 fait partie du numéro (Côte d'Ivoire : +225 07…). Ailleurs, le 0 de la
// numérotation nationale tombe à l'international (France : 06… → +33 6…).
export interface Country {
  code: string
  name: string
  flag: string
  keepZero?: boolean
}

export const countries: Country[] = [
  { code: '225', name: "Côte d'Ivoire", flag: '🇨🇮', keepZero: true },
  { code: '33', name: 'France', flag: '🇫🇷' },
  { code: '1', name: 'USA / Canada', flag: '🇺🇸' },
  { code: '32', name: 'Belgique', flag: '🇧🇪' },
  { code: '41', name: 'Suisse', flag: '🇨🇭' },
  { code: '44', name: 'Royaume-Uni', flag: '🇬🇧' },
  { code: '49', name: 'Allemagne', flag: '🇩🇪' },
  { code: '39', name: 'Italie', flag: '🇮🇹', keepZero: true },
  { code: '34', name: 'Espagne', flag: '🇪🇸' },
  { code: '226', name: 'Burkina Faso', flag: '🇧🇫' },
  { code: '223', name: 'Mali', flag: '🇲🇱' },
  { code: '221', name: 'Sénégal', flag: '🇸🇳' },
  { code: '224', name: 'Guinée', flag: '🇬🇳' },
  { code: '233', name: 'Ghana', flag: '🇬🇭' },
  { code: '228', name: 'Togo', flag: '🇹🇬' },
  { code: '229', name: 'Bénin', flag: '🇧🇯' },
  { code: '227', name: 'Niger', flag: '🇳🇪' },
  { code: '231', name: 'Liberia', flag: '🇱🇷' },
  { code: '237', name: 'Cameroun', flag: '🇨🇲' },
  { code: '212', name: 'Maroc', flag: '🇲🇦' },
]

// Indicatifs triés du plus long au plus court pour reconnaître « 225 » avant « 2… ».
const byLength = [...countries].sort((a, b) => b.code.length - a.code.length)

export function findCountry(code: string): Country | undefined {
  return countries.find((c) => c.code === code)
}

/** Découpe un numéro international (« +33612345678 ») en indicatif connu + numéro local. */
export function splitPhone(stored: string, fallbackCode: string): { code: string; local: string } {
  const digits = stored.replace(/\D/g, '')
  if (!stored.trim().startsWith('+')) return { code: fallbackCode, local: stored.trim() }
  const country = byLength.find((c) => digits.startsWith(c.code))
  if (!country) return { code: '', local: `+${digits}` }
  return { code: country.code, local: digits.slice(country.code.length) }
}

/**
 * Construit le numéro international « +<indicatif><numéro> » à partir du pays choisi et du
 * numéro saisi. Si le numéro saisi commence déjà par « + » ou « 00 », il est pris tel quel.
 */
export function buildPhone(code: string, local: string): string {
  const trimmed = local.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (trimmed.startsWith('+')) return `+${digits}`
  if (digits.startsWith('00')) return `+${digits.slice(2)}`
  if (!code) return `+${digits}`
  const country = findCountry(code)
  const national = !country?.keepZero && digits.startsWith('0') ? digits.slice(1) : digits
  return `+${code}${national}`
}

/** Affichage lisible : « +225 07 07 12 34 56 », « +33 6 12 34 56 78 ». */
export function displayPhone(stored: string, fallbackCode: string): string {
  if (!stored.trim()) return ''
  const { code, local } = splitPhone(stored, fallbackCode)
  if (!code) return local
  const normalized = buildPhone(code, local).slice(1 + code.length)
  if (code === '1' && normalized.length === 10) {
    return `+1 ${normalized.slice(0, 3)} ${normalized.slice(3, 6)} ${normalized.slice(6)}`
  }
  // Groupes de 2 chiffres en partant de la fin (lisible pour la plupart des pays listés).
  const groups = normalized.replace(/(\d)(?=(\d{2})+$)/g, '$1 ')
  return `+${code} ${groups}`
}
