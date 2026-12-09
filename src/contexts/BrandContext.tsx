import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import { brand as defaultBrand } from '../config/brand'
import type { BrandConfig } from '../types'

const BrandContext = createContext<BrandConfig>(defaultBrand)

// Dernière configuration lue, gardée sur l'appareil : affichée tout de suite au démarrage
// (et sur la page de connexion, où settings/ n'est pas encore lisible).
const STORAGE_KEY = 'brand-config'

function merge(data: Partial<BrandConfig>): BrandConfig {
  return {
    ...defaultBrand,
    ...data,
    colors: { ...defaultBrand.colors, ...data.colors },
    contact: { ...defaultBrand.contact, ...data.contact },
  }
}

function loadStored(): BrandConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? merge(JSON.parse(raw) as Partial<BrandConfig>) : defaultBrand
  } catch {
    return defaultBrand
  }
}

export function BrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<BrandConfig>(loadStored)
  const [uid, setUid] = useState<string | null>(null)

  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid ?? null)), [])

  // settings/config n'est lisible qu'une fois connecté : on (ré)écoute à chaque changement de
  // compte. Avant, une lecture refusée au démarrage remettait le nom par défaut jusqu'au
  // rafraîchissement suivant (le nom alternait d'un rafraîchissement à l'autre).
  useEffect(() => {
    if (!uid) return
    return onSnapshot(
      doc(db, 'settings', 'config'),
      (snap) => {
        const data = snap.exists() ? (snap.data() as Partial<BrandConfig>) : {}
        setBrand(merge(data))
        try {
          if (snap.exists()) localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
          else localStorage.removeItem(STORAGE_KEY)
        } catch {
          // stockage indisponible (navigation privée) : sans importance
        }
      },
      // Refus (accès retiré…) : on garde la dernière configuration connue.
      () => {},
    )
  }, [uid])

  useEffect(() => {
    document.title = brand.associationName
    document.documentElement.style.setProperty('--color-primary', brand.colors.primary)
    document.documentElement.style.setProperty('--color-secondary', brand.colors.secondary)
  }, [brand])

  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>
}

export function useBrand() {
  return useContext(BrandContext)
}
