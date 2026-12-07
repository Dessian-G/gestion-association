// Normalise un numéro au format international attendu par wa.me : indicatif pays,
// sans "+" ni "00" initial, sans espaces/tirets.
// - "+225 07 07 …" / "00225 07 07 …" → déjà international, on garde l'indicatif tel quel.
// - "07 07 …" (saisie locale) → on préfixe l'indicatif par défaut de l'association.
//   Le 0 initial est conservé : c'est la règle en Côte d'Ivoire (+225 07…). Pour un pays où
//   le 0 tombe (France : +33 6…), saisir le numéro au format international.
export function normalizePhone(raw: string, defaultCountryCode = ''): string {
  const trimmed = raw.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (trimmed.startsWith('+')) return digits
  if (digits.startsWith('00')) return digits.slice(2)
  const code = defaultCountryCode.replace(/\D/g, '')
  if (code && !digits.startsWith(code)) return code + digits
  return digits
}

export function buildWhatsAppLink(phone: string, message: string, defaultCountryCode = ''): string {
  return `https://wa.me/${normalizePhone(phone, defaultCountryCode)}?text=${encodeURIComponent(message)}`
}

export function formatPhone(phone: string, defaultCountryCode = ''): string {
  const n = normalizePhone(phone, defaultCountryCode)
  return n ? `+${n}` : ''
}

export interface WhatsAppRecipient {
  id: string
  nom: string
  telephone: string
}

export function buildBulkWhatsAppLinks(
  recipients: WhatsAppRecipient[],
  message: string,
  defaultCountryCode = '',
): Array<WhatsAppRecipient & { lien: string }> {
  return recipients
    .filter((r) => r.telephone && r.telephone.trim().length > 0)
    .map((r) => ({ ...r, lien: buildWhatsAppLink(r.telephone, message, defaultCountryCode) }))
}
