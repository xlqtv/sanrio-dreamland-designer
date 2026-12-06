import { approvedFurnitureArt, placeholderSprite, spriteUrl } from './furniture-art'
import { furnitureArtKey } from './model'
import { catalogById, type TerrainLayer } from './catalog'
import { mapObstacles } from './campsite-map'
import { cornerBounds, perspective, type Corners } from './calibration'
import { customObstacles, footprint, GRID_SIZE, resolveFurnitureArt, terrainArtKey, type Layout, type Piece, type Point } from './model'

export const meadowUrl = import.meta.env.BASE_URL + 'dreamland-meadow.png'
export type View = { zoom: number; x: number; y: number }
export const fitView: View = { zoom: 1, x: 0, y: 0 }

export function screenshotFrame(width: number, height: number, view: View, image: HTMLImageElement) {
  const size = Math.min(width / image.width, height / image.height) * view.zoom
  const w = image.width * size
  const h = image.height * size
  return { x: (width - w) / 2 + view.x, y: (height - h) / 2 + view.y, w, h }
}

export function boardFor(width: number, height: number, view: View,
  screenshot?: { image: HTMLImageElement; corners: Corners }) {
  if (screenshot && width > 0 && height > 0) {
    const frame = screenshotFrame(width, height, view, screenshot.image)
    const surface = perspective(screenshot.corners)
    const bounds = cornerBounds(screenshot.corners)
    return {
      x: frame.x + bounds.left * frame.w, y: frame.y + bounds.top * frame.h,
      size: bounds.width * frame.w, cell: Math.min(bounds.width * frame.w, bounds.height * frame.h) / GRID_SIZE,
      project(x: number, y: number): Point {
        const point = surface.project(x / GRID_SIZE, y / GRID_SIZE)
        return { x: frame.x + point.x * frame.w, y: frame.y + point.y * frame.h }
      },
      inverse(x: number, y: number): Point {
        const point = surface.inverse((x - frame.x) / frame.w, (y - frame.y) / frame.h)
        return { x: point.x * GRID_SIZE, y: point.y * GRID_SIZE }
      },
    }
  }
  const size = Math.min(width * .845, height * .80) * view.zoom
  const x = (width - size) / 2 + view.x
  const y = (height - size) / 2 + height * .037 + view.y
  const cell = size / GRID_SIZE
  return { x, y, size, cell,
    project: (u: number, v: number) => ({ x: x + u * cell, y: y + v * cell }),
    inverse: (u: number, v: number) => ({ x: (u - x) / cell, y: (v - y) / cell }),
  }
}

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The image could not be opened.'))
    image.src = url
  })
}

function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number) {
  const ratio = Math.max(width / image.width, height / image.height)
  const w = image.width * ratio
  const h = image.height * ratio
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
}

function wash(ctx: CanvasRenderingContext2D, width: number, start: number, end: number, color: string, fadeIn = false) {
  const gradient = ctx.createLinearGradient(0, start, 0, end)
  gradient.addColorStop(fadeIn ? 1 : 0, color)
  gradient.addColorStop(fadeIn ? 0 : 1, 'transparent')
  ctx.fillStyle = gradient
  ctx.fillRect(0, start, width, end - start)
}

export type LoadedArtwork = Readonly<Record<string, HTMLImageElement>>

export async function loadArtwork(art?: Layout['artwork']): Promise<LoadedArtwork> {
  const bundled = Object.fromEntries(Object.entries(approvedFurnitureArt).map(([id, entry]) => [furnitureArtKey(id, 0), entry.url]))
  const results = await Promise.all(Object.entries({ ...bundled, ...art }).map(async ([key, url]) => {
    try { return [key, await loadImage(url)] as const }
    catch { return undefined }
  }))
  return Object.fromEntries(results.filter(entry => entry !== undefined))
}

const bands = {
  sky: [0, .44], background: [.12, .47], middle: [.36, .91], foreground: [.75, 1],
} as const

function terrainImage(art: LoadedArtwork | undefined, layout: Layout, layer: TerrainLayer) {
  return art?.[terrainArtKey(layer, layout.terrain[layer])]
}

function coverBand(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, top: number, height: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, width, height)
  ctx.clip()
  ctx.translate(0, top)
  cover(ctx, image, width, height)
  ctx.restore()
}

