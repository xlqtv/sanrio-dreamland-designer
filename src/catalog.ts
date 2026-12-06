import { indexedFurniture, indexedSanrioSurfaces, itemPages } from './catalog-index.ts'

export const WIKI = 'https://animalcrossingpocketcamp.wiki.gg/wiki/'
export const NINTENDO_EVENTS = 'https://faq.complete.ac-pocketcamp.com/hc/en-us/articles/33884017856281-About-Events'
export const FULL_LIST = WIKI + 'Furniture/Full_List'
export const CAMPSITE_SOURCE = WIKI + 'Campsite'

export const sanrioCollections = [
  'Cinnamoroll', 'My Melody', 'Kuromi', 'Hello Kitty', 'Little Twin Stars',
  'Pompompurin', 'Kerokerokeroppi', 'Other Sanrio',
] as const

type SanrioCollection = typeof sanrioCollections[number]

export type CatalogItem = {
  id: string
  name: string
  collection: string
  legacy: boolean
  category: string
  source: string
  acquisition: string
  reference: string
} & ({ verified: true; width: number; height: number } | { verified: false })

const item = (
  id: string, name: string, collection: string, category: string,
  size: readonly [number, number] | null, source = 'Furniture/Full_List',
  acquisition = sanrioCollections.includes(collection as SanrioCollection) ? 'Legacy Sanrio collaboration' : 'See item source',
): CatalogItem => ({
  id, name, collection, category, acquisition,
  legacy: sanrioCollections.includes(collection as SanrioCollection),
  source: source.startsWith('https://') ? source : WIKI + source,
  reference: itemPages[name] ? WIKI + itemPages[name] : source.startsWith('https://') ? source : WIKI + source,
  ...(size ? { verified: true, width: size[0], height: size[1] } : { verified: false }),
})

