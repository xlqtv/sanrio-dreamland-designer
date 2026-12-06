import { approvedFurnitureArt, placeholderSprite, spriteUrl } from './furniture-art'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, ClipboardList, ExternalLink, Flower2, ImagePlus, Layers3, Plus, Search, Sofa, X } from 'lucide-react'
import { customMap, SPOOKY_MAP_SOURCE, type CampsiteMap } from './campsite-map'
import { catalog, catalogById, footprintNote, FULL_LIST, NINTENDO_EVENTS, sanrioCollections, terrainLabels, terrainLayers,
  terrainOptions, terrainPresets, terrainReference, type CatalogItem, type Terrain, type TerrainLayer } from './catalog'
import { furnitureArtKey, terrainArtKey, usableHalfTiles, type Layout, type RestrictionBrush } from './model'
import { meadowUrl } from './scene'
import { itemDragType } from './WorkspaceCanvas'

const collections = [...new Set(catalog.filter(item => !item.legacy).map(item => item.collection))].sort()
const categories = [...new Set(catalog.map(item => item.category))].sort()
const colors: Record<string, string> = {
  Cinnamoroll: 'blue', 'My Melody': 'pink', Kuromi: 'lavender', 'Hello Kitty': 'rose',
  'Little Twin Stars': 'lavender', Pompompurin: 'yellow', Kerokerokeroppi: 'mint',
  'Other Sanrio': 'lavender', 'Pocket Camp': 'mint',
}

function FurniturePreview({ item, image, label }: { item: CatalogItem; image?: string; label: string }) {
  const [failed, setFailed] = useState<string>()
  if (image && failed !== image) return <>
    <img className="local-furniture-art" src={image} alt="" draggable={false} loading="lazy" onError={() => setFailed(image)} />
    <span className="photo-marker">{label}</span>
  </>
  const [x, y, w, h] = placeholderSprite(item)
  const style = {
    width: 100 * w / Math.max(w, h) + '%',
    height: 100 * h / Math.max(w, h) + '%',
    backgroundImage: 'url("' + spriteUrl + '")',
    backgroundSize: (1536 / w * 100) + '% ' + (1024 / h * 100) + '%',
    backgroundPosition: (x / (1536 - w) * 100) + '% ' + (y / (1024 - h) * 100) + '%',
  }
  return <><span className="illustrated-preview" aria-hidden="true"><i style={style} /></span><span className="photo-marker">Placeholder</span></>
}

