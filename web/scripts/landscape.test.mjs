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

import { JSDOM } from 'jsdom';
import axe from 'axe-core';

test('overlay crop, highlight, keyboard selection and original view use the same bounded result', async t => {
  const dom = new JSDOM('<html lang="en"><head><title>Scene</title></head><body><main><h1>Photo</h1><div></div></main></body></html>',
    { url: 'https://example.invalid', runScripts:'outside-only' });
  const {window} = dom;
  Object.assign(globalThis, {window, document:window.document, IS_REACT_ACT_ENVIRONMENT:true});
  const React = require('react');
  const {createRoot} = require('react-dom/client');
  const {TileExplorer} = require('../.test-build/components/TileExplorer.js');
  const network = t.mock.method(globalThis, 'fetch', async () => {throw new Error('Unexpected upload');});
  const root = createRoot(document.querySelector('main > div'));
  const frame = {
    width:10000, height:1, resized_width:1200, resized_height:1, tile_width:150, tile_height:150,
    tiles:10, scores:[{label:'sea', probability:.81, votes:9}, {label:'forest', probability:.19, votes:1}],
    label:'sea', stored_orientation:true,
    regions:Array.from({length:10}, (_, i) => ({
      x:Math.min(120*i,1050), y:0, width:150, height:1, label:i===9?'forest':'sea',
      scores:i===9?{forest:1, sea:0}:{forest:.1, sea:.9},
    })),
  };
  const click = text => React.act(async () => {
    [...document.querySelectorAll('button')].find(button => button.textContent===text).click();
  });
  try {
    await React.act(async () => root.render(React.createElement(TileExplorer,{frame,preview:'blob:example'})));
    const inspector = document.querySelector('.tile-inspector');
    const slider = document.querySelector('[role=slider]');
    assert.match(inspector.textContent,/149 more rows/);
    assert.equal(document.querySelector('svg').getAttribute('viewBox'),'0 0 1200 1');
    await click('forest');
    assert.equal(slider.getAttribute('aria-valuenow'),'10');
    assert.equal(document.querySelector('.tile-map span').style.left, '87.5%');
    assert.equal(document.querySelector('.tile-crop img').style.left, '-700%');
    assert.equal(document.querySelectorAll('.tile-map g rect').length,1);
    assert.match(inspector.querySelector('strong').textContent,/forest · 100%/);
    await click('Original photo');
    assert.equal(document.querySelector('.tile-map svg'),null);
    await React.act(async () => slider.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Home',bubbles:true})));
    assert.equal(slider.getAttribute('aria-valuenow'),'1');
    assert.ok(document.querySelector('.tile-map svg'));
    assert.equal(network.mock.callCount(),0);
    window.eval(axe.source);
    const report=await window.axe.run(window.document, {
      runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
      rules:{'color-contrast':{enabled:false}},
    });
    assert.deepEqual(Array.from(report.violations, v => v.id),[]);
  } finally {
    await React.act(async () => root.unmount());
    window.close();
  }
});
