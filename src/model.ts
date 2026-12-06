import { validCorners, type CampsiteScreenshot, type Point } from './calibration.ts'
export type { Point } from './calibration.ts'
import { catalogById, defaultTerrain, terrainLayers, terrainOptions, type Terrain, type TerrainLayer } from './catalog.ts'

import { customMap, mapObstacles, type CampsiteMap } from './campsite-map.ts'

export const TILES = 24
export const GRID_SIZE = TILES * 2
export const ITEM_LIMIT = 100
export const MAX_ARTWORK_LENGTH = 3_000_000
export const MAX_EXPORT_BYTES = 7_000_000
export const STORAGE_KEY = 'sanrio-dreamland.v1'

export type Rotation = 0 | 90 | 180 | 270
export type Rect = Point & { width: number; height: number }
export type Piece = Point & { id: string; itemId: string; rotation: Rotation }
export type Layout = {
  items: Piece[]
  terrain: Terrain
  background: string | null
  blocked: number[]
  terrainBoundary?: number[]
  removableObstacles?: number[]
  screenshot?: CampsiteScreenshot
  placementMap?: CampsiteMap
  artwork?: Record<string, string>
  checked: string[]
}
export type NamedLayout = { id: string; name: string; layout: Layout }
export type Library = { activeId: string; layouts: NamedLayout[] }
type History = { past: Layout[]; present: Layout; future: Layout[] }
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

const rotations: readonly Rotation[] = [0, 90, 180, 270]
const isRotation = (angle: unknown): angle is Rotation => rotations.some(value => value === angle)
const isCell = (point: number) => Number.isInteger(point) && point >= 0 && point < GRID_SIZE
const cellId = (x: number, y: number) => y * GRID_SIZE + x

export const emptyLayout = (): Layout => ({
  items: [], terrain: { ...defaultTerrain }, background: null, blocked: [], checked: [],
})

export function footprint(piece: Piece): Rect | undefined {
  const item = catalogById.get(piece.itemId)
  if (!item?.verified) return
  const sideways = piece.rotation === 90 || piece.rotation === 270
  return { x: piece.x, y: piece.y, width: sideways ? item.height : item.width, height: sideways ? item.width : item.height }
}

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y

export function placementError(layout: Layout, piece: Piece): string | undefined {
  const rect = footprint(piece)
  if (!rect) return 'This item has no verified furniture footprint.'
  if (!isRotation(piece.rotation) || !isCell(rect.x) || !isCell(rect.y) ||
      rect.x + rect.width > GRID_SIZE || rect.y + rect.height > GRID_SIZE) {
    return 'Keep the item inside the campsite grid.'
  }
  const existing = layout.items.some(item => item.id === piece.id)
  if (!existing && layout.items.length >= ITEM_LIMIT) return 'The campsite is at its 100-item limit.'
  if (layout.items.some(item => {
    const other = footprint(item)
    return item.id !== piece.id && other && overlaps(rect, other)
  })) return 'This spot overlaps another item.'
  if (hitsTerrain(rect, layout.placementMap)) return 'This spot is blocked by the placement map.'
  const custom = customObstacles(layout)
  if (custom.boundary.some(cell => cellInside(cell, rect))) return 'This spot is outside the marked terrain boundary.'
  if (custom.removable.some(cell => cellInside(cell, rect))) return 'This spot contains a removable obstacle.'
  if (layout.blocked.some(cell => cellInside(cell, rect))) return 'This spot contains a reserved tile.'
}

export function place(layout: Layout, piece: Piece): Layout {
  if (placementError(layout, piece)) return layout
  const current = layout.items.find(item => item.id === piece.id)
  if (current?.x === piece.x && current.y === piece.y && current.rotation === piece.rotation && current.itemId === piece.itemId) return layout
  return { ...layout, items: current ? layout.items.map(item => item.id === piece.id ? piece : item) : [...layout.items, piece] }
}

export function remove(layout: Layout, id: string): Layout {
  const target = layout.items.find(item => item.id === id)
  if (!target) return layout
  const items = layout.items.filter(item => item.id !== id)
  const checked = items.some(item => item.itemId === target.itemId)
    ? layout.checked
    : layout.checked.filter(itemId => itemId !== target.itemId)
  return { ...layout, items, checked }
}

