import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, catalogById, terrainLayers, terrainOptions } from '../src/catalog.ts'
import { commit, emptyLayout, footprint, furnitureArtKey, GRID_SIZE, historyFor, initialLibrary, ITEM_LIMIT, loadLibrary, nearestFree,
  paintReserved, place, placementError, readExport, redo, remove, resolveFurnitureArt, saveLibrary, setArtwork, setPlacementMap, STORAGE_KEY, terrainArtKey, toggleTile, turn, undo, updateLayout, usableHalfTiles,
  writeExport, type Piece } from '../src/model.ts'

const piece = (id: string, x = 0, y = 0, itemId = 'cinnamoroll-sofa'): Piece => ({ id, itemId, x, y, rotation: 0 })

test('catalog has stable IDs, sources, and valid verified footprints', () => {
  assert.equal(new Set(catalog.map(item => item.id)).size, catalog.length)
  for (const item of catalog) {
    assert.match(item.source, /^https:\/\/(?:animalcrossingpocketcamp\.wiki\.gg|nookipedia\.com)\//)
    if (item.verified) {
      assert.ok(Number.isInteger(item.width) && item.width > 0 && item.width <= GRID_SIZE)
      assert.ok(Number.isInteger(item.height) && item.height > 0 && item.height <= GRID_SIZE)
    }
  }
})

test('furniture snaps to half tiles and fits exactly against each boundary', () => {
  const layout = emptyLayout()
  assert.equal(GRID_SIZE, 48)
  assert.equal(place(layout, piece('a', 44, 46)).items.length, 1)
  assert.equal(place(layout, piece('a', 3, 5)).items[0].x, 3)
  for (const [x, y] of [[45, 46], [-1, 0], [0, 47], [1.5, 8]]) {
    assert.match(placementError(layout, piece('a', x, y))!, /inside/)
  }
  assert.match(placementError(layout, piece('unknown', 0, 0, 'natural-tent'))!, /verified/)
})

test('rotation swaps rectangular dimensions and rechecks the bounds and neighbors', () => {
  const a = piece('a', 44, 46)
  const layout = place(emptyLayout(), a)
  assert.deepEqual(footprint(a), { x: 44, y: 46, width: 4, height: 2 })
  assert.deepEqual(footprint(turn(a)), { x: 44, y: 46, width: 2, height: 4 })
  assert.strictEqual(place(layout, turn(a)), layout)
  const withNeighbor = place(place(emptyLayout(), piece('a')), piece('b', 0, 2))
  assert.match(placementError(withNeighbor, turn(piece('a')))!, /overlaps/)
  assert.equal(turn(turn(turn(turn(a)))).rotation, 0)
})

test('overlap is rejected, adjacent pieces and movement of the same item are allowed', () => {
  const a = piece('a')
  const layout = place(emptyLayout(), a)
  assert.strictEqual(place(layout, piece('b', 3, 1)), layout)
  assert.equal(place(layout, piece('b', 4, 0)).items.length, 2)
  const moved = place(layout, { ...a, x: 1 })
  assert.equal(moved.items.length, 1)
  assert.equal(moved.items[0].x, 1)
  assert.strictEqual(place(moved, moved.items[0]), moved)
})

test('reserved tiles disallow furniture, and occupied tiles cannot be reserved', () => {
  const layout = emptyLayout()
  const reserved = toggleTile(layout, { x: 3, y: 3 })
  assert.equal(reserved.blocked.length, 4)
  assert.match(placementError(reserved, piece('a', 1, 1))!, /reserved/)
  assert.deepEqual(toggleTile(reserved, { x: 2, y: 2 }).blocked, [])
  const occupied = place(layout, piece('a'))
  assert.strictEqual(toggleTile(occupied, { x: 0, y: 0 }), occupied)
})

test('enforces the item cap while allowing moves at the cap', () => {
  let layout = emptyLayout()
  for (let i = 0; i < ITEM_LIMIT; i++) layout = place(layout, piece(String(i), (i % 20) * 2, Math.floor(i / 20) * 2, 'my-melody-table'))
  assert.equal(layout.items.length, 100)
  assert.match(placementError(layout, piece('extra', 40, 12))!, /100-item/)
  assert.equal(place(layout, { ...layout.items[0], x: 40 }).items[0].x, 40)
  assert.equal(nearestFree(layout, piece('extra'), { x: 0, y: 0 }), undefined)
})

test('duplication finds free space and checklist clears after the final copy is removed', () => {
  const a = piece('a')
  const layout = { ...place(emptyLayout(), a), checked: [a.itemId] }
  const duplicate = nearestFree(layout, { ...a, id: 'b' }, a)
  assert.ok(duplicate)
  assert.equal(placementError(layout, duplicate), undefined)
  const both = place(layout, duplicate)
  assert.deepEqual(remove(both, 'a').checked, [a.itemId])
  assert.deepEqual(remove(remove(both, 'a'), 'b').checked, [])
})

test('undo and redo restore snapshots and a new edit clears redo', () => {
  const blank = emptyLayout()
  const edited = place(blank, piece('a'))
  const history = commit(historyFor(blank), edited)
  const undone = undo(history)
  assert.strictEqual(undone.present, blank)
  assert.strictEqual(redo(undone).present, edited)
  assert.equal(commit(undone, place(blank, piece('b'))).future.length, 0)
})

test('JSON round-trips terrain, reserved tiles, uploaded image data and checklist', () => {
  const layout = place(toggleTile(emptyLayout(), { x: 40, y: 40 }), piece('a'))
  for (const layer of terrainLayers) layout.terrain[layer] = terrainOptions[layer].length - 1
  layout.background = 'data:image/png;base64,AA=='
  layout.checked = ['cinnamoroll-sofa']
  const roundTrip = readExport(writeExport('My camp', layout))
  assert.deepEqual(roundTrip, { name: 'My camp', layout })
})

test('rejects duplicate IDs, overlapping or unknown pieces, unsafe image formats and invalid terrain', () => {
  const layout = emptyLayout()
  for (const [items, error] of [
    [[piece('a'), piece('a', 5)], /invalid furniture/],
    [[piece('a'), piece('b')], /overlaps/],
    [[piece('a', 0, 0, 'missing')], /verified/],
  ] as const) assert.throws(() => readExport(writeExport('Bad', { ...layout, items: [...items] })), error)
  assert.throws(() => readExport(writeExport('Bad', { ...layout, background: 'https://example.com/remote.svg' })), /unsupported background/)
  assert.throws(() => readExport(writeExport('Bad', { ...layout, terrain: { ...layout.terrain, sky: 100 } })), /terrain option/)
  assert.throws(() => readExport('{"version":99}'), /supported Dreamland/)
})

test('local library saves multiple named layouts and preserves the active one', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
  }
  assert.equal(loadLibrary(storage), null)
  const initial = initialLibrary()
  const library = updateLayout({
    layouts: [...initial.layouts, { id: 'a', name: 'My layout', layout: emptyLayout() }],
    activeId: 'a',
  }, 'a', { name: 'New name', layout: place(emptyLayout(), piece('a')) })
  saveLibrary(storage, library)
  assert.deepEqual(loadLibrary(storage), library)
  values.set(STORAGE_KEY, '{"layouts":[]}')
  assert.throws(() => loadLibrary(storage), /could not be read/)
})

