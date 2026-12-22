#!/usr/bin/env node
// Builds the device pack in memory, reads it back and compares every icon with its source.
'use strict';
const assert = require('assert');
const pack = require('../lib/pack');

const ids = pack.iconIds();
const presets = pack.readPresets();
const sources = ids.map(id => [id, pack.source(id)]);
const data = pack.build(sources, presets);
const { header, base, icon } = pack.open(data);

assert.strictEqual(data.toString('latin1', 0, 4), 'TWPK');
assert.deepStrictEqual(Object.keys(header), ['format', 'levels', 'presets', 'icons']);
assert.strictEqual(header.format, 2);
assert.deepStrictEqual(header.levels, pack.LEVELS);
assert.deepStrictEqual(header.presets, presets);
assert.deepStrictEqual(Object.keys(header.icons), ids);

let at = 0;
for (const [id, src] of sources) {
  const entry = header.icons[id];
  assert.deepStrictEqual(Object.keys(entry), ['title', 'at', 'size', 'raw'], id);
  assert.strictEqual(entry.title, src.motion.title, id);
  assert.strictEqual(entry.at, at, `${id}: blocks must follow each other without gaps`);
  assert.ok(entry.raw <= pack.MAX_RAW, `${id} unpacks to ${entry.raw} B`);
  at += entry.size;

  const got = icon(id);  // also checks raw
  assert.deepStrictEqual(got.motion, src.motion, id);
  assert.deepStrictEqual(got.parts.map(p => p.name), src.parts.map(p => p.name), id);
  let offset = 0;
  src.parts.forEach((part, i) => part.masks.forEach((m, level) => {
    const where = `${id}, part ${part.name}, ${pack.LEVELS[level]} px`;
    assert.deepStrictEqual(got.parts[i].masks[level], [offset, m.x, m.y, m.w, m.h], where);
    assert.ok(got.masks.subarray(offset, offset + m.data.length).equals(m.data), `${where}: mask differs`);
    offset += m.data.length;
  }));
  assert.strictEqual(got.masks.length, offset, `${id}: bytes left over after the masks`);
}
assert.strictEqual(base + at, data.length, 'bytes left over after the last icon');

// An icon over the limit must stop the build.
const big = { motion: { title: 'Big' }, parts: [{ name: 'a', masks: [{ x: 0, y: 0, w: 256, h: 256, data: Buffer.alloc(65536) }] }] };
assert.throws(() => pack.build([['big', big]], {}), /limit/);

console.log(`pack: ${ids.length} icons read back correctly, ${data.length} B`);
