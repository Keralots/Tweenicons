#!/usr/bin/env node
// Builds dist/tweenicons.pack for microcontroller players: every icon's motion.json plus an
// A8 coverage mask of each part at a few sizes, compressed per icon (SPEC.md section 5).
// The full pack is also written to pack/tweenicons.pack, the committed copy that devices install.
// Usage: node tools/pack.js [id ...]   (with ids: only dist/, for tests on a device)
'use strict';
const fs = require('fs');
const path = require('path');
const pack = require('../lib/pack');

const wanted = [...new Set(process.argv.slice(2))].sort();
const ids = wanted.length ? wanted : pack.iconIds();
const data = pack.build(ids.map(id => [id, pack.source(id)]), pack.readPresets());
const { header, base } = pack.open(data);

const dist = path.join(__dirname, '../dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'tweenicons.pack'), data);
if (!wanted.length) {
  const released = path.join(__dirname, '../pack');
  fs.mkdirSync(released, { recursive: true });
  fs.writeFileSync(path.join(released, 'tweenicons.pack'), data);
}
const largest = Math.max(...Object.values(header.icons).map(i => i.raw));
console.log(`dist/tweenicons.pack: ${ids.length} icons, header ${base - 8} B, total ${data.length} B, largest icon ${largest} B unpacked`);
