import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { brand as defaultBrand } from '../config/brand'
import type { BrandConfig } from '../types'

const BrandContext = createContext<BrandConfig>(defaultBrand)

export function BrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<BrandConfig>(defaultBrand)

  useEffect(() => {
    const ref = doc(db, 'settings', 'config')
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<BrandConfig>
          setBrand({
            ...defaultBrand,
            ...data,
            colors: { ...defaultBrand.colors, ...data.colors },
            contact: { ...defaultBrand.contact, ...data.contact },
          })
        } else {
          setBrand(defaultBrand)
        }
      },
      () => setBrand(defaultBrand),
    )
    return unsubscribe
  }, [])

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