function drawTerrain(ctx: CanvasRenderingContext2D, width: number, height: number, layout: Layout,
  background?: HTMLImageElement, art?: LoadedArtwork) {
  ctx.fillStyle = '#c5e3b1'
  ctx.fillRect(0, 0, width, height)
  if (background) cover(ctx, background, width, height)
  const { terrain } = layout
  if (terrain.sky === 1) wash(ctx, width, 0, height * .55, '#82ccf6a3')
  if (terrain.sky === 2) {
    wash(ctx, width, 0, height, '#46336dbd')
    ctx.fillStyle = '#fff4c8'
    for (let i = 0; i < 28; i++) {
      const x = width * (((i * 37) % 101) / 101)
      const y = height * (((i * 17) % 31) / 98)
      ctx.fillRect(x, y, 2 + i % 2, 2 + i % 2)
    }
  }
  if (terrain.background === 1) wash(ctx, width, height * .16, height * .49, '#f7a9d982')
  if (terrain.middle === 1) wash(ctx, width, height * .38, height, '#f6dd7473')
  if (terrain.middle === 2) wash(ctx, width, height * .37, height, '#ecaed582')
  if (terrain.foreground === 1) wash(ctx, width, height * .72, height, '#ffe6a2b8', true)
  if (terrain.sky === 3) wash(ctx, width, 0, height * .68, '#41234cda')
  if (terrain.background === 2) wash(ctx, width, height * .18, height * .56, '#81558386')
  if (terrain.middle === 3) wash(ctx, width, height * .36, height, '#b5825b9c')
  if (terrain.foreground === 2) wash(ctx, width, height * .76, height, '#986949b4', true)
  for (const layer of Object.keys(bands) as (keyof typeof bands)[]) {
    const image = terrainImage(art, layout, layer)
    if (!image) continue
    const [start, end] = bands[layer]
    coverBand(ctx, image, width, height * start, height * (end - start))
  }
}

function drawDeck(ctx: CanvasRenderingContext2D, board: ReturnType<typeof boardFor>, deck: number) {
  const { x, y, size, cell } = board
  ctx.fillStyle = ['transparent', '#f4e5d8cc', '#b1d1ecc9', '#d6af87cf', '#76556ce0'][deck]
  ctx.fillRect(x, y + size - cell * 9, size, cell * 9)
  ctx.strokeStyle = '#70607053'
  ctx.lineWidth = 1
  for (let row = 1; row < 5; row++) {
    const line = y + size - row * cell * 2
    ctx.beginPath()
    ctx.moveTo(x, line)
    ctx.lineTo(x + size, line)
    ctx.stroke()
  }
}

function drawFence(ctx: CanvasRenderingContext2D, board: ReturnType<typeof boardFor>, fence: number) {
  const { x, y, size, cell } = board
  ctx.save()
  if (fence !== 2) {
    ctx.fillStyle = fence === 3 ? '#6c4c64' : '#ffedf3'
    ctx.fillRect(x - 4, y - cell * .8, size + 8, cell * .64)
  }
  for (let i = 0; i <= 12; i++) {
    const u = x + i * size / 12
    if (fence !== 2) {
      ctx.fillStyle = fence === 3 ? '#946e87' : '#f6a7c4'
      ctx.beginPath()
      ctx.roundRect(u - cell * .22, y - cell * 1.15, cell * .44, cell * 1.3, cell * .2)
      ctx.fill()
    } else {
      ctx.fillStyle = '#fff3b2'
      ctx.font = String(Math.max(8, cell * 1.45)) + 'px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('✦', u, y - cell * .28)
    }
  }
  ctx.restore()
}

type Board = ReturnType<typeof boardFor>
type RenderOptions = {
  width: number; height: number; view: View; layout: Layout; grid: boolean
  background?: HTMLImageElement; artwork?: LoadedArtwork; photo?: HTMLImageElement
  illustrations?: HTMLImageElement; footprints?: boolean
  corners?: Corners; aligning?: boolean
  selected?: string | null; ghost?: Piece; invalid?: boolean
  candidateTiles?: readonly Point[]; halfTile?: boolean
}

function trace(ctx: CanvasRenderingContext2D, board: Board, x: number, y: number, w: number, h: number) {
  const a = board.project(x, y)
  const b = board.project(x + w, y)
  const c = board.project(x + w, y + h)
  const d = board.project(x, y + h)
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.lineTo(c.x, c.y)
  ctx.lineTo(d.x, d.y)
  ctx.closePath()
}

