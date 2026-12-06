import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog } from '../src/catalog.ts'
import { wikiFurnitureFiles } from '../src/wiki-furniture-files.ts'

test('every catalog entry has a matched wiki file page', () => {
  assert.equal(Object.keys(wikiFurnitureFiles).length, catalog.length)
  for (const item of catalog) assert.match(decodeURIComponent(wikiFurnitureFiles[item.id]), /\.(png|jpe?g|webp|gif)$/i)
  assert.equal(wikiFurnitureFiles['cinnamoroll-sofa'], 'Cinnamoroll_Sofa.png')
  assert.equal(wikiFurnitureFiles['my-melody-bed'], 'My_Melody_Bed.png')
  assert.equal(wikiFurnitureFiles['keroppi-gift-boxes'], 'Int_foc63_box_keroppi_cmps.png')
  assert.notEqual(wikiFurnitureFiles['hello-kitty-couch'], wikiFurnitureFiles['hello-kitty-chair'])
})
