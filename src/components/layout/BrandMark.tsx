import { useState } from 'react'
import { useBrand } from '../../contexts/BrandContext'

// Logo de l'association s'il est configuré, sinon pastille à la couleur principale.
export function BrandMark({ size = 32 }: { size?: number }) {
  const brand = useBrand()
  // Mémorise l'URL en échec (et non un simple booléen) : un nouveau logo s'affiche aussitôt.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (brand.logoUrl && brand.logoUrl !== failedUrl) {
    return (
      <img
        src={brand.logoUrl}
        alt=""
        width={size}
        height={size}
        onError={() => setFailedUrl(brand.logoUrl)}
        className="rounded-lg object-cover"
        style={{ width: size, height: size }}
      />
    )
  }

  return (
    <div
      className="rounded-lg"
      style={{ width: size, height: size, backgroundColor: brand.colors.primary }}
      aria-hidden
    />
  )
}