export function renderScene(ctx: CanvasRenderingContext2D, options: RenderOptions) {
  const { width, height, view, layout, grid, background, artwork, photo, illustrations, footprints, aligning, selected, ghost, invalid, candidateTiles, halfTile } = options
  const corners = options.corners ?? layout.screenshot?.corners
  const capture = photo && corners ? { image: photo, corners } : undefined
  const board = boardFor(width, height, view, capture)
  const { x, y, size, cell } = board
  if (capture) {
    const frame = screenshotFrame(width, height, view, capture.image)
    ctx.fillStyle = '#3d3345'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(capture.image, frame.x, frame.y, frame.w, frame.h)
  } else {
    drawTerrain(ctx, width, height, layout, background, artwork)
    ctx.fillStyle = grid ? '#e7f7ca44' : '#ffffff09'
    ctx.fillRect(x, y, size, size)
    const deckImage = terrainImage(artwork, layout, 'deck')
    if (deckImage && layout.terrain.deck) ctx.drawImage(deckImage, x, y + size - cell * 9, size, cell * 9)
    else if (layout.terrain.deck) drawDeck(ctx, board, layout.terrain.deck)
  }
  const { fixed, removable } = mapObstacles(layout.placementMap)
  const custom = customObstacles(layout)

  ctx.save()
  ctx.globalAlpha = capture ? layout.screenshot?.opacity ?? .72 : 1
  const showGrid = grid || aligning
  if (showGrid) {
    const step = halfTile ? 1 : 2
    ctx.beginPath()
    for (let k = step; k < GRID_SIZE; k += step) {
      const top = board.project(k, 0)
      const bottom = board.project(k, GRID_SIZE)
      const left = board.project(0, k)
      const right = board.project(GRID_SIZE, k)
      ctx.moveTo(top.x, top.y)
      ctx.lineTo(bottom.x, bottom.y)
      ctx.moveTo(left.x, left.y)
      ctx.lineTo(right.x, right.y)
    }
    ctx.strokeStyle = capture ? '#fffdfddd' : '#55795165'
    ctx.lineWidth = .9
    ctx.stroke()
    ctx.beginPath()
    trace(ctx, board, 0, 0, GRID_SIZE, GRID_SIZE)
    ctx.strokeStyle = capture ? '#ffdcf2' : '#faffeb'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  for (const [cells, color] of [
    [custom.boundary, '#292936a5'], [fixed, '#49375485'], [removable, '#bd7b46a0'],
    [custom.removable, '#bd7b46a0'], [layout.blocked, '#765f8da1'],
  ] as const) {
    if (!showGrid && cells !== layout.blocked) continue
    ctx.fillStyle = color
    ctx.beginPath()
    for (const blocked of cells) trace(ctx, board, blocked % GRID_SIZE, Math.floor(blocked / GRID_SIZE), 1, 1)
    ctx.fill()
  }
  if (candidateTiles) {
    ctx.fillStyle = '#fff8fed1'
    const step = halfTile ? 1 : 2
    ctx.beginPath()
    for (const point of candidateTiles) trace(ctx, board, Math.floor(point.x / step) * step, Math.floor(point.y / step) * step, step, step)
    ctx.fill()
  }
  ctx.restore()
  if (!capture) {
    const fenceImage = terrainImage(artwork, layout, 'fence')
    if (fenceImage && layout.terrain.fence) ctx.drawImage(fenceImage, x, y - cell * 1.65, size, cell * 1.8)
    else if (layout.terrain.fence) drawFence(ctx, board, layout.terrain.fence)
  }

  const pieces = layout.items.filter(item => item.id !== ghost?.id).map(piece => ({ piece, rect: footprint(piece)! }))
    .sort((a, b) => a.rect.y + a.rect.height - b.rect.y - b.rect.height)
  ctx.save()
  ctx.beginPath()
  trace(ctx, board, 0, 0, GRID_SIZE, GRID_SIZE)
  ctx.clip()
  for (const { piece } of pieces) drawPiece(ctx, piece, board, artwork, illustrations, piece.id === selected, false, Boolean(footprints))
  if (ghost) drawPiece(ctx, ghost, board, artwork, illustrations, true, Boolean(invalid), Boolean(footprints))
  ctx.restore()

  if (aligning && capture) {
    ctx.font = '700 13px Nunito, sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    for (const [index, point] of [[0, 0], [GRID_SIZE, 0], [GRID_SIZE, GRID_SIZE], [0, GRID_SIZE]].entries()) {
      const handle = board.project(point[0], point[1])
      ctx.beginPath()
      ctx.arc(handle.x, handle.y, 12, 0, Math.PI * 2)
      ctx.fillStyle = '#a84078'
      ctx.fill()
      ctx.strokeStyle = '#fff0f8'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.fillText(String(index + 1), handle.x, handle.y + .5)
    }
  }
}

function pieceBox(piece: Piece, board: Board) {
  const rect = footprint(piece)
  if (!rect) return
  const { x, y, width, height } = rect
  const corners: Corners = [board.project(x, y), board.project(x + width, y),
    board.project(x + width, y + height), board.project(x, y + height)]
  return { rect, bounds: cornerBounds(corners), center: board.project(x + width / 2, y + height / 2) }
}