export function Catalog({ armed, layout, drawer, footprints, onClose, onChoose, onInfo, onItem }: {
  armed?: string; layout: Layout; drawer: boolean; footprints: boolean; onClose: () => void; onChoose: (id: string) => void; onInfo: () => void; onItem: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [collection, setCollection] = useState('')
  const [category, setCategory] = useState('')
  const [sanrio, setSanrio] = useState(false)
  const [verified, setVerified] = useState(false)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 820px)').matches)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const media = matchMedia('(max-width: 820px)')
    function update() { setMobile(media.matches) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const element = dialog.current
    if (drawer && mobile && element && !element.open) element.showModal()
    if ((!drawer || !mobile) && element?.open) element.close()
  }, [drawer, mobile])

  const filtered = useMemo(() => {
    const search = query.toLowerCase().trim()
    return catalog.filter(item =>
      (!verified || item.verified) && (!sanrio || item.legacy) && (!collection || item.collection === collection) &&
      (!category || item.category === category) &&
      [item.name, item.category, item.collection, item.acquisition].some(value => value.toLowerCase().includes(search)))
  }, [query, collection, category, sanrio, verified])
  const choices = sanrio ? sanrioCollections : [...sanrioCollections, ...collections]

  function closeThen(callback: () => void) {
    if (mobile) {
      dialog.current?.close()
      onClose()
    }
    callback()
  }

  const content = <>
    <div className="panel-title">
      <span className="panel-icon pink"><Sofa size={20} /></span>
      <div><h2>Furniture</h2><p>Wiki-checked sizes and references</p></div>
      {mobile && <button className="icon-button drawer-close" aria-label="Close furniture drawer" onClick={onClose}><X size={19} /></button>}
    </div>
    <div className="catalog-filters">
      <div className="catalog-scope" role="group" aria-label="Furniture sets">
        <button aria-pressed={!sanrio} onClick={() => { setSanrio(false); setCollection('') }}>All furniture</button>
        <button aria-pressed={sanrio} onClick={() => { setSanrio(true); setCollection('') }}>Sanrio</button>
      </div>
      <label className="search"><Search size={17} /><input aria-label="Search furniture" value={query} placeholder="Search furniture…" onChange={event => setQuery(event.target.value)} />
        {query && <button className="icon-button" aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button>}
      </label>
      <div className="filter-row">
        <label className="dropdown"><select aria-label="Filter by collection" value={collection} onChange={event => setCollection(event.target.value)}>
          <option value="">{sanrio ? 'All Sanrio collections' : 'All collections'}</option>{choices.map(value => <option key={value}>{value}</option>)}
        </select><ChevronDown size={14} /></label>
        <label className="dropdown"><select aria-label="Filter by furniture category" value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All types</option>{categories.map(value => <option key={value}>{value}</option>)}
        </select><ChevronDown size={14} /></label>
      </div>
      <label className="verified-filter"><input type="checkbox" checked={verified} onChange={event => setVerified(event.target.checked)} /> Verified footprints only</label>
    </div>
    <div className="catalog-results"><span>{filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}</span>
      <button className="text-button" onClick={onInfo}>Catalog notes</button>
    </div>
    <div className="catalog-grid" aria-label="Matching furniture">
      {filtered.map(item => {
        const angle = ([0, 90, 180, 270] as const).find(rotation => layout.artwork?.[furnitureArtKey(item.id, rotation)])
        const image = angle === undefined ? undefined : layout.artwork?.[furnitureArtKey(item.id, angle)]
        return <article key={item.id} className={'furniture-card ' + (armed === item.id ? 'armed' : '')}>
          <button className="furniture-pick" aria-label={item.verified ? 'Place ' + item.name : 'View ' + item.name}
            draggable={item.verified} title={item.verified ? 'Select or drag to place' : 'Catalog reference'}
            onClick={() => item.verified ? closeThen(() => onChoose(item.id)) : onItem(item.id)} onDragStart={event => {
              if (!item.verified) { event.preventDefault(); return }
              event.dataTransfer.setData(itemDragType, item.id)
              event.dataTransfer.effectAllowed = 'copy'
            }}>
            <span className={'furniture-art ' + (colors[item.collection] ?? 'mint')}>
              {!footprints ? <FurniturePreview item={item} image={image ?? approvedFurnitureArt[item.id]?.url}
              label={image ? 'Local art' + (angle ? ' · ' + angle + '°' : '') : 'Game image'} /> :
              item.verified ? <span className="footprint-preview">
                  <span className="footprint-shape" style={{
                    '--piece-ratio': item.width / item.height,
                    '--piece-columns': item.width / 2,
                    '--piece-rows': item.height / 2,
                    '--piece-width': Math.min(100, 100 * item.width / item.height) + '%',
                    '--piece-height': Math.min(100, 100 * item.height / item.width) + '%',
                  } as CSSProperties} aria-hidden="true" />
                  <span>Footprint only</span>
                </span> : <span className="reference-preview">{item.category}</span>}
              {item.verified && <span className="catalog-add" aria-hidden="true">{armed === item.id ? <Check size={13}/> : <Plus size={13}/>}</span>}
            </span>
            <strong>{item.name}</strong>
          </button>
          <div className="item-metadata">
            <span title={item.category}>{footprintNote(item)}</span>
            <button className="item-details" title={'Details and artwork for ' + item.name} aria-label={'Details for ' + item.name} onClick={() => onItem(item.id)}><ImagePlus size={15} /></button>
          </div>
        </article>
      })}
      {!filtered.length && <div className="empty-catalog"><Search size={24} /><p>No matching furniture.</p>
        <button className="text-button" onClick={() => { setQuery(''); setCollection(''); setCategory(''); setSanrio(false); setVerified(false) }}>Clear filters</button>
      </div>}
    </div>
    <div className="catalog-footer"><a href={FULL_LIST} target="_blank" rel="noreferrer">Pocket Camp furniture index <ExternalLink size={13} /></a></div>
  </>

  if (mobile) return <dialog ref={dialog} className="panel catalog-panel catalog-drawer" id="furniture-catalog"
    aria-label="Furniture catalog" onCancel={onClose} onClick={event => {
      if (event.target !== event.currentTarget) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientY < rect.top) onClose()
    }}>{content}</dialog>

  return <aside className="panel catalog-panel" id="furniture-catalog" aria-label="Furniture catalog">{content}</aside>
}

