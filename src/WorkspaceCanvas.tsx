import { approvedFurnitureArt, spriteUrl } from './furniture-art'
import { resolveFurnitureArt } from './model'
import { useEffect, useRef, useState, type DragEvent, type PointerEvent } from 'react'
import { Expand, Hand, Minus, Plus } from 'lucide-react'
import { moveCorners, validCorners, type Corners } from './calibration'
import { catalogById } from './catalog'
import { footprint, GRID_SIZE, placementError, usableHalfTiles, type Layout, type Piece, type Point } from './model'
import { artworkContains, boardFor, fitView, loadArtwork, loadImage, meadowUrl, renderScene, screenshotFrame, type LoadedArtwork, type View } from './scene'

export const itemDragType = 'application/x-dreamland-furniture'

type Gesture =
  | { type: 'pan'; start: Point; view: View }
  | { type: 'pinch'; start: Point; distance: number; view: View }
  | { type: 'piece'; piece: Piece; offset: Point; start: Point }
  | { type: 'place' }
  | { type: 'reserve'; points: Point[] }
  | { type: 'align'; corner: number; start: Point; before: Corners }

type Props = {
  layout: Layout; selected: string | null; armed: Piece | null; grid: boolean
  mode: 'select' | 'pan' | 'reserve'; layoutId: string
  onSelect: (id: string | null) => void
  onDrop: (piece: Piece) => void
  onCatalogDrop: (id: string, point: Point) => void
  onReserve: (points: Point[]) => void
  halfTile: boolean
  footprints: boolean
  aligning: boolean
  onAlign: (corners: Corners) => void
  effects: { hearts: boolean; stars: boolean }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const limitZoom = (value: number) => Math.min(3, Math.max(.6, value))

function useImage(url?: string) {
  const [loaded, setLoaded] = useState<{ url: string; image: HTMLImageElement }>()
  useEffect(() => {
    let live = true
    if (!url) return
    loadImage(url).then(image => { if (live) setLoaded({ url, image }) }).catch(() => {
      if (live) setLoaded(undefined)
    })
    return () => { live = false }
  }, [url])
  return loaded && loaded.url === url ? loaded.image : undefined
}

export function WorkspaceCanvas({ layout, selected, armed, grid, mode, layoutId, onSelect, onDrop, onCatalogDrop, onReserve, halfTile, footprints, aligning, onAlign, effects }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const [dragged, setDragged] = useState<Piece>()
  const [hover, setHover] = useState<Point>()
  const [brush, setBrush] = useState<readonly Point[]>([])
  const [artwork, setLoadedArtwork] = useState<LoadedArtwork>()
  const [draft, setDraft] = useState<Corners>()
  const draftRef = useRef<Corners | undefined>(undefined)
  const [view, setView] = useState<View>(fitView)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const background = useImage(layout.background ?? meadowUrl)
  const illustrations = useImage(spriteUrl)
  const photo = useImage(layout.screenshot?.image)
  const corners = draft ?? layout.screenshot?.corners
  const capture = photo && corners ? { image: photo, corners } : undefined

  useEffect(() => {
    setView(fitView)
  }, [layout.screenshot?.image])

  useEffect(() => {
    let live = true
    setLoadedArtwork(undefined)
    void loadArtwork(layout.artwork).then(images => { if (live) setLoadedArtwork(images) })
    return () => { live = false }
  }, [layout.artwork])


  useEffect(() => {
    const canvas = canvasRef.current!
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  const board = boardFor(size.width, size.height, view, capture)
  const cellPoint = (point: Point) => board.inverse(point.x, point.y)
  const toCell = (point: Point) => {
    const { x, y } = cellPoint(point)
    return { x: Math.floor(x), y: Math.floor(y) }
  }
  const inBoard = (point: Point) => point.x >= 0 && point.y >= 0 && point.x < GRID_SIZE && point.y < GRID_SIZE
  const candidate = !aligning && mode === 'select' && armed && hover && inBoard(hover) ? { ...armed, ...hover } : undefined
  const ghost = dragged ?? candidate
  const invalid = ghost ? Boolean(placementError(layout, ghost)) : false
  const candidateTiles = !aligning && mode === 'reserve' ? (brush.length ? brush : hover && inBoard(hover) ? [hover] : undefined) : undefined

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')
    if (!ctx || !size.width || !size.height) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const pixelWidth = Math.round(size.width * dpr)
    const pixelHeight = Math.round(size.height * dpr)
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    renderScene(ctx, { ...size, view, layout, grid, background, photo, corners, aligning, artwork, illustrations, footprints, selected, ghost, invalid, candidateTiles, halfTile })
  }, [size, view, layout, grid, background, photo, corners, aligning, artwork, illustrations, footprints, selected, ghost, invalid, candidateTiles, halfTile])

  function zoomAround(start: View, nextZoom: number, from: Point, to = from) {
    const zoom = limitZoom(nextZoom)
    const ratio = zoom / start.zoom
    const cx = size.width / 2
    const cy = size.height * .537
    return { zoom, x: to.x - cx - (from.x - cx - start.x) * ratio, y: to.y - cy - (from.y - cy - start.y) * ratio }
  }

  useEffect(() => {
    const canvas = canvasRef.current!
    const wheel = (event: WheelEvent) => {
      if (document.activeElement !== canvas && !event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const point = { x: event.clientX - rect.left, y: event.clientY - rect.top }
      setView(current => zoomAround(current, current.zoom * (event.deltaY > 0 ? .9 : 1.11), point))
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => canvas.removeEventListener('wheel', wheel)
  }, [size])

  function position(event: PointerEvent<HTMLCanvasElement> | DragEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function startPointer(event: PointerEvent<HTMLCanvasElement>) {
    if ((event.button !== 0 && event.button !== 1) || pointers.current.size >= 2) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    const point = position(event)
    pointers.current.set(event.pointerId, point)
    if (pointers.current.size >= 2) {
      const [a, b] = pointers.current.values()
      setDragged(undefined)
      setHover(undefined)
      setBrush([])
      setDraft(undefined)
      draftRef.current = undefined
      gesture.current = { type: 'pinch', start: midpoint(a, b), distance: Math.max(1, distance(a, b)), view }
      return
    }
    if (aligning && capture && event.button !== 1) {
      const handles = [[0, 0], [GRID_SIZE, 0], [GRID_SIZE, GRID_SIZE], [0, GRID_SIZE]]
      const corner = handles.findIndex(([x, y]) => distance(point, board.project(x, y)) <= 22)
      gesture.current = corner >= 0 || inBoard(cellPoint(point))
        ? { type: 'align', corner, start: point, before: capture.corners }
        : { type: 'pan', start: point, view }
      return
    }
    if (mode === 'pan' || event.button === 1) {
      gesture.current = { type: 'pan', start: point, view }
      return
    }
    if (mode === 'reserve' || armed) {
      const tile = toCell(point)
      if (mode === 'reserve') {
        const points = inBoard(tile) ? [tile] : []
        gesture.current = { type: 'reserve', points }
        setBrush(points)
      } else {
        gesture.current = { type: 'place' }
      }
      setHover(tile)
      return
    }
    const tile = cellPoint(point)
    const candidates = [...layout.items].reverse()
    const match = candidates.find(piece => {
      const rect = footprint(piece)!
      return tile.x >= rect.x && tile.y >= rect.y && tile.x < rect.x + rect.width && tile.y < rect.y + rect.height
    }) ?? candidates.find(piece => !footprints && inBoard(tile) && artworkContains(piece, point, board)) ?? candidates.find(piece => {
      const rect = footprint(piece)!
      const margin = 5 / board.cell
      return tile.x > rect.x - margin && tile.y > rect.y - margin && tile.x < rect.x + rect.width + margin && tile.y < rect.y + rect.height + margin
    })
    onSelect(match?.id ?? null)
    if (match) {
      gesture.current = { type: 'piece', piece: match, start: point, offset: { x: tile.x - match.x, y: tile.y - match.y } }
    } else {
      gesture.current = { type: 'pan', start: point, view }
    }
  }

  function snapMove(point: Point, current: Extract<Gesture, { type: 'piece' }>) {
    const tile = cellPoint(point)
    return { ...current.piece, x: Math.round(tile.x - current.offset.x), y: Math.round(tile.y - current.offset.y) }
  }

  function extendBrush(current: Extract<Gesture, { type: 'reserve' }>, tile: Point) {
    if (!inBoard(tile)) return
    const last = current.points.at(-1)
    if (!last) { current.points.push(tile); return }
    const length = Math.max(Math.abs(last.x - tile.x), Math.abs(last.y - tile.y))
    for (let i = 1; i <= length; i++) {
      const ratio = i / length
      current.points.push({ x: Math.round(last.x + (tile.x - last.x) * ratio), y: Math.round(last.y + (tile.y - last.y) * ratio) })
    }
  }

  function movePointer(event: PointerEvent<HTMLCanvasElement>) {
    const point = position(event)
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, point)
    const current = gesture.current
    if (current?.type === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = pointers.current.values()
      setView(zoomAround(current.view, current.view.zoom * distance(a, b) / current.distance, current.start, midpoint(a, b)))
    } else if (current?.type === 'align' && photo && pointers.current.has(event.pointerId)) {
      const frame = screenshotFrame(size.width, size.height, view, photo)
      const dx = (point.x - current.start.x) / frame.w
      const dy = (point.y - current.start.y) / frame.h
      const next = current.corner < 0 ? moveCorners(current.before, dx, dy) : current.before.map((corner, index) =>
        index === current.corner ? { x: corner.x + dx, y: corner.y + dy } : corner)
      if (validCorners(next)) {
        draftRef.current = next
        setDraft(next)
      }
    } else if (current?.type === 'pan' && pointers.current.has(event.pointerId)) {
      setView({ ...current.view, x: current.view.x + point.x - current.start.x, y: current.view.y + point.y - current.start.y })
    } else if (current?.type === 'piece' && pointers.current.has(event.pointerId)) {
      if (distance(point, current.start) > 3) setDragged(snapMove(point, current))
    } else if (current?.type === 'reserve' && pointers.current.has(event.pointerId)) {
      extendBrush(current, toCell(point))
      setBrush([...current.points])
    } else if (armed || mode === 'reserve') {
      setHover(toCell(point))
    }
  }

  function endPointer(event: PointerEvent<HTMLCanvasElement>, cancel: boolean) {
    if (!pointers.current.delete(event.pointerId)) return
    const current = gesture.current
    if (current?.type === 'pinch' && pointers.current.size === 1) {
      gesture.current = { type: 'pan', start: [...pointers.current.values()][0], view }
      return
    }
    if (!pointers.current.size) gesture.current = null
    if (!cancel) {
      const point = position(event)
      const tile = toCell(point)
      if (current?.type === 'align' && draftRef.current && draftRef.current !== current.before) onAlign(draftRef.current)
      if (current?.type === 'piece' && distance(point, current.start) > 3) onDrop(snapMove(point, current))
      if (current?.type === 'place' && armed && inBoard(tile)) onDrop({ ...armed, ...tile })
      if (current?.type === 'reserve') {
        extendBrush(current, tile)
        if (current.points.length) onReserve(current.points)
      }
    }
    setDragged(undefined)
    setHover(undefined)
    setBrush([])
    setDraft(undefined)
    draftRef.current = undefined
  }

  function catalogDrop(event: DragEvent<HTMLCanvasElement>) {
    const id = event.dataTransfer.getData(itemDragType)
    if (aligning || !catalogById.has(id)) return
    event.preventDefault()
    const point = toCell(position(event))
    if (inBoard(point)) onCatalogDrop(id, point)
  }

  return <div className="scene" data-layout={layoutId}>
    <canvas ref={canvasRef} className={aligning || mode === 'pan' ? 'pan-canvas' : mode === 'reserve' || armed ? 'precise-canvas' : ''}
      tabIndex={0} aria-label="Campsite placement grid" aria-describedby="workspace-help"
      onPointerDown={startPointer} onPointerMove={movePointer}
      onPointerUp={event => endPointer(event, false)} onPointerCancel={event => endPointer(event, true)}
      onLostPointerCapture={event => endPointer(event, true)}
      onPointerLeave={() => { if (!gesture.current) setHover(undefined) }}
      onDragOver={event => {
        if (event.dataTransfer.types.includes(itemDragType)) {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
        }
      }} onDrop={catalogDrop} />
    {(effects.hearts || effects.stars) && <div className="scene-v2-effects" aria-hidden="true">
      {effects.hearts && <><span className="float-heart scene-heart-one">♥</span><span className="float-heart scene-heart-two">♥</span></>}
      {effects.stars && <><span className="twinkle scene-star-one">✦</span><span className="twinkle scene-star-two">✧</span></>}
    </div>}
    <div className="scene-label"><span className="scene-dot" />{layout.placementMap?.map === 'spooky-2018' || layout.blocked.length || layout.terrainBoundary?.length || layout.removableObstacles?.length
      ? usableHalfTiles(layout) / 4 + ' usable tiles' : '24 × 24 tiles'}</div>
    {!footprints && (layout.items.some(item => !resolveFurnitureArt(item, artwork ?? {})) ||
      (armed && !approvedFurnitureArt[armed.itemId] && !resolveFurnitureArt(armed, artwork ?? {}))) &&
      <span className="scene-placeholder-note">Includes placeholders</span>}
    <div className="scene-controls" aria-label="Map zoom">
      <button title="Zoom out" aria-label="Zoom out" onClick={() => setView(current => ({ ...current, zoom: limitZoom(current.zoom / 1.2) }))}><Minus size={16} /></button>
      <output aria-label="Zoom level">{Math.round(view.zoom * 100)}%</output>
      <button title="Zoom in" aria-label="Zoom in" onClick={() => setView(current => ({ ...current, zoom: limitZoom(current.zoom * 1.2) }))}><Plus size={16} /></button>
      <button title="Fit to campsite" aria-label="Fit to campsite" onClick={() => setView(fitView)}><Expand size={15} /></button>
    </div>
    {!aligning && mode === 'pan' && <div className="canvas-instruction"><Hand size={14} /> Drag to pan</div>}
  </div>
}
