import { useState } from 'react'
import { useBrand } from '../../contexts/BrandContext'

// Logo de l'association s'il est configuré, sinon pastille à la couleur principale.
export function BrandMark({ size = 32 }: { size?: number }) {
  const brand = useBrand()
  const [failed, setFailed] = useState(false)

  if (brand.logoUrl && !failed) {
    return (
      <img
        src={brand.logoUrl}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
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
