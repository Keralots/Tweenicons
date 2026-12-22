#!/usr/bin/env node
// Builds dist/tweenicons.pack for microcontroller players: every icon's motion.json plus an
// A8 coverage mask of each part at a few sizes. Usage: node tools/pack.js [id ...]
//
// Layout (little endian): "SCPK", u32 header length, header JSON, mask bytes.
// header: {format, levels, presets, icons: {id: {motion, parts: [{name, masks: [[offset, x, y, w, h], ...]}]}}}
// One mask per level; x, y = top-left in pixels from the icon origin at that level (24 units = level px).
'use strict';
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const { svgParts } = require('../lib/svg-parts');

const root = path.join(__dirname, '..');
const LEVELS = [32, 64, 128];
const MARGIN = 6;  // units of room around the 24 x 24 box: rest geometry may stick out a little

function mask(art, level) {
  const scale = level / 24, side = Math.round((24 + MARGIN * 2) * scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" ` +
    `viewBox="${-MARGIN} ${-MARGIN} ${24 + MARGIN * 2} ${24 + MARGIN * 2}"><g fill="#fff">${art}</g></svg>`;
  const img = new Resvg(svg, { shapeRendering: 2, font: { loadSystemFonts: false } }).render();
  const { width: w, height: h, pixels } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (pixels[(y * w + x) * 4 + 3]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  if (x1 < 0) return { x: 0, y: 0, w: 0, h: 0, data: Buffer.alloc(0) };
  const mw = x1 - x0 + 1, mh = y1 - y0 + 1, data = Buffer.alloc(mw * mh);
  for (let y = 0; y < mh; y++)
    for (let x = 0; x < mw; x++) data[y * mw + x] = pixels[((y + y0) * w + x + x0) * 4 + 3];
  const off = Math.round(MARGIN * scale);
  return { x: x0 - off, y: y0 - off, w: mw, h: mh, data };
}

const iconsDir = path.join(root, 'icons');
const wanted = process.argv.slice(2);
const ids = (wanted.length ? wanted : fs.readdirSync(iconsDir)).filter(d => fs.statSync(path.join(iconsDir, d)).isDirectory()).sort();
const presets = JSON.parse(fs.readFileSync(path.join(root, 'presets/presets.json'), 'utf8')).presets;
const blobs = [];
let offset = 0;
const icons = {};
for (const id of ids) {
  const motion = JSON.parse(fs.readFileSync(path.join(iconsDir, id, 'motion.json'), 'utf8'));
  delete motion.$schema;
  const parts = svgParts(fs.readFileSync(path.join(iconsDir, id, 'icon.svg'), 'utf8')).map(({ name, art }) => ({
    name,
    masks: LEVELS.map(level => {
      const m = mask(art, level);
      const entry = [offset, m.x, m.y, m.w, m.h];
      blobs.push(m.data);
      offset += m.data.length;
      return entry;
    })
  }));
  icons[id] = { motion, parts };
}
const header = Buffer.from(JSON.stringify({ format: 1, levels: LEVELS, presets, icons }));
const head = Buffer.alloc(8);
head.write('SCPK', 0, 'ascii');
head.writeUInt32LE(header.length, 4);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist/tweenicons.pack');
fs.writeFileSync(out, Buffer.concat([head, header, ...blobs]));
console.log(`dist/tweenicons.pack: ${ids.length} icons, header ${header.length} B, masks ${offset} B, total ${8 + header.length + offset} B`);