export function artworkContains(piece: Piece, point: Point, board: Board) {
    const box = pieceBox(piece, board)
  if (!box) return false
  const { bounds } = box
  return point.x >= bounds.left - 6 && point.x <= bounds.left + bounds.width + 6 &&
    point.y >= bounds.top - Math.max(bounds.height * .55, 10) && point.y <= bounds.top + bounds.height
}

function drawPiece(ctx: CanvasRenderingContext2D, piece: Piece, board: Board, artwork: LoadedArtwork | undefined,
  illustrations: HTMLImageElement | undefined, highlight: boolean, invalid: boolean, footprints: boolean) {
  const item = catalogById.get(piece.itemId)
  const box = pieceBox(piece, board)
  if (!item || !box) return
  const { rect, bounds, center } = box
  const custom = !footprints && artwork && resolveFurnitureArt(piece, artwork)
  if (highlight || footprints) {
    ctx.fillStyle = invalid ? '#eb6b919c' : highlight ? '#fff0f5cc' : '#fff2f9bb'
    ctx.strokeStyle = invalid ? '#ac2f5a' : highlight ? '#b64782' : '#a55c8ad4'
    ctx.lineWidth = highlight ? 2 : 1
    ctx.beginPath()
    trace(ctx, board, rect.x, rect.y, rect.width, rect.height)
    ctx.fill()
    ctx.stroke()
  }
  if (custom) {
    const { image, angle } = custom
    const sideways = angle === 90 || angle === 270
    const maxWidth = Math.max((sideways ? bounds.height : bounds.width) * 1.18, board.cell * 3.5)
    const maxHeight = Math.max((sideways ? bounds.width : bounds.height) * 1.62, board.cell * 4.4)
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height)
    const w = image.width * scale
    const h = image.height * scale
    ctx.save()
    ctx.translate(center.x, center.y)
    ctx.rotate(angle * Math.PI / 180)
    ctx.globalAlpha = invalid ? .65 : 1
    ctx.drawImage(image, -w / 2, -h * .64, w, h)
    ctx.restore()
  } else if (!footprints && illustrations) {
    const [sx, sy, sw, sh] = placeholderSprite(item)
    const sideways = piece.rotation === 90 || piece.rotation === 270
    const maxWidth = Math.max((sideways ? bounds.height : bounds.width) * 1.12, board.cell * 3.7)
    const maxHeight = Math.max((sideways ? bounds.width : bounds.height) * 1.55, board.cell * 4.55)
    const scale = Math.min(maxWidth / sw, maxHeight / sh)
    const w = sw * scale
    const h = sh * scale
    ctx.save()
    ctx.translate(center.x, center.y)
    ctx.rotate(piece.rotation * Math.PI / 180)
    ctx.globalAlpha = invalid ? .65 : 1
    ctx.drawImage(illustrations, sx, sy, sw, sh, -w / 2, -h * .64, w, h)
    ctx.restore()
  } else if (bounds.width >= 8 && bounds.height >= 6) {
    const initials = item.name.split(/[ -]+/).slice(0, 4).map(part => part[0]).join('')
    ctx.fillStyle = '#703759'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 ' + Math.min(13, Math.max(6.5, bounds.height * .62)) + 'px Nunito, sans-serif'
    ctx.fillText(initials, center.x, center.y, Math.max(5, bounds.width - 2))
  }
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function exportPng(layout: Layout, grid: boolean, filename: string, footprints = false) {
  const width = 1500
  const height = 1100
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('PNG export is unavailable in this browser.')
  const [background, photo, artwork, illustrations] = await Promise.all([
    loadImage(layout.background ?? meadowUrl),
    layout.screenshot ? loadImage(layout.screenshot.image) : undefined,
    loadArtwork(layout.artwork),
    loadImage(spriteUrl).catch(() => undefined),
  ])
  renderScene(ctx, { width, height, layout, view: fitView, grid, background, photo, artwork, illustrations, footprints })
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('The PNG could not be created.')), 'image/png'))
  download(blob, filename)
}

export function readBackground(file: File) {
  return readLocalImage(file, 'background')
}

export async function readLocalImage(file: File, type: 'background' | 'furniture' | 'terrain' | 'screenshot') {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 15_000_000) {
    throw new Error('Choose a PNG, JPG or WebP image under 15 MB.')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const longestEdge = type === 'furniture' ? 540 : type === 'screenshot' ? 1600 : 1100
    const ratio = Math.min(1, longestEdge / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('The background could not be prepared.')
    if (type === 'background') {
      ctx.fillStyle = '#f8effa'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = type === 'background' ? canvas.toDataURL('image/jpeg', .78) : canvas.toDataURL('image/webp', .86)
    if (data.length > 1_400_000) throw new Error('This image is too large after resizing. Choose a smaller image.')
    return data
  } finally {
    URL.revokeObjectURL(url)
  }
}
