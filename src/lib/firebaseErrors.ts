// Traduit les codes d'erreur Firebase les plus fréquents en messages compréhensibles.
const messages: Record<string, string> = {
  'auth/email-already-in-use': 'Un compte existe déjà avec cet email.',
  'auth/invalid-email': "L'adresse email n'est pas valide.",
  'auth/weak-password': 'Mot de passe trop faible (6 caractères minimum).',
  'auth/invalid-credential': 'Identifiant ou mot de passe incorrect.',
  'auth/wrong-password': 'Identifiant ou mot de passe incorrect.',
  'auth/user-not-found': 'Identifiant ou mot de passe incorrect.',
  'auth/too-many-requests': 'Trop de tentatives. Réessaie dans quelques minutes.',
  'auth/network-request-failed': 'Pas de connexion internet.',
  'permission-denied': "Tu n'as pas les droits pour cette action.",
  unavailable: 'Serveur injoignable : vérifie ta connexion.',
}

export function firebaseErrorMessage(err: unknown, fallback = 'Une erreur est survenue.'): string {
  const code = (err as { code?: string } | null)?.code
  if (code && messages[code]) return messages[code]
  return err instanceof Error ? err.message : fallback
}