test('complete legacy cross-check covers separately listed furniture, indoor surfaces and amenities', () => {
  for (const [id, width, height] of [
    ['hello-kitty-couch', 4, 4], ['my-melody-bed', 4, 2], ['keroppi-gift-boxes', 4, 4],
    ['sanrio-characters-clock', 2, 2], ['etoile-pic', 2, 2],
  ] as const) {
    const item = catalogById.get(id)
    assert.ok(item?.verified)
    assert.equal(item.width, width)
    assert.equal(item.height, height)
    assert.ok(item.legacy)
  }
  assert.equal(catalog.filter(item => item.legacy && ['Wallpaper', 'Flooring'].includes(item.category)).length, 12)
  assert.ok(catalog.some(item => item.collection === 'Elegant Pastel Parlor'))
})

test('documented Spooky map distinguishes fixed, removable and open half tiles', () => {
  const base = emptyLayout()
  const blocked = setPlacementMap(base, { map: 'spooky-2018', clearRemovable: false })
  assert.equal(usableHalfTiles(blocked), 1222)
  assert.match(placementError(blocked, piece('a', 0, 0))!, /placement map/)
  assert.match(placementError(blocked, piece('a', 14, 2))!, /placement map/)
  assert.equal(placementError(blocked, piece('a', 23, 20)), undefined)
  const cleared = setPlacementMap(blocked, { map: 'spooky-2018', clearRemovable: true })
  assert.equal(usableHalfTiles(cleared), 1464)
  assert.equal(placementError(cleared, piece('a', 14, 2)), undefined)
  const occupied = place(cleared, piece('a', 14, 2))
  assert.strictEqual(setPlacementMap(occupied, { map: 'spooky-2018', clearRemovable: false }), occupied)
  assert.deepEqual(readExport(writeExport('Spooky camp', blocked)).layout, blocked)
})

test('half-tile brush adds and erases a single stroke and skips occupied cells', () => {
  const placed = place(emptyLayout(), piece('a', 12, 12))
  const marked = paintReserved(placed, [{ x: 11, y: 12 }, { x: 12, y: 12 }, { x: 11, y: 13 }], true)
  assert.deepEqual(marked.blocked, [12 * GRID_SIZE + 11, 13 * GRID_SIZE + 11])
  assert.match(placementError(marked, piece('b', 8, 12))!, /reserved/)
  const cleaned = paintReserved(marked, [{ x: 11, y: 12 }, { x: 11, y: 13 }], true)
  assert.deepEqual(cleaned.blocked, [])
})

test('direction-specific views override the front image and remain in V2 backups', () => {
  const front = 'data:image/png;base64,AA=='
  const right = 'data:image/webp;base64,AA=='
  const a = piece('a')
  const frontKey = furnitureArtKey(a.itemId, 0)
  const rightKey = furnitureArtKey(a.itemId, 90)
  let layout = setArtwork(emptyLayout(), frontKey, front)
  assert.deepEqual(resolveFurnitureArt(turn(a), layout.artwork!), { image: front, angle: 90 })
  layout = setArtwork(layout, rightKey, right)
  layout = setArtwork(layout, terrainArtKey('middle', 0), front)
  assert.deepEqual(resolveFurnitureArt(turn(a), layout.artwork!), { image: right, angle: 0 })
  assert.deepEqual(readExport(writeExport('Artwork', layout)).layout, layout)
  assert.throws(() => setArtwork(layout, 'terrain/middle/80', front), /not supported/)
  assert.throws(() => setArtwork(layout, frontKey, 'https://example.com/external.png'), /not supported/)
  assert.strictEqual(setArtwork(layout, frontKey, front), layout)
  assert.equal(setArtwork(layout, rightKey, null).artwork?.[rightKey], undefined)
})

test('V1 portable backups and browser libraries still load without V2 fields', () => {
  const original = { app: 'sanrio-dreamland-designer', version: 1, name: 'V1 campsite', layout: initialLibrary().layouts[0].layout }
  assert.deepEqual(readExport(JSON.stringify(original)), { name: original.name, layout: original.layout })
})

