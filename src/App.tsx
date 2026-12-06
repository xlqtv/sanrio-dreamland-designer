import { wikiFurnitureFiles } from './wiki-furniture-files'
import { approvedFurnitureArt } from './furniture-art'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDownToLine, Check, ChevronDown, CircleHelp, Cloud, Copy, ExternalLink, FileDown, FolderOpen, Flower2, Grid3X3, Hand,
  Heart, Image, ImagePlus, Maximize, Minimize, MousePointer2, Pencil, Plus, Redo2, RotateCw, ScanLine, Settings2, Sofa, Sparkles, SquareDashed,
  Tent, Trash2, Undo2, Upload, X } from 'lucide-react'
import { CAMPSITE_SOURCE, catalogById, footprintNote, FULL_LIST, NINTENDO_EVENTS, spookyTerrain,
  terrainLabels, terrainOptions, terrainReference, WIKI, type TerrainLayer } from './catalog'
import { customMap, SPOOKY_MAP_SOURCE, type CampsiteMap } from './campsite-map'
import { defaultAlignment, type ScreenshotAlignment } from './calibration'
import { ScreenshotControls } from './ScreenshotControls'
import { Catalog, SidePanel } from './Panels'
import { WorkspaceCanvas } from './WorkspaceCanvas'
import { commit, emptyLayout, footprint, furnitureArtKey, GRID_SIZE, historyFor, initialLibrary, ITEM_LIMIT, loadLibrary, MAX_EXPORT_BYTES, nearestFree, paintReserved, place,
  placementError, readExport, redo, remove, saveLibrary, setArtwork, setPlacementMap, terrainArtKey, turn, undo, updateLayout, writeExport,
  type Layout, type Library, type NamedLayout, type Piece, type Point, type RestrictionBrush, type Rotation } from './model'
import { download, exportPng, readBackground, readLocalImage } from './scene'

type AppState = { library: Library; history: ReturnType<typeof historyFor>; recovered: boolean }
type DialogKind = 'layouts' | 'export' | 'settings' | 'sources' | 'artwork'
type ArtTarget = { type: 'furniture'; itemId: string } | { type: 'terrain'; layer: TerrainLayer; option: number }
type NameAction = 'new' | 'copy' | 'rename'

function startingState(): AppState {
  let library: Library
  let recovered = false
  try { library = loadLibrary(window.localStorage) ?? initialLibrary() }
  catch { library = initialLibrary(); recovered = true }
  const active = library.layouts.find(entry => entry.id === library.activeId)!
  return { library, history: historyFor(active.layout), recovered }
}

function uid() {
  return globalThis.crypto.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}

function Dialog({ title, children, onClose, message }: { title: string; children: ReactNode; onClose: () => void; message?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="dialog" aria-label={title} onCancel={onClose} onClick={event => {
    if (event.target === event.currentTarget) {
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
    }
  }}>
    <div className="dialog-title"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></div>
    {children}
    {message && <p className="dialog-message" role="status">{message}</p>}
  </dialog>
}

function Hearts({ mouse, touch }: { mouse: boolean; touch: boolean }) {
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let last = 0
    const emit = (event: PointerEvent) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !(event.type === 'pointerup' ? touch && event.pointerType === 'touch' : mouse && event.pointerType === 'mouse' && !event.buttons)) return
      const now = performance.now()
      if (now - last < 92) return
      last = now
      const particle = document.createElement('span')
      particle.textContent = '♥'
      particle.style.left = event.clientX + 'px'
      particle.style.top = event.clientY + 'px'
      layer.current?.appendChild(particle)
      particle.addEventListener('animationend', () => particle.remove(), { once: true })
    }
    window.addEventListener('pointermove', emit, { passive: true })
    window.addEventListener('pointerup', emit, { passive: true })
    return () => {
      window.removeEventListener('pointermove', emit)
      window.removeEventListener('pointerup', emit)
      layer.current?.replaceChildren()
    }
  }, [mouse, touch])
  return <div className="heart-layer" ref={layer} aria-hidden="true" />
}

function Bow() {
  return <span className="bow" aria-hidden="true"><i /><b /><i /></span>
}

const moves: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}

