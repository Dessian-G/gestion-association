import { useCollection } from './useCollection'
import type { GalleryItem } from '../types'

export function useGallery() {
  return useCollection<GalleryItem>('gallery')
}
