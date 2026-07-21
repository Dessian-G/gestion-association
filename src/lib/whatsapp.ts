// Normalise un numéro au format international attendu par wa.me : indicatif pays,
// sans "+" ni "0" initial, sans espaces/tirets.
export function normalizePhone(raw: string): string {
  let digits = raw.replace(/[^\d+]/g, '')
  digits = digits.replace(/^\+/, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  return digits
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizePhone(phone)
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

export interface WhatsAppRecipient {
  id: string
  nom: string
  telephone: string
}

export function buildBulkWhatsAppLinks(
  recipients: WhatsAppRecipient[],
  message: string,
): Array<WhatsAppRecipient & { lien: string }> {
  return recipients
    .filter((r) => r.telephone && r.telephone.trim().length > 0)
    .map((r) => ({ ...r, lien: buildWhatsAppLink(r.telephone, message) }))
}