export function nearestFree(layout: Layout, piece: Piece, origin: Point): Piece | undefined {
  if (layout.items.length >= ITEM_LIMIT || !footprint(piece)) return
  let result: Piece | undefined
  let closest = Infinity
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const distance = (x - origin.x) ** 2 + (y - origin.y) ** 2
      const next = { ...piece, x, y }
      if (distance < closest && !placementError(layout, next)) {
        closest = distance
        result = next
      }
    }
  }
  return result
}

export function turn(piece: Piece): Piece {
  return { ...piece, rotation: rotations[(rotations.indexOf(piece.rotation) + 1) % rotations.length] }
}

function hitsTerrain(rect: Rect, settings?: CampsiteMap) {
  if (!settings || settings.map === 'custom') return false
  const { fixed, removable } = mapObstacles(settings)
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      const cell = cellId(x, y)
      if (fixed.has(cell) || removable.has(cell)) return true
    }
  }
  return false
}

export function setPlacementMap(layout: Layout, placementMap: CampsiteMap): Layout {
  const candidate = { ...layout, placementMap }
  if (layout.items.some(piece => placementError(candidate, piece))) return layout
  const current = layout.placementMap ?? customMap
  if (current.map === placementMap.map && current.clearRemovable === placementMap.clearRemovable) return layout
  return { ...layout, placementMap }
}

function cellInside(cell: number, rect: Rect) {
  const x = cell % GRID_SIZE
  const y = Math.floor(cell / GRID_SIZE)
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height
}

export function customObstacles(layout: Layout) {
  return {
    boundary: layout.terrainBoundary ?? [],
    removable: layout.placementMap?.clearRemovable ? [] : layout.removableObstacles ?? [],
  }
}

export function usableHalfTiles(layout: Layout) {
  const { fixed, removable } = mapObstacles(layout.placementMap)
  const custom = customObstacles(layout)
  return GRID_SIZE ** 2 - new Set([...fixed, ...removable, ...layout.blocked, ...custom.boundary, ...custom.removable]).size
}

export type RestrictionBrush = 'blocked' | 'terrainBoundary' | 'removableObstacles'

function cellsFor(point: Point, halfTile: boolean): number[] {
  const step = halfTile ? 1 : 2
  const x = Math.floor(point.x / step) * step
  const y = Math.floor(point.y / step) * step
  if (!isCell(x) || !isCell(y)) return []
  return step === 1 ? [cellId(x, y)] : [cellId(x, y), cellId(x + 1, y), cellId(x, y + 1), cellId(x + 1, y + 1)]
}

export function paintReserved(layout: Layout, points: readonly Point[], halfTile: boolean, brush: RestrictionBrush = 'blocked'): Layout {
  const cells = new Set(points.flatMap(point => cellsFor(point, halfTile)))
  const initial = cellsFor(points[0] ?? { x: -1, y: -1 }, halfTile)
  if (!initial.length) return layout
  const before = new Set(layout[brush] ?? [])
  const erase = initial.every(cell => before.has(cell))
  const { fixed, removable } = mapObstacles(layout.placementMap)
  const occupied = layout.items.map(piece => footprint(piece)!)
  const stamps = new Set<number>()
  let changed = false
  for (const cell of cells) {
    if (erase) {
      if (before.delete(cell)) changed = true
    } else {
      const rect = { x: cell % GRID_SIZE, y: Math.floor(cell / GRID_SIZE), width: 1, height: 1 }
      if (before.has(cell) || fixed.has(cell) || removable.has(cell) || occupied.some(piece => overlaps(rect, piece))) continue
      before.add(cell)
      stamps.add(cell)
      changed = true
    }
  }
  if (!changed) return layout
  const next = { ...layout, [brush]: [...before] }
  for (const type of ['blocked', 'terrainBoundary', 'removableObstacles'] as const) {
    if (type !== brush && stamps.size && next[type]) next[type] = next[type].filter(cell => !stamps.has(cell))
  }
  return next
}

export function toggleTile(layout: Layout, point: Point): Layout {
  const cells = cellsFor(point, false)
  if (cells.some(cell => layout.items.some(item => overlaps(
    { x: cell % GRID_SIZE, y: Math.floor(cell / GRID_SIZE), width: 1, height: 1 }, footprint(item)!,
  )))) return layout
  return paintReserved(layout, [point], false)
}

export const furnitureArtKey = (id: string, angle: Rotation) => 'furniture/' + id + '/' + angle
export const terrainArtKey = (layer: TerrainLayer, index: number) => 'terrain/' + layer + '/' + index

const imagePattern = /^data:image\/(?:jpeg|png|webp);base64,[a-z\d+/]+=*$/i
const isImageData = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 1_400_000 && imagePattern.test(value)

