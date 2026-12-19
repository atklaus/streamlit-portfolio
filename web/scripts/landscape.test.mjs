import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { pickRegion } = require('../.test-build/components/TileExplorer.js');

test('map hits nearest covering tile even on the clipped bottom and near-coincident right edges', () => {
  const tiles = [0, 120, 121].map(x => ({x, y:0, width:150, height:1}));
  assert.equal(pickRegion(tiles, 0, 0), 0);
  assert.equal(pickRegion(tiles, 125, .5), 0);
  assert.equal(pickRegion(tiles, 195, .5), 1);
  assert.equal(pickRegion(tiles, 196, .5), 2);
  assert.equal(pickRegion(tiles, 271, 1), 2);
  assert.equal(pickRegion(tiles, 271, 2), -1);
});
