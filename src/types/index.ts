export type Role = 'superadmin' | 'bureau' | 'membre'

export interface UserDoc {
  uid: string
  nom: string
  email: string
  role: Role
  actif: boolean
  memberId?: string
}

export type MemberStatut = 'actif' | 'inactif'

export interface Member {
  id: string
  prenom: string
  nom: string
  telephone: string
  email: string
  dateAdhesion: string
  statut: MemberStatut
  photoUrl?: string
  uid?: string
}

export type CotisationType = 'mensuelle' | 'annuelle' | 'evenement'
export type CotisationStatut = 'paye' | 'impaye' | 'partiel'

export interface Cotisation {
  id: string
  memberId: string
  type: CotisationType
  periode: string
  montant: number
  devise: string
  methode: string
  statut: CotisationStatut
  montantPaye: number
  datePaiement?: string
  note?: string
  enregistrePar: string
}

export interface EventDoc {
  id: string
  titre: string
  description: string
  date: string
  lieu: string
  imageUrl?: string
  createdAt: string
}

export interface Annonce {
  id: string
  titre: string
  contenu: string
  date: string
  auteurUid: string
  epingle: boolean
}

export interface GalleryItem {
  id: string
  titre: string
  imageUrl: string
  album?: string
  dateAjout: string
}

export interface BrandColors {
  primary: string
  secondary: string
}

export interface BrandContact {
  email: string
  whatsapp: string
}

export interface BrandConfig {
  associationName: string
  logoUrl: string
  colors: BrandColors
  currency: string
  locale: string
  paymentMethods: string[]
  defaultCountryCode: string
  contact: BrandContact
}