function isArtKey(key: string) {
  const [scope, id, index, extra] = key.split('/')
  if (!id || !index || extra !== undefined || !/^(0|[1-9]\d*)$/.test(index)) return false
  const number = Number(index)
  if (scope === 'furniture') return catalogById.has(id) && isRotation(number)
  if (scope !== 'terrain' || !terrainLayers.includes(id as TerrainLayer)) return false
  return number < terrainOptions[id as TerrainLayer].length
}

export function setArtwork(layout: Layout, key: string, image: string | null): Layout {
  if (!isArtKey(key) || (image !== null && !isImageData(image))) throw new Error('This preview image is not supported.')
  if ((layout.artwork?.[key] ?? null) === image) return layout
  const artwork = { ...layout.artwork }
  if (image === null) delete artwork[key]
  else artwork[key] = image
  if (Object.values(artwork).reduce((size, value) => size + value.length, 0) > MAX_ARTWORK_LENGTH) {
    throw new Error('This layout has reached its preview image limit. Remove an image to add another.')
  }
  return { ...layout, artwork }
}

export function resolveFurnitureArt<T>(piece: Piece, art: Readonly<Record<string, T>>) {
  const exact = art[furnitureArtKey(piece.itemId, piece.rotation)]
  if (exact) return { image: exact, angle: 0 }
  const front = art[furnitureArtKey(piece.itemId, 0)]
  return front ? { image: front, angle: piece.rotation } : undefined
}

export const historyFor = (present: Layout): History => ({ past: [], present, future: [] })

export function commit(history: History, present: Layout): History {
  if (present === history.present) return history
  return { past: [...history.past.slice(-79), history.present], present, future: [] }
}

export function undo(history: History): History {
  const present = history.past.at(-1)
  return present ? { past: history.past.slice(0, -1), present, future: [history.present, ...history.future] } : history
}

export function redo(history: History): History {
  const [present, ...future] = history.future
  return present ? { past: [...history.past, history.present], present, future } : history
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('This file does not contain a valid layout.')
  return value as Record<string, unknown>
}

function validateLayout(value: unknown): Layout {
  const input = record(value)
  const rawTerrain = record(input.terrain)
  const layout = emptyLayout()
  for (const layer of terrainLayers) {
    const option = rawTerrain[layer]
    if (typeof option !== 'number' || !Number.isInteger(option) || option < 0 || option >= terrainOptions[layer].length) {
      throw new Error('The layout contains an unknown terrain option.')
    }
    layout.terrain[layer] = option
  }
  if (input.background !== null) {
    if (!isImageData(input.background)) {
      throw new Error('The layout contains an unsupported background image.')
    }
    layout.background = input.background
  }
  if (!Array.isArray(input.blocked) || input.blocked.some(cell =>
    !Number.isInteger(cell) || cell < 0 || cell >= GRID_SIZE ** 2) || input.blocked.length > GRID_SIZE ** 2) {
    throw new Error('The layout contains invalid reserved tiles.')
  }
  layout.blocked = [...new Set<number>(input.blocked)]
  for (const type of ['terrainBoundary', 'removableObstacles'] as const) {
    const cells = input[type]
    if (cells === undefined) continue
    if (!Array.isArray(cells) || cells.length > GRID_SIZE ** 2 ||
      cells.some(cell => !Number.isInteger(cell) || cell < 0 || cell >= GRID_SIZE ** 2)) {
      throw new Error('The layout contains an invalid terrain mask.')
    }
    layout[type] = [...new Set<number>(cells)]
  }
  if (input.screenshot !== undefined) {
    const { image, opacity, corners } = record(input.screenshot)
    if (!isImageData(image) || typeof opacity !== 'number' || !Number.isFinite(opacity) || opacity < 0 || opacity > 1 ||
        !Array.isArray(corners)) throw new Error('The layout contains an invalid screenshot alignment.')
    const points = corners.map(point => {
      const { x, y } = record(point)
      if (typeof x !== 'number' || typeof y !== 'number') throw new Error('The layout contains invalid grid coordinates.')
      return { x, y }
    })
    if (!validCorners(points)) throw new Error('The layout contains invalid grid coordinates.')
    layout.screenshot = { image, opacity, corners: points }
  }
  if (input.placementMap !== undefined) {
    const settings = record(input.placementMap)
    if ((settings.map !== 'custom' && settings.map !== 'spooky-2018') || typeof settings.clearRemovable !== 'boolean') {
      throw new Error('The layout contains an unknown placement map.')
    }
    layout.placementMap = { map: settings.map, clearRemovable: settings.clearRemovable }
  }
  if (input.artwork !== undefined) {
    const artwork = Object.entries(record(input.artwork))
    let total = 0
    layout.artwork = {}
    for (const [key, value] of artwork) {
      if (!isArtKey(key) || !isImageData(value)) throw new Error('The layout contains an unsupported preview image.')
      total += value.length
      if (total > MAX_ARTWORK_LENGTH) throw new Error('The layout contains too much preview image data.')
      layout.artwork[key] = value
    }
  }
  if (!Array.isArray(input.items) || input.items.length > ITEM_LIMIT) throw new Error('The layout exceeds the furniture limit or is missing its items.')
  const ids = new Set<string>()
  for (const raw of input.items) {
    const { id, itemId, x, y, rotation } = record(raw)
    if (typeof id !== 'string' || !id || id.length > 100 || ids.has(id) || typeof itemId !== 'string' ||
        typeof x !== 'number' || typeof y !== 'number' || !isRotation(rotation)) {
      throw new Error('The layout contains an invalid furniture entry.')
    }
    const piece = { id, itemId, x, y, rotation }
    const error = placementError(layout, piece)
    if (error) throw new Error(error)
    ids.add(id)
    layout.items.push(piece)
  }
  if (!Array.isArray(input.checked) || input.checked.some(id => typeof id !== 'string')) {
    throw new Error('The layout contains an invalid checklist.')
  }
  const presentItems = new Set(layout.items.map(item => item.itemId))
  layout.checked = [...new Set<string>(input.checked)].filter(id => presentItems.has(id))
  return layout
}