export const catalog = [
  item('cinnamoroll-couch', 'Cinnamoroll Couch', 'Cinnamoroll', 'Seat', [4, 4], 'Cinnamoroll_Cookie'),
  item('my-melody-table', 'My Melody Table', 'My Melody', 'Table', [2, 2], 'My_Melody_2'),
  item('kuromi-balloons', 'Kuromi Balloons', 'Kuromi', 'Toy', [4, 4], 'Sanrio_Characters_Cookie'),
  item('cinnamoroll-globe', 'Cinnamoroll Globe', 'Cinnamoroll', 'Prominent Furniture', [6, 6], 'Sanrio_Characters_Cookie'),
  item('hello-kitty-bed', 'Hello Kitty Bed', 'Hello Kitty', 'Bed', [4, 2], 'Hello_Kitty_Cookie'),
  item('sanrio-carousel', 'Sanrio Carousel', 'Other Sanrio', 'Outdoor Furniture', [10, 10], 'Sanrio_Characters_Cookie'),
  item('kiki-lala-sofa', 'Kiki and Lala Sofa', 'Little Twin Stars', 'Seat', [4, 2], 'Kiki_and_Lala_Cookie'),
  item('pompompurin-globe', 'Pompompurin Globe', 'Pompompurin', 'Prominent Furniture', [6, 6], 'Sanrio_Characters_Cookie'),
  item('kerokerokeroppi-bench', 'Kerokerokeroppi Bench', 'Kerokerokeroppi', 'Seat', [4, 2], 'Kerokerokeroppi_Cookie'),
  item('hello-kitty-planter', 'Hello Kitty Planter', 'Hello Kitty', 'Plant', [2, 2], 'Hello_Kitty_Cookie'),
  item('little-twin-stars-globe', 'Little Twin Stars Globe', 'Little Twin Stars', 'Prominent Furniture', [6, 6], 'Sanrio_Characters_Cookie'),
  item('my-melody-balloons', 'My Melody Balloons', 'My Melody', 'Toy', [4, 4], 'Sanrio_Characters_Cookie'),
  item('cinnamoroll-sofa', 'Cinnamoroll Sofa', 'Cinnamoroll', 'Seat', [4, 2], 'Cinnamoroll_Cookie'),
  item('cinnamoroll-stool', 'Cinnamoroll Stool', 'Cinnamoroll', 'Seat', [2, 2], 'Cinnamoroll_Cookie'),
  item('cinnamoroll-table', 'Cinnamoroll Table', 'Cinnamoroll', 'Table', [2, 2], 'Cinnamoroll_Cookie'),
  item('cinnamoroll-tray', 'Cinnamoroll Tray', 'Cinnamoroll', 'Food Decor', [2, 2], 'Cinnamoroll_Cookie'),
  item('cinnamoroll-parasol', 'Cinnamoroll Parasol', 'Cinnamoroll', 'Prominent Furniture', [2, 2], 'Cinnamoroll_Cookie'),
  item('cinnamoroll-sign', 'Cinnamoroll Sign', 'Cinnamoroll', 'Store Decor', [2, 2], 'Cinnamoroll_Cookie'),
  item('my-melody-chair', 'My Melody Chair', 'My Melody', 'Seat', [2, 2], 'My_Melody_2'),
  item('my-melody-couch', 'My Melody Couch', 'My Melody', 'Seat', [4, 4], 'My_Melody_2'),
  item('my-melody-clock', 'My Melody Clock', 'My Melody', 'Prominent Furniture', [2, 2], 'My_Melody_2'),
  item('my-melody-dresser', 'My Melody Dresser', 'My Melody', 'Storage', [2, 2], 'My_Melody_2'),
  item('hello-kitty-balloons', 'Hello Kitty Balloons', 'Hello Kitty', 'Toy', [4, 4], 'Sanrio_Characters_Cookie'),
  item('hello-kitty-gift-boxes', 'Hello Kitty Gift Boxes', 'Hello Kitty', 'Lamp', [4, 4], 'Sanrio_Characters_Cookie'),
  item('hello-kitty-chair', 'Hello Kitty Chair', 'Hello Kitty', 'Seat', [2, 2], 'Hello_Kitty_Cookie'),
  item('hello-kitty-drawers', 'Hello Kitty Drawers', 'Hello Kitty', 'Storage', [4, 2], 'Hello_Kitty_Cookie'),
  item('hello-kitty-table', 'Hello Kitty Table', 'Hello Kitty', 'Table', [4, 4], 'Hello_Kitty_Cookie'),
  item('kiki-lala-bed', 'Kiki and Lala Bed', 'Little Twin Stars', 'Bed', [4, 4], 'Kiki_and_Lala_Cookie'),
  item('kiki-lala-table', 'Kiki and Lala Table', 'Little Twin Stars', 'Table', [4, 2], 'Kiki_and_Lala_Cookie'),
  item('kiki-lala-couch', 'Kiki and Lala Couch', 'Little Twin Stars', 'Seat', [4, 4], 'Kiki_and_Lala_Cookie'),
  item('kiki-lala-clock', 'Kiki and Lala Clock', 'Little Twin Stars', 'Prominent Furniture', [2, 2], 'Kiki_and_Lala_Cookie'),
  item('cloud-machine', 'Cloud Machine', 'Little Twin Stars', 'Outdoor Furniture', [4, 2], 'Kiki_and_Lala_Cookie'),
  item('pompompurin-bed', 'Pompompurin Bed', 'Pompompurin', 'Bed', [4, 4], 'Pompompurin_Cookie'),
  item('pompompurin-couch', 'Pompompurin Couch', 'Pompompurin', 'Seat', [4, 4], 'Pompompurin_Cookie'),
  item('pompompurin-chair', 'Pompompurin Chair', 'Pompompurin', 'Seat', [2, 2], 'Pompompurin_Cookie'),
  item('pompompurin-table', 'Pompompurin Table', 'Pompompurin', 'Table', [2, 2], 'Pompompurin_Cookie'),
  item('pompompurin-pudding', 'Pompompurin Pudding', 'Pompompurin', 'Food Decor', [2, 2], 'Pompompurin_Cookie'),
  item('pompompurin-rack', 'Pompompurin Rack', 'Pompompurin', 'Storage', [2, 2], 'Pompompurin_Cookie'),
  item('kerokerokeroppi-bridge', 'Kerokerokeroppi Bridge', 'Kerokerokeroppi', 'International Furniture', [4, 4], 'Kerokerokeroppi_Cookie'),
  item('kerokerokeroppi-couch', 'Kerokerokeroppi Couch', 'Kerokerokeroppi', 'Seat', [4, 4], 'Kerokerokeroppi_Cookie'),
  item('kerokerokeroppi-lantern', 'Kerokerokeroppi Lantern', 'Kerokerokeroppi', 'International Furniture', [2, 2], 'Kerokerokeroppi_Cookie'),
  item('kerokerokeroppi-doll', 'Kerokerokeroppi Doll', 'Kerokerokeroppi', 'International Furniture', [2, 2], 'Kerokerokeroppi_Cookie'),
  item('kerokerokeroppi-tray', 'Kerokerokeroppi Tray', 'Kerokerokeroppi', 'Table', [2, 2], 'Kerokerokeroppi_Cookie'),
  item('pochacco-gift-boxes', 'Pochacco Gift Boxes', 'Other Sanrio', 'Lamp', [4, 4], 'Sanrio_Characters_Cookie'),
  item('hello-kitty-couch', 'Hello Kitty Couch', 'Hello Kitty', 'Seat', [4, 4], 'Hello_Kitty_Couch'),
  item('my-melody-bed', 'My Melody Bed', 'My Melody', 'Bed', [4, 2], 'My_Melody_Bed'),
  item('keroppi-gift-boxes', 'Keroppi Gift Boxes', 'Kerokerokeroppi', 'Lamp', [4, 4], 'Keroppi_Gift_Boxes'),
  item('sanrio-characters-clock', 'Sanrio Characters Clock', 'Other Sanrio', 'Prominent Furniture', [2, 2], 'Sanrio_Characters_Clock', 'Legacy Sanrio mailbox gift'),
  item('chai-pic', "Chai's Pic", 'Cinnamoroll', 'Villager Picture', [2, 2]),
  item('chelsea-pic', "Chelsea's Pic", 'My Melody', 'Villager Picture', [2, 2]),
  item('etoile-pic', "Étoile's Pic", 'Little Twin Stars', 'Villager Picture', [2, 2]),
  item('marty-pic', "Marty's Pic", 'Pompompurin', 'Villager Picture', [2, 2]),
  item('rilla-pic', "Rilla's Pic", 'Hello Kitty', 'Villager Picture', [2, 2]),
  item('toby-pic', "Toby's Pic", 'Kerokerokeroppi', 'Villager Picture', [2, 2]),
  item('heart-rug', 'Heart Rug', 'Pocket Camp', 'Rug', [12, 12]),
  item('sakura-blanket', 'Big Sakura Blanket', 'Pocket Camp', 'Rug', [8, 6], 'Furniture/Full_List', 'Cherry Blossom Bash'),
  item('star-rug', 'Glittering Star-Chart Rug', 'Pocket Camp', 'Rug', [10, 10], 'Furniture/Full_List', 'Full-Moon Observatory'),
  item('pink-flowers', 'Pink Flower Patch', 'Pocket Camp', 'Plant', [2, 2], 'Furniture/Furniture_with_Animal_Reactions', 'Viva Festivale with Pavé'),
  item('garden-gazebo', 'Sunlit Garden Gazebo', 'Secret Sunlit Garden', 'Instruments and Music Equipment', [8, 8], 'Sunlit_Garden_Gazebo', "Piper's Sunbeam Cookie"),
  item('garden-bistro', 'Sunlit Garden Bistro Set', 'Secret Sunlit Garden', 'Table', [4, 2], 'Sunlit_Garden_Bistro_Set', "Piper's Sunbeam Cookie"),
  item('falling-stars', 'Gently Falling Stars', 'Pocket Camp', 'Outdoor Furniture', [4, 2], 'Furniture/Full_List', 'Starry Riverside'),
  item('cozy-bonfire', 'Cozy Camp Bonfire', 'Pocket Camp', 'Outdoor Furniture', [6, 6], 'Furniture/Full_List', 'All-Natural Camping'),
  item('natural-tent', 'Natural Tent', 'Pocket Camp', 'Amenity', null, 'Natural_Tent', 'Separate amenity slot'),
  item('hello-kitty-tent', 'Hello Kitty Tent', 'Hello Kitty', 'Amenity', null, 'Hello_Kitty_Tent'),
  item('hello-kitty-balloon', 'Hello Kitty Balloon', 'Hello Kitty', 'Amenity', null, 'Hello_Kitty_Balloon'),
  ...indexedSanrioSurfaces.map(([name, collection, category, page]) =>
    item('surface-' + page.toLowerCase(), name, collection, category, null, page, 'Indoor surface')),
  ...indexedFurniture.map(([id, name, collection, category, width, height, page]) =>
    item('pc-' + id, name, collection, category, [width, height], page)),
] satisfies CatalogItem[]