export function SidePanel({ layout, tab, onTab, onTerrain, onUpload, onClearBackground, onCheck, onMap,
  onSpooky, onLayerArt, halfTile, onHalfTile, brush, onBrush }: {
  layout: Layout
  tab: 'terrain' | 'checklist'
  onTab: (tab: 'terrain' | 'checklist') => void
  onTerrain: (terrain: Terrain) => void
  onUpload: () => void
  onClearBackground: () => void
  onCheck: (id: string) => void
  onMap: (setting: CampsiteMap) => void
  onSpooky: () => void
  onLayerArt: (layer: TerrainLayer) => void
  halfTile: boolean
  onHalfTile: (halfTile: boolean) => void
  brush: RestrictionBrush
  onBrush: (brush: RestrictionBrush) => void
}) {
  const map = layout.placementMap ?? customMap
  const counts = new Map<string, number>()
  layout.items.forEach(piece => counts.set(piece.itemId, (counts.get(piece.itemId) ?? 0) + 1))
  const checklist = [...counts].sort(([a], [b]) => catalogById.get(a)!.name.localeCompare(catalogById.get(b)!.name))
  const completed = checklist.filter(([id]) => layout.checked.includes(id)).length

  return <aside className="panel terrain-panel" id="site-settings" aria-label="Terrain and checklist">
    <div className="side-tabs" role="group" aria-label="Campsite settings">
      <button className={tab === 'terrain' ? 'current' : ''} onClick={() => onTab('terrain')} aria-pressed={tab === 'terrain'}><Flower2 size={17} /> Terrain</button>
      <button className={tab === 'checklist' ? 'current' : ''} onClick={() => onTab('checklist')} aria-pressed={tab === 'checklist'}><ClipboardList size={17} /> Checklist</button>
    </div>
    {tab === 'terrain' ? <>
      <div className="side-heading"><h2>Scene presets</h2><span>Illustrated previews</span></div>
      <div className="preset-list">
        {terrainPresets.map(preset => {
          const active = terrainLayers.every(layer => layout.terrain[layer] === preset.terrain[layer])
          return <button key={preset.name} className={'preset-card ' + preset.className + (active ? ' active-preset' : '')}
            style={{ backgroundImage: 'url("' + meadowUrl + '")' }} aria-pressed={active} onClick={() => onTerrain({ ...preset.terrain })}>
            <span>{preset.name}</span>{active && <i><Check size={13} /></i>}
          </button>
        })}
      </div>
      <div className="side-heading layer-heading"><h2><Layers3 size={16} /> Terrain layers</h2></div>
      <div className="layer-list">
        {terrainLayers.map(layer => <label key={layer}>
          <span>{terrainLabels[layer]}</span>
          <span className="dropdown"><select value={layout.terrain[layer]} onChange={event => onTerrain({ ...layout.terrain, [layer]: Number(event.target.value) })}>
            {terrainOptions[layer].map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select><ChevronDown size={13} /></span>
        </label>)}
      </div>
      <details className="terrain-details">
        <summary>Placement map & artwork</summary>
        <label className="map-select">
          <span>Placement map</span>
          <span className="dropdown"><select value={map.map} onChange={event => onMap({ map: event.target.value as CampsiteMap['map'], clearRemovable: false })}>
            <option value="custom">Custom grid</option><option value="spooky-2018">Spooky 2018 reference</option>
          </select><ChevronDown size={13} /></span>
        </label>
        {(map.map === 'spooky-2018' || Boolean(layout.removableObstacles?.length)) && <label className="map-toggle">
          <input type="checkbox" checked={map.clearRemovable} onChange={event => onMap({ ...map, clearRemovable: event.target.checked })} />
          <span>Clear removable obstructions</span>
        </label>}
        <label className="map-select">
          <span>Restriction brush</span>
          <span className="dropdown"><select value={brush} onChange={event => onBrush(event.target.value as RestrictionBrush)}>
            <option value="blocked">Fixed restriction</option>
            <option value="terrainBoundary">Outside terrain boundary</option>
            <option value="removableObstacles">Removable obstacle</option>
          </select><ChevronDown size={13} /></span>
        </label>
        <label className="map-toggle"><input type="checkbox" checked={halfTile} onChange={event => onHalfTile(event.target.checked)} /> Paint half tiles</label>
        <p className="map-note">Use Reserve tiles to trace your screenshot’s blocked and out-of-bounds cells.</p>
        <p className="map-note">{usableHalfTiles(layout) / 4} usable tiles before furniture. <a href={SPOOKY_MAP_SOURCE} target="_blank" rel="noreferrer">Spooky map source</a></p>
        <button className="button small map-preset" onClick={onSpooky}>Apply Spooky terrain & map</button>
        <div className="layer-reference-list">
          {terrainLayers.map(layer => <div key={layer}>
            <a href={terrainReference(layer, layout.terrain[layer])} target="_blank" rel="noreferrer" title={'Wiki reference for ' + terrainOptions[layer][layout.terrain[layer]]}>
              {terrainLabels[layer]} <ExternalLink size={12} /></a>
            {!(layout.terrain[layer] === 0 && (layer === 'fence' || layer === 'deck')) &&
              <button className="icon-button" aria-label={'Preview artwork for ' + terrainLabels[layer]} onClick={() => onLayerArt(layer)}>
                {layout.artwork?.[terrainArtKey(layer, layout.terrain[layer])] ? <Check size={15} /> : <ImagePlus size={15} />}
              </button>}
          </div>)}
        </div>
      </details>
      <div className="upload-row">
        <button className="button upload-button" onClick={onUpload}><ImagePlus size={16} /> {layout.background ? 'Replace background' : 'Upload background'}</button>
        {layout.background && <button className="icon-button" aria-label="Remove custom background" onClick={onClearBackground}><X size={17} /></button>}
      </div>
    </> : <>
      <div className="side-heading"><h2>Shopping list</h2><span>{completed}/{checklist.length} checked</span></div>
      {checklist.length > 0 ? <ul className="checklist">
        {checklist.map(([id, count]) => {
          const item = catalogById.get(id)!
          return <li key={id}><label>
            <input type="checkbox" checked={layout.checked.includes(id)} onChange={() => onCheck(id)} />
            <span><strong>{item.name}</strong><small>{item.acquisition}</small></span>
            <span className="quantity">×{count}</span>
          </label></li>
        })}
      </ul> : <p className="panel-empty">Place furniture to start your shopping list.</p>}
      {checklist.some(([id]) => catalogById.get(id)?.legacy) &&
        <p className="legacy-note">Nintendo says the Sanrio event will not return in Complete. <a href={NINTENDO_EVENTS} target="_blank" rel="noreferrer">Nintendo support <ExternalLink size={12} /></a></p>}
    </>}
  </aside>
}