function validName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 60) throw new Error('Enter a layout name of 1–60 characters.')
  return value.trim()
}

export function readExport(text: string): { name: string; layout: Layout } {
  const parsed = record(JSON.parse(text) as unknown)
  if (parsed.app !== 'sanrio-dreamland-designer' || (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3)) throw new Error('This file is not a supported Dreamland layout.')
  return { name: validName(parsed.name), layout: validateLayout(parsed.layout) }
}

export function writeExport(name: string, layout: Layout): string {
  return JSON.stringify({ app: 'sanrio-dreamland-designer', version: 3, name, layout }, null, 2)
}

export function loadLibrary(storage: StoragePort): Library | null {
  const data = storage.getItem(STORAGE_KEY)
  if (!data) return null
  const raw = record(JSON.parse(data) as unknown)
  if (typeof raw.activeId !== 'string' || !Array.isArray(raw.layouts) || !raw.layouts.length) {
    throw new Error('Saved layouts could not be read.')
  }
  const ids = new Set<string>()
  const layouts = raw.layouts.map(value => {
    const entry = record(value)
    if (typeof entry.id !== 'string' || !entry.id || ids.has(entry.id)) throw new Error('Saved layout ID is invalid.')
    ids.add(entry.id)
    return { id: entry.id, name: validName(entry.name), layout: validateLayout(entry.layout) }
  })
  return { activeId: ids.has(raw.activeId) ? raw.activeId : layouts[0].id, layouts }
}

export function saveLibrary(storage: StoragePort, library: Library) {
  storage.setItem(STORAGE_KEY, JSON.stringify(library))
}

export function initialLibrary(): Library {
  const layout = emptyLayout()
  layout.items = [
    { id: 'sample-1', itemId: 'sanrio-carousel', x: 18, y: 7, rotation: 0 },
    { id: 'sample-2', itemId: 'cinnamoroll-couch', x: 11, y: 24, rotation: 0 },
    { id: 'sample-3', itemId: 'my-melody-table', x: 17, y: 25, rotation: 0 },
    { id: 'sample-4', itemId: 'kuromi-balloons', x: 34, y: 26, rotation: 0 },
    { id: 'sample-5', itemId: 'cinnamoroll-globe', x: 29, y: 15, rotation: 0 },
    { id: 'sample-6', itemId: 'heart-rug', x: 20, y: 29, rotation: 0 },
  ]
  return { activeId: 'dreamland-picnic', layouts: [{ id: 'dreamland-picnic', name: 'Dreamland Picnic', layout }] }
}

export function updateLayout(library: Library, id: string, patch: Partial<Pick<NamedLayout, 'name' | 'layout'>>): Library {
  return { ...library, layouts: library.layouts.map(entry => entry.id === id ? { ...entry, ...patch } : entry) }
}