export const catalogById = new Map<string, CatalogItem>(catalog.map(entry => [entry.id, entry]))

export const terrainOptions = {
  foreground: ['Plush Pastel Park (Fore)', 'Dandelion Fields (Fore)', 'Spooky (Fore)'],
  middle: ['Plush Pastel Park (Middle)', 'Dandelion Fields (Middle)', 'Scenic Sakura Garden (Middle)', 'Spooky (Middle)'],
  background: ['Plush Pastel Clouds', 'Scenic Sakura Garden (Back)', 'Spooky (Back)'],
  sky: ['Plush Pastel Sky', 'Dreamy Beach Sky', 'Twilight-Glow Sky', 'Spooky Sky'],
  fence: ['No Fence', 'Plush Pastel Fence', 'Enchanted Starry Fence', 'Spooky (Fence)'],
  deck: ['No Deck', 'White Deck', 'Blue Deck', 'Light-Brown Deck', 'Spooky Deck'],
} as const

export type TerrainLayer = keyof typeof terrainOptions
export type Terrain = Record<TerrainLayer, number>
export const terrainLabels: Record<TerrainLayer, string> = {
  foreground: 'Foreground', middle: 'Middle ground', background: 'Background',
  sky: 'Sky', fence: 'Fence', deck: 'Deck',
}
export const defaultTerrain: Terrain = { foreground: 0, middle: 0, background: 0, sky: 0, fence: 0, deck: 0 }
export const terrainLayers = Object.keys(terrainOptions) as TerrainLayer[]
export const terrainPresets = [
  { name: 'Dreamland Meadow', className: 'meadow', terrain: defaultTerrain },
  { name: 'Sakura Picnic', className: 'sakura', terrain: { ...defaultTerrain, middle: 2, background: 1, fence: 1, deck: 1 } },
  { name: 'Starry Camp', className: 'starry', terrain: { ...defaultTerrain, middle: 1, sky: 2, fence: 2, deck: 2 } },
]


export const spookyTerrain: Terrain = { foreground: 2, middle: 3, background: 2, sky: 3, fence: 3, deck: 4 }

export const terrainReference = (layer: TerrainLayer, option: number) =>
  WIKI + encodeURIComponent(terrainOptions[layer][option].replaceAll(' ', '_'))

export function footprintNote(item: CatalogItem) {
  if (item.verified) return item.width / 2 + ' × ' + item.height / 2 + ' tiles'
  if (item.category === 'Wallpaper' || item.category === 'Flooring') return 'Indoor surface'
  return 'Size unverified'
}
