#!/usr/bin/env node
// Builds the device pack in memory, reads it back and compares every icon with its source,
// then does the same with the committed pack/tweenicons.pack.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const pack = require('../lib/pack');

const ids = pack.iconIds();
const presets = pack.readPresets();
const sources = ids.map(id => [id, pack.source(id)]);
// Another platform may round an edge pixel differently, so a mask may be off by a few levels.
function same(a, b) {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 4);
}

function verify(data) {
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
      assert.ok(same(got.masks.subarray(offset, offset + m.data.length), m.data), `${where}: mask differs`);
      offset += m.data.length;
    }));
    assert.strictEqual(got.masks.length, offset, `${id}: bytes left over after the masks`);
  }
  assert.strictEqual(base + at, data.length, 'bytes left over after the last icon');
}

const built = pack.build(sources, presets);
verify(built);

// The committed pack is what devices download, so it must hold exactly these icons.
// Contents are compared, not bytes: zlib versions compress differently.
const file = path.join(__dirname, '../pack/tweenicons.pack');
const released = fs.readFileSync(file);
assert.ok(released.length <= 2 * 1024 * 1024, 'pack/tweenicons.pack is over the 2 MB device limit');
try {
  verify(released);
} catch (e) {
  console.error(`pack/tweenicons.pack is out of date, run: npm run pack\n${e.message}`);
  process.exit(1);
}

// An icon over the limit must stop the build.
const big = { motion: { title: 'Big' }, parts: [{ name: 'a', masks: [{ x: 0, y: 0, w: 256, h: 256, data: Buffer.alloc(65536) }] }] };
assert.throws(() => pack.build([['big', big]], {}), /limit/);

console.log(`pack: ${ids.length} icons read back correctly, ${built.length} B; pack/tweenicons.pack is up to date`);
