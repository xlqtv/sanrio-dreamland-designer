import assert from 'node:assert/strict'
import test from 'node:test'
import { cornerBounds, defaultAlignment, moveCorners, perspective, resizeCorners, validCorners, type Corners } from '../src/calibration.ts'
import { catalog, catalogById } from '../src/catalog.ts'
import { emptyLayout, paintReserved, placementError, readExport, setPlacementMap, usableHalfTiles, writeExport, type Piece } from '../src/model.ts'

test('the projected grid hits all four photo corners and snaps through its inverse', () => {
  const { corners } = defaultAlignment()
  const map = perspective(corners)
  const units = [[0, 0], [1, 0], [1, 1], [0, 1], [13 / 48, 9 / 48], [40 / 48, 42 / 48]]
  for (const [index, [x, y]] of units.entries()) {
    const projected = map.project(x, y)
    if (index < 4) {
      assert.ok(Math.abs(projected.x - corners[index].x) < 1e-10)
      assert.ok(Math.abs(projected.y - corners[index].y) < 1e-10)
    }
    const restored = map.inverse(projected.x, projected.y)
    assert.ok(Math.abs(restored.x - x) < 1e-10)
    assert.ok(Math.abs(restored.y - y) < 1e-10)
  }
  assert.ok(map.project(1, 0).x - map.project(0, 0).x < map.project(1, 1).x - map.project(0, 1).x)
})

test('alignment resize and translation preserve shape and reject invalid bounds', () => {
  const { corners } = defaultAlignment()
  const original = cornerBounds(corners)
  const resized = resizeCorners(corners, 'x', .8)
  assert.ok(Math.abs(cornerBounds(resized).width - .8) < 1e-10)
  assert.ok(Math.abs(cornerBounds(resized).centerX - original.centerX) < 1e-10)
  const translated = moveCorners(resized, .1, -.11)
  assert.ok(Math.abs(cornerBounds(translated).centerY - (original.centerY - .11)) < 1e-10)
  assert.strictEqual(resizeCorners(corners, 'y', 0), corners)
  assert.strictEqual(moveCorners(corners, 20, 0), corners)
  assert.equal(validCorners([corners[0], corners[2], corners[1], corners[3]]), false)
})

test('custom boundaries and removable obstacles affect placement independently', () => {
  const piece: Piece = { id: 'a', itemId: 'cinnamoroll-couch', rotation: 0, x: 0, y: 0 }
  const boundary = paintReserved(emptyLayout(), [{ x: 0, y: 0 }], true, 'terrainBoundary')
  const blocked = paintReserved(boundary, [{ x: 4, y: 4 }], true, 'removableObstacles')
  assert.match(placementError(blocked, piece)!, /terrain boundary/)
  assert.match(placementError(blocked, { ...piece, x: 4, y: 4 })!, /removable/)
  assert.equal(usableHalfTiles(blocked), 2302)
  const clear = setPlacementMap(blocked, { map: 'custom', clearRemovable: true })
  assert.equal(usableHalfTiles(clear), 2303)
  assert.equal(placementError(clear, { ...piece, x: 4, y: 4 }), undefined)
  assert.match(placementError(clear, piece)!, /terrain boundary/)
  const reclassified = paintReserved(clear, [{ x: 0, y: 0 }], true, 'blocked')
  assert.deepEqual(reclassified.terrainBoundary, [])
  assert.deepEqual(reclassified.blocked, [0])
})

test('V3 grid calibration and restrictions round-trip while V2 still opens', () => {
  const original = emptyLayout()
  const layout = {
    ...original,
    screenshot: { image: 'data:image/webp;base64,AA==', ...defaultAlignment() },
    terrainBoundary: [0, 123], removableObstacles: [124],
  }
  const encoded = writeExport('Campsite from photo', layout)
  assert.equal(JSON.parse(encoded).version, 3)
  assert.deepEqual(readExport(encoded).layout, layout)
  assert.deepEqual(readExport(JSON.stringify({ app: 'sanrio-dreamland-designer', version: 2, name: 'V2', layout: original })).layout, original)
  const corners: Corners = [{ x: .1, y: .1 }, { x: .8, y: .8 }, { x: .1, y: .8 }, { x: .8, y: .1 }]
  assert.throws(() => readExport(writeExport('Bad geometry', { ...layout, screenshot: { ...layout.screenshot, corners } })), /grid coordinates/)
  assert.throws(() => readExport(writeExport('Bad mask', { ...layout, terrainBoundary: [-1] })), /invalid terrain mask/)
  assert.throws(() => readExport(writeExport('Remote screenshot', { ...layout,
    screenshot: { ...layout.screenshot, image: 'https://example.com/camp.png' } })), /invalid screenshot/)
})

test('audit corrections preserve stable IDs and the existing catalog size', () => {
  assert.equal(catalog.length, 220)
  assert.equal(catalog.filter(item => item.verified).length, 205)
  assert.equal(catalog.filter(item => item.legacy && item.verified).length, 54)
  assert.equal(catalogById.get('garden-gazebo')?.category, 'Instruments and Music Equipment')
  assert.equal(catalogById.get('garden-bistro')?.category, 'Table')
  assert.match(catalogById.get('my-melody-bed')!.reference, /wiki\.gg\/wiki\/My_Melody_Bed$/)
})

