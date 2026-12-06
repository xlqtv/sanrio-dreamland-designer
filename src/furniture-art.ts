import spriteUrl from '../assets/furniture-illustrations.png'
import type { CatalogItem } from './catalog.ts'
export { spriteUrl }

const sprites = {
  sofa: [20, 140, 380, 310], table: [425, 205, 330, 245],
  balloons: [800, 55, 318, 420], globe: [1185, 110, 303, 361],
  bed: [28, 595, 375, 350], carousel: [426, 538, 320, 410],
  plant: [810, 555, 291, 392], rug: [1142, 651, 382, 260],
} as const

const categorySprites: Readonly<Record<string, keyof typeof sprites>> = {
  Seat: 'sofa', Bed: 'bed', Table: 'table', Storage: 'table', Toy: 'balloons',
  Plant: 'plant', Rug: 'rug', 'Outdoor Furniture': 'carousel', 'Food Decor': 'table', Lamp: 'globe',
  Wallpaper: 'rug', Flooring: 'rug', Amenity: 'carousel',
}
const itemSprites: Readonly<Record<string, keyof typeof sprites>> = {
  'cozy-bonfire': 'globe', 'cinnamoroll-parasol': 'carousel', 'cinnamoroll-sign': 'plant',
  'cloud-machine': 'globe', 'kerokerokeroppi-bridge': 'table', 'kerokerokeroppi-doll': 'plant',
  'kerokerokeroppi-lantern': 'globe', 'hello-kitty-balloon': 'balloons', 'falling-stars': 'balloons',
  'garden-gazebo': 'carousel',
}
export function placeholderSprite(item: CatalogItem) {
  return sprites[itemSprites[item.id] ?? categorySprites[item.category] ?? 'globe']
}

// Only add a bundled thumbnail after verifying its specific reuse grant and attribution.
export const approvedFurnitureArt: Readonly<Record<string, { url: string; attribution: string; licenseUrl: string }>> = {}