function visualDefaults() {
  try {
    const stored = JSON.parse(localStorage.getItem('sanrio-dreamland.effects') ?? '{}')
    return { mouse: stored?.mouse !== false, touch: stored?.touch === true,
      hearts: stored?.hearts ?? stored?.decorations !== false, stars: stored?.stars ?? stored?.decorations !== false }
  } catch { return { mouse: true, touch: false, hearts: true, stars: true } }
}

export default function App() {
  const [state, setState] = useState(startingState)
  const [saveError, setSaveError] = useState('')
  const [message, setMessage] = useState('')
  const [selection, setSelection] = useState<string | null>(null)
  const [armed, setArmed] = useState<Piece | null>(null)
  const [mode, setMode] = useState<'select' | 'pan' | 'reserve'>('select')
  const [grid, setGrid] = useState(true)
  const [sideTab, setSideTab] = useState<'terrain' | 'checklist'>('terrain')
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const [nameAction, setNameAction] = useState<NameAction | null>(null)
  const [name, setName] = useState('')
  const [exporting, setExporting] = useState(false)
  const [effects, setEffects] = useState(visualDefaults)
  const [focused, setFocused] = useState(false)
  const [halfTile, setHalfTile] = useState(false)
  const [brush, setBrush] = useState<RestrictionBrush>('blocked')
  const [aligning, setAligning] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [footprints, setFootprints] = useState(() => {
    try { return localStorage.getItem('sanrio-dreamland.furniture-view') === 'footprints' }
    catch { return false }
  })
  const [artTarget, setArtTarget] = useState<ArtTarget>()
  const [artAngle, setArtAngle] = useState<Rotation>(0)
  const appRef = useRef<HTMLDivElement>(null)
  const nativeFullscreen = useRef(false)
  const artRef = useRef<HTMLInputElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const backgroundRef = useRef<HTMLInputElement>(null)
  const screenshotRef = useRef<HTMLInputElement>(null)
  const workspaceRef = useRef<HTMLElement>(null)
  const active = state.library.layouts.find(entry => entry.id === state.library.activeId)!
  const layout = state.history.present
  const selected = layout.items.find(piece => piece.id === selection)
  const selectedItem = selected ? catalogById.get(selected.itemId) : undefined
  const armedItem = armed ? catalogById.get(armed.itemId) : undefined
  const targetItem = artTarget?.type === 'furniture' ? catalogById.get(artTarget.itemId) : undefined
  const artKey = artTarget?.type === 'furniture' ? furnitureArtKey(artTarget.itemId, artAngle)
    : artTarget ? terrainArtKey(artTarget.layer, artTarget.option) : undefined
  const localArt = artKey ? layout.artwork?.[artKey] : undefined
  const wikiFile = targetItem && wikiFurnitureFiles[targetItem.id]
  const approvedArt = targetItem && approvedFurnitureArt[targetItem.id]

  useEffect(() => {
    try { localStorage.setItem('sanrio-dreamland.furniture-view', footprints ? 'footprints' : 'images') }
    catch { /* The view remains available for the current session. */ }
  }, [footprints])

  useEffect(() => {
    const handle = () => {
      if (document.fullscreenElement === appRef.current) nativeFullscreen.current = true
      else if (nativeFullscreen.current) {
        nativeFullscreen.current = false
        setFocused(false)
      }
    }
    document.addEventListener('fullscreenchange', handle)
    return () => document.removeEventListener('fullscreenchange', handle)
  }, [])

  async function toggleFullscreen() {
    if (focused) {
      setFocused(false)
      if (document.fullscreenElement === appRef.current) await document.exitFullscreen().catch(() => {})
      return
    }
    setFocused(true)
    appRef.current?.scrollTo({ top: 0 })
    try { await appRef.current?.requestFullscreen?.({ navigationUI: 'hide' }) }
    catch { /* The CSS fullscreen view also works without browser fullscreen permission. */ }
  }


  useEffect(() => {
    if (state.recovered) {
      setSaveError('Stored layouts could not be read. Export this layout to keep a copy.')
      return
    }
    try { saveLibrary(window.localStorage, state.library); setSaveError('') }
    catch { setSaveError('Local storage is full or unavailable. Export this layout to keep a copy.') }
  }, [state.library, state.recovered])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 4400)
    return () => window.clearTimeout(timer)
  }, [message])

  useEffect(() => {
    try { localStorage.setItem('sanrio-dreamland.effects', JSON.stringify(effects)) }
    catch { /* Effects still work for this session. */ }
  }, [effects])

  function revise(change: (layout: Layout) => Layout, layoutId = active.id) {
    setState(current => {
      if (current.library.activeId !== layoutId) {
        const target = current.library.layouts.find(entry => entry.id === layoutId)
        return target ? { ...current, library: updateLayout(current.library, layoutId, { layout: change(target.layout) }) } : current
      }
      const history = commit(current.history, change(current.history.present))
      if (history === current.history) return current
      return { ...current, history, library: updateLayout(current.library, layoutId, { layout: history.present }) }
    })
  }

  function travel(direction: 'undo' | 'redo') {
    setArmed(null)
    setState(current => {
      const history = (direction === 'undo' ? undo : redo)(current.history)
      if (history === current.history) return current
      return { ...current, history, library: updateLayout(current.library, current.library.activeId, { layout: history.present }) }
    })
  }

  function applyPiece(piece: Piece) {
    const error = placementError(layout, piece)
    if (error) { setMessage(error); return }
    revise(current => place(current, piece))
    setSelection(piece.id)
    setArmed(null)
    setMode('select')
    setMessage('')
  }

  function chooseItem(id: string) {
    setAligning(false)
    const item = catalogById.get(id)
    if (!item?.verified) {
      setMessage(item?.category === 'Amenity' ? 'Amenities use separate spaces. Use Reserve tiles to mark them.' : 'This indoor surface is listed for reference.')
      return
    }
    if (layout.items.length >= ITEM_LIMIT) { setMessage('The campsite is at its 100-item limit.'); return }
    setSelection(null)
    setMode('select')
    setArmed(current => current?.itemId === id ? null : { id: uid(), itemId: id, rotation: 0, x: 0, y: 0 })
    if (window.matchMedia('(max-width: 820px)').matches) workspaceRef.current?.scrollIntoView({ block: 'start' })
  }

  function addNearest(piece: Piece, origin: Point) {
    const next = nearestFree(layout, piece, origin)
    if (next) applyPiece(next)
    else setMessage('There is no available space for this item.')
  }

  function rotateSelected() {
    if (armed) setArmed(turn(armed))
    else if (selected) applyPiece(turn(selected))
  }

  function duplicateSelected() {
    if (!selected) return
    addNearest({ ...selected, id: uid() }, { x: selected.x, y: selected.y })
  }

  function removeSelected() {
    if (!selected) return
    revise(current => remove(current, selected.id))
    setSelection(null)
  }

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (dialog || drawer || event.altKey || (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable]'))) return
      const key = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
        event.preventDefault()
        travel(key === 'y' || event.shiftKey ? 'redo' : 'undo')
        return
      }
      if (event.ctrlKey || event.metaKey) return
      if (key === 'escape') {
        if (aligning) { setAligning(false); return }
        if (focused && document.fullscreenElement !== appRef.current) { void toggleFullscreen(); return }
        setSelection(null); setArmed(null); setMode('select')
      }
      if (key === 'r') { event.preventDefault(); rotateSelected() }
      if (key === 'delete' && selected) { event.preventDefault(); removeSelected() }
      if (key === 'd' && selected) { event.preventDefault(); duplicateSelected() }
      if (selected && moves[event.key] && event.target instanceof HTMLCanvasElement) {
        const step = moves[event.key]
        event.preventDefault()
        applyPiece({ ...selected, x: selected.x + step.x, y: selected.y + step.y })
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })

  function switchLayout(entry: NamedLayout, isNew = false) {
    setAligning(false)
    setState(current => ({ ...current, library: {
      activeId: entry.id, layouts: isNew ? [...current.library.layouts, entry] : current.library.layouts,
    }, history: historyFor(entry.layout) }))
    setSelection(null)
    setArmed(null)
    setMode('select')
    setDialog(null)
    setNameAction(null)
  }

  function openName(action: NameAction) {
    setNameAction(action)
    setName(action === 'new' ? '' : action === 'copy' ? (active.name.slice(0, 53) + ' copy') : active.name)
  }

  function submitName() {
    const cleaned = name.trim()
    if (!cleaned) return
    if (nameAction === 'rename') {
      setState(current => ({ ...current, library: updateLayout(current.library, active.id, { name: cleaned }) }))
      setNameAction(null)
    } else {
      switchLayout({ id: uid(), name: cleaned, layout: nameAction === 'copy' ? layout : emptyLayout() }, true)
    }
  }

  async function handleImport(file: File) {
    try {
      if (file.size > MAX_EXPORT_BYTES) throw new Error('This layout file is too large.')
      const entry = readExport(await file.text())
      switchLayout({ ...entry, id: uid() }, true)
      setMessage('Layout imported.')
    } catch (error) { setMessage(error instanceof SyntaxError ? 'This file is not valid JSON.' : error instanceof Error ? error.message : 'The layout could not be imported.') }
  }

  async function handleBackground(file: File) {
    try {
      const image = await readBackground(file)
      revise(current => ({ ...current, background: image }))
      setMessage('Custom background added.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'The image could not be added.') }
  }

  function startScreenshot() {
    if (!layout.screenshot) { screenshotRef.current?.click(); return }
    setTool('select')
    setAligning(!aligning)
  }

  async function handleScreenshot(file: File) {
    try {
      const image = await readLocalImage(file, 'screenshot')
      revise(current => ({ ...current, screenshot: { image, ...defaultAlignment() } }))
      setTool('select')
      setSelection(null)
      setAligning(true)
      setMessage('')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'The screenshot could not be added.') }
  }

  function updateAlignment(alignment: ScreenshotAlignment) {
    revise(current => current.screenshot
      ? { ...current, screenshot: { image: current.screenshot.image, corners: alignment.corners, opacity: alignment.opacity } }
      : current)
  }

  function removeScreenshot() {
    revise(current => ({ ...current, screenshot: undefined }))
    setAligning(false)
  }

  function openArtwork(target: ArtTarget, angle: Rotation = 0) {
    setArtTarget(target)
    setArtAngle(angle)
    setMessage('')
    setDialog('artwork')
  }

  async function handleArtwork(file: File) {
    if (!artKey || !artTarget) return
    try {
      const image = await readLocalImage(file, artTarget.type)
      setArtwork(layout, artKey, image)
      revise(current => setArtwork(current, artKey, image))
      setMessage('Local artwork added.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'The artwork could not be added.') }
  }

  function updateMap(setting: CampsiteMap, useSpookyTerrain = false) {
    const next = setPlacementMap(layout, setting)
    const previous = layout.placementMap ?? customMap
    if (next === layout && (previous.map !== setting.map || previous.clearRemovable !== setting.clearRemovable)) {
      setMessage('Move any furniture on blocked tiles before switching placement maps.')
      return
    }
    if (next !== layout || useSpookyTerrain) {
      revise(current => {
        const mapped = setPlacementMap(current, setting)
        return useSpookyTerrain ? { ...mapped, terrain: { ...spookyTerrain } } : mapped
      })
      setGrid(true)
    }
  }

  const fileName = active.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'dreamland-layout'

  async function savePng() {
    setExporting(true)
    try { await exportPng(layout, grid, fileName + '.png', footprints); setDialog(null); setMessage('Campsite PNG downloaded.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'The PNG could not be exported.') }
    finally { setExporting(false) }
  }

  function setTool(tool: typeof mode) {
    setAligning(false)
    setMode(tool)
    setArmed(null)
    if (tool !== 'select') setSelection(null)
  }

  function closeDialog() { setDialog(null); setNameAction(null) }
  const placedText = selected && selectedItem ? selectedItem.name : 'Select placed furniture'
  const rect = selected ? footprint(selected) : undefined

  return <div ref={appRef} className={'app' + (focused ? ' is-focused' : '')}>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand"><span className="brand-mark"><Tent size={25} /><Bow /></span><span>Sanrio Dreamland <small>DESIGNER</small></span></div>
        <div className="header-buttons">
          <button className="button" aria-label="My Layouts" onClick={() => { setMessage(''); setDialog('layouts') }}><FolderOpen size={17} /><span>My Layouts</span></button>
          <button className="button primary" aria-label="Export" onClick={() => { setMessage(''); setDialog('export') }}><ArrowDownToLine size={17} /><span>Export</span><ChevronDown className="export-chevron" size={14} /></button>
          <button className="icon-button settings-button" aria-label="Preferences" title="Preferences" onClick={() => setDialog('settings')}><Settings2 size={19} /></button>
        </div>
      </div>
    </header>

    <main className="main">
      <section className="intro">
        <div className="intro-copy">
          <p className="game-label"><Heart size={13} fill="currentColor" /> UNOFFICIAL POCKET CAMP COMPLETE PLANNER</p>
          <h1>Campsite Studio <Sparkles aria-hidden="true" /></h1>
          <p>Plan your little patch of Pocket Camp.</p>
        </div>
        <div className="intro-art" aria-hidden="true">
          <Cloud className="cloud cloud-one" /><Cloud className="cloud cloud-two" /><Cloud className="cloud cloud-three" />
          {effects.stars && <><span className="twinkle star-one">✦</span><span className="twinkle star-two">✧</span><span className="twinkle star-three">✦</span></>}
          {effects.hearts && <><span className="float-heart heart-one">♥</span><span className="float-heart heart-two">♥</span></>}<Bow />
        </div>
      </section>

      <nav className="mobile-jump" aria-label="Jump to editor section"><a href="#camp-editor"><Tent size={16} /> Campsite</a><button aria-haspopup="dialog" aria-expanded={drawer} onClick={() => setDrawer(true)}><Sofa size={16} /> Furniture</button><a href="#site-settings"><Flower2 size={16} /> Terrain</a></nav>

      <div className="editor-layout">
        <Catalog armed={armed?.itemId} layout={layout} footprints={footprints} drawer={drawer} onClose={() => setDrawer(false)} onChoose={chooseItem} onInfo={() => setDialog('sources')}
          onItem={itemId => openArtwork({ type: 'furniture', itemId })} />

        <section className="panel workspace-panel" id="camp-editor" ref={workspaceRef} aria-label="Campsite editor">
          <header className="workspace-heading">
            <span className="panel-icon blue"><Tent size={21} /></span>
            <div className="active-name"><h2>{active.name}</h2><span className={saveError ? 'save-error' : 'save-label'} title={saveError || 'Saved in this browser'}>
              {saveError ? 'Local save unavailable' : <><Check size={12} /> Saved locally</>}
            </span></div>
            <div className="count" title="Campsite furniture limit"><Heart size={15} fill="currentColor" /><strong>{layout.items.length} / {ITEM_LIMIT}</strong> <span>items</span></div>
          </header>
          <div className="toolbar" aria-label="Editor tools">
            <div className="tool-group">
              <button className={!aligning && mode === 'select' ? 'tool-selected' : ''} aria-label="Select and move" aria-pressed={!aligning && mode === 'select'} title="Select and move" onClick={() => setTool('select')}><MousePointer2 size={17} /></button>
              <button className={mode === 'pan' ? 'tool-selected' : ''} aria-label="Pan canvas" aria-pressed={mode === 'pan'} title="Pan canvas" onClick={() => setTool('pan')}><Hand size={17} /></button>
              <button className={mode === 'reserve' ? 'tool-selected' : ''} aria-label="Reserve tiles" aria-pressed={mode === 'reserve'} title="Reserve tiles for terrain or amenities" onClick={() => setTool('reserve')}><SquareDashed size={17} /></button>
            </div>
            <div className="tool-group">
              <button aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!state.history.past.length} onClick={() => travel('undo')}><Undo2 size={17} /></button>
              <button aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!state.history.future.length} onClick={() => travel('redo')}><Redo2 size={17} /></button>
            </div>
            <button className="fullscreen-toggle" aria-label={focused ? 'Exit fullscreen' : 'Enter fullscreen'} title={focused ? 'Exit fullscreen' : 'Fullscreen design mode'}
              onClick={() => void toggleFullscreen()}>{focused ? <Minimize size={17} /> : <Maximize size={17} />}</button>
            <button className={'screenshot-toggle ' + (aligning && layout.screenshot ? 'tool-selected' : '')}
              aria-label={layout.screenshot ? 'Align screenshot' : 'Upload campsite screenshot'}
              aria-pressed={layout.screenshot ? aligning : undefined} onClick={startScreenshot}
              title={layout.screenshot ? 'Align screenshot' : 'Upload campsite screenshot'}><ScanLine size={17} /><span>Screenshot</span></button>
            <button className={'furniture-view-toggle ' + (footprints ? 'tool-selected' : '')} aria-pressed={footprints}
              aria-label="Footprint-only view" title="Show furniture footprints instead of images" onClick={() => setFootprints(!footprints)}>
              {footprints ? <SquareDashed size={16} /> : <Image size={16} />}<span>{footprints ? 'Footprints' : 'Images'}</span>
            </button>
            <button className={'grid-toggle ' + (grid ? 'tool-selected' : '')} aria-label="Show grid" aria-pressed={grid} onClick={() => setGrid(!grid)}><Grid3X3 size={16} /><span>Grid</span></button>
          </div>
          <WorkspaceCanvas key={active.id} layoutId={active.id} layout={layout} selected={selected?.id ?? null} armed={armed}
            grid={grid} mode={mode} onSelect={setSelection} onDrop={applyPiece}
            onCatalogDrop={(id, point) => applyPiece({ id: uid(), itemId: id, rotation: 0, ...point })}
            halfTile={halfTile} footprints={footprints} effects={effects} aligning={aligning && Boolean(layout.screenshot)}
            onAlign={corners => layout.screenshot && updateAlignment({ corners, opacity: layout.screenshot.opacity })}
            onReserve={points => {
              if (paintReserved(layout, points, halfTile, brush) === layout) {
                setMessage('This area is already blocked or has furniture on it.')
                return
              }
              revise(current => paintReserved(current, points, halfTile, brush))
            }} />
          {aligning && layout.screenshot && <ScreenshotControls alignment={layout.screenshot} onChange={updateAlignment}
            onReplace={() => screenshotRef.current?.click()} onRemove={removeScreenshot} onClose={() => setAligning(false)} />}
          <div className="selection-bar">
            {armedItem && armed ? <>
              <div className="selection-label"><strong>{armedItem.name}</strong><small>Tap a tile to place</small></div>
              <button className="button small" onClick={() => addNearest(armed, { x: GRID_SIZE / 2 - 1, y: GRID_SIZE / 2 - 1 })}><Plus size={15} /> Auto-place</button>
              <button className="icon-button" title="Rotate (R)" aria-label="Rotate furniture" onClick={rotateSelected}><RotateCw size={17} /></button>
              <button className="icon-button" title="Cancel placement" aria-label="Cancel placement" onClick={() => setArmed(null)}><X size={18} /></button>
            </> : <>
              <div className="selection-label">
                <label className="placed-picker"><select aria-label="Select placed furniture" value={selected?.id ?? ''}
                  onChange={event => { setSelection(event.target.value || null); setMode('select') }}>
                  <option value="">{selected ? 'Deselect furniture' : placedText}</option>
                  {layout.items.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {catalogById.get(item.itemId)?.name}</option>)}
                </select><ChevronDown size={14} /></label>
                <small>{rect ? rect.width / 2 + ' × ' + rect.height / 2 + ' tiles · ' + selected!.rotation + '°' : 'Choose a piece to edit it'}</small>
              </div>
              {selected && <button className="icon-button" title="Furniture artwork" aria-label="Furniture artwork"
                onClick={() => openArtwork({ type: 'furniture', itemId: selected.itemId }, selected.rotation)}><ImagePlus size={16} /></button>}
              <button className="icon-button" disabled={!selected} title="Rotate (R)" aria-label="Rotate furniture" onClick={rotateSelected}><RotateCw size={17} /></button>
              <button className="icon-button" disabled={!selected} title="Duplicate (D)" aria-label="Duplicate furniture" onClick={duplicateSelected}><Copy size={17} /></button>
              <button className="icon-button danger" disabled={!selected} title="Remove (Delete)" aria-label="Remove furniture" onClick={removeSelected}><Trash2 size={17} /></button>
            </>}
          </div>
          <div className="workspace-help" id="workspace-help">
            <CircleHelp size={15} />
            {aligning && layout.screenshot ? 'Fit the grid to your screenshot before placing furniture.' : mode === 'reserve' ? 'Paint or erase ' + (halfTile ? 'half-tile' : 'whole-tile') + ' reservations.' : mode === 'pan' ? 'Drag to move the view. Pinch or use the zoom buttons.' : 'Tap to place, drag to move. Use R to rotate a selected piece.'}
          </div>
        </section>

        <SidePanel layout={layout} tab={sideTab} onTab={setSideTab} onTerrain={terrain => revise(current => ({ ...current, terrain }))}
          onMap={updateMap} halfTile={halfTile} onHalfTile={setHalfTile} brush={brush}
          onBrush={value => { setBrush(value); setTool('reserve') }}
          onSpooky={() => updateMap({ map: 'spooky-2018', clearRemovable: false }, true)}
          onLayerArt={layer => openArtwork({ type: 'terrain', layer, option: layout.terrain[layer] })}
          onUpload={() => backgroundRef.current?.click()} onClearBackground={() => revise(current => ({ ...current, background: null }))}
          onCheck={id => revise(current => ({ ...current, checked: current.checked.includes(id) ? current.checked.filter(value => value !== id) : [...current.checked, id] }))} />
      </div>
      <footer className="footer"><span><Heart size={13} fill="currentColor" /> An unofficial fan planner for Animal Crossing: Pocket Camp Complete</span>
        <button className="text-button" onClick={() => setDialog('sources')}>Data & artwork</button></footer>
    </main>

    <input type="file" ref={importRef} accept=".json,application/json" hidden onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void handleImport(file)
    }} />
    <input type="file" ref={backgroundRef} accept="image/png,image/jpeg,image/webp" hidden onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void handleBackground(file)
    }} />

    <input type="file" ref={screenshotRef} accept="image/png,image/jpeg,image/webp" hidden onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void handleScreenshot(file)
    }} />

    <input type="file" ref={artRef} accept="image/png,image/jpeg,image/webp" hidden onChange={event => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (file) void handleArtwork(file)
    }} />

    {dialog === 'artwork' && artTarget && artKey && <Dialog
      title={targetItem?.name ?? (artTarget.type === 'terrain' ? terrainOptions[artTarget.layer][artTarget.option] : 'Artwork')}
      onClose={closeDialog} message={message}>
      {targetItem && <p className="art-meta">{targetItem.collection} · {targetItem.category} · {footprintNote(targetItem)}</p>}
      {artTarget.type === 'furniture' && <label className="art-angle">
        <span>Furniture view</span>
        <select value={artAngle} onChange={event => { setMessage(''); setArtAngle(Number(event.target.value) as Rotation) }}>
          <option value={0}>0° (front)</option><option value={90}>90°</option>
          <option value={180}>180°</option><option value={270}>270°</option>
        </select>
      </label>}
      <div className="art-preview">
        {localArt ? <img src={localArt} alt="Local preview artwork" /> : <span>No game image available for this view</span>}
      </div>
      {wikiFile && <p className="art-meta"><a href={WIKI + 'File:' + wikiFile} target="_blank" rel="noreferrer">View the matching thumbnail on the wiki <ExternalLink size={13} /></a></p>}
      {approvedArt && <p className="art-meta"><a href={approvedArt.licenseUrl} target="_blank" rel="noreferrer">{approvedArt.attribution}</a></p>}
      <p className="art-meta">Use PNG, JPG or WebP artwork you have permission to use. The image stays in this layout.</p>
      {artTarget.type === 'furniture' && <p className="art-meta">When a view is missing, the editor rotates the front image if supplied.</p>}
      <div className="dialog-actions">
        <button className="button primary" onClick={() => artRef.current?.click()}><ImagePlus size={16} /> {localArt ? 'Replace image' : 'Add local image'}</button>
        {localArt && <button className="button" onClick={() => revise(current => setArtwork(current, artKey, null))}><X size={16} /> Remove image</button>}
        <a className="button reference-button" href={targetItem?.reference ??
          (artTarget.type === 'terrain' ? terrainReference(artTarget.layer, artTarget.option) : FULL_LIST)}
          target="_blank" rel="noreferrer"><ExternalLink size={15} /> Game reference</a>
      </div>
    </Dialog>}

    {dialog === 'layouts' && <Dialog title="My layouts" onClose={closeDialog} message={message}>
      <div className="layout-library">{state.library.layouts.map(entry => <button key={entry.id} className={'layout-entry ' + (entry.id === active.id ? 'active-entry' : '')}
        onClick={() => { if (entry.id === active.id) closeDialog(); else switchLayout(entry) }}>
        <Tent size={20} /><span><strong>{entry.name}</strong><small>{entry.layout.items.length} items</small></span>{entry.id === active.id && <Check size={16} />}
      </button>)}</div>
      {nameAction ? <form className="name-form" onSubmit={event => { event.preventDefault(); submitName() }}>
        <label>Layout name<input key={nameAction} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Starry Sleepover" maxLength={60} required autoFocus /></label>
        <div className="dialog-actions"><button className="button primary" type="submit">Save layout</button><button className="button" type="button" onClick={() => setNameAction(null)}>Cancel</button></div>
      </form> : <div className="dialog-actions">
        <button className="button primary" onClick={() => openName('new')}><Plus size={16} /> New layout</button>
        <button className="button" onClick={() => openName('copy')}><Copy size={15} /> Save a copy</button>
        <button className="button" onClick={() => openName('rename')}><Pencil size={15} /> Rename</button>
        <button className="button" onClick={() => importRef.current?.click()}><Upload size={15} /> Import JSON</button>
      </div>}
      {saveError && <p className="save-error">{saveError}</p>}
    </Dialog>}

    {dialog === 'export' && <Dialog title="Export campsite" onClose={closeDialog} message={message}>
      <button className="export-option" disabled={exporting} onClick={() => void savePng()}><Image size={21} /><span><strong>{exporting ? 'Preparing PNG…' : 'Download PNG'}</strong><small>Full campsite image at 1500 × 1100 px</small></span></button>
      <button className="export-option" onClick={() => {
        download(new Blob([writeExport(active.name, layout)], { type: 'application/json' }), fileName + '.json')
        closeDialog()
        setMessage('Layout JSON downloaded.')
      }}><FileDown size={21} /><span><strong>Download layout JSON</strong><small>Editable backup for this planner</small></span></button>
    </Dialog>}

    {dialog === 'settings' && <Dialog title="Preferences" onClose={closeDialog}>
      <div className="preferences">{([
        ['hearts', 'Floating hearts'], ['stars', 'Twinkling stars'], ['mouse', 'Mouse heart trail'], ['touch', 'Touch hearts'],
      ] as const).map(([key, label]) => <label key={key}><span>{label}</span><input type="checkbox" checked={effects[key]}
        onChange={() => setEffects(current => ({ ...current, [key]: !current[key] }))} /></label>)}</div>
    </Dialog>}

    {dialog === 'sources' && <Dialog title="Data & artwork" onClose={closeDialog}>
      <div className="source-copy">
        <p>The campsite’s outer grid is 24 × 24 tiles, with 48 × 48 half-tile positions and a 100-item limit. Terrain and amenity slots can reduce usable space. Use the documented Spooky map or trace your own boundaries and restrictions over a campsite screenshot. <a href={CAMPSITE_SOURCE} target="_blank" rel="noreferrer">Campsite reference</a> · <a href={SPOOKY_MAP_SOURCE} target="_blank" rel="noreferrer">Spooky map</a></p>
        <p>All 220 catalog entries were audited against the Pocket Camp Wiki. Furniture footprints are displayed in whole-tile units. Indoor surfaces and amenities appear as reference entries. <a href={FULL_LIST} target="_blank" rel="noreferrer">Furniture reference</a></p>
        <p>Furniture without licensed or local artwork shows a labeled illustration. The Images / Footprints control switches views. Item and terrain details link to game references and accept local images, including directional furniture views. <a href={WIKI + 'Terrain'} target="_blank" rel="noreferrer">Terrain reference</a></p>
        <p>Sanrio furniture is legacy collaboration content. Nintendo says the Sanrio Characters event will not return in Complete. <a href={NINTENDO_EVENTS} target="_blank" rel="noreferrer">Nintendo support</a></p>
      </div>
    </Dialog>}
    {message && !dialog && <div className="toast" role="status"><Sparkles size={17} /> {message}</div>}
    {saveError && !dialog && <span className="sr-only" role="status">{saveError}</span>}
    <Hearts mouse={effects.mouse} touch={effects.touch} />
  </div>
}
