// Device pack, format 2 (layout: SPEC.md section 5): build it from icons/ and read it back.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Resvg } = require('@resvg/resvg-js');
const { svgParts } = require('./svg-parts');

const root = path.join(__dirname, '..');
const iconsDir = path.join(root, 'icons');
const SIGNATURE = 'TWPK';
const LEVELS = [32, 64, 128];
const MAX_RAW = 65536;  // most bytes one icon may unpack to on a device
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

function iconIds() {
  return fs.readdirSync(iconsDir).filter(d => fs.statSync(path.join(iconsDir, d)).isDirectory()).sort();
}

function readPresets() {
  return JSON.parse(fs.readFileSync(path.join(root, 'presets/presets.json'), 'utf8')).presets;
}

// What the pack stores for one icon: motion.json and, per part, one mask for each level.
function source(id) {
  const motion = JSON.parse(fs.readFileSync(path.join(iconsDir, id, 'motion.json'), 'utf8'));
  delete motion.$schema;
  const parts = svgParts(fs.readFileSync(path.join(iconsDir, id, 'icon.svg'), 'utf8'))
    .map(({ name, art }) => ({ name, masks: LEVELS.map(level => mask(art, level)) }));
  return { motion, parts };
}

// One icon's unpacked block: u32 JSON length, JSON, mask bytes.
function block({ motion, parts }) {
  const data = [];
  let offset = 0;
  const list = parts.map(({ name, masks }) => ({
    name,
    masks: masks.map(m => {
      const entry = [offset, m.x, m.y, m.w, m.h];
      data.push(m.data);
      offset += m.data.length;
      return entry;
    })
  }));
  const json = Buffer.from(JSON.stringify({ motion, parts: list })), length = Buffer.alloc(4);
  length.writeUInt32LE(json.length);
  return Buffer.concat([length, json, ...data]);
}

// sources: [[id, source(id)], ...] sorted by id.
function build(sources, presets) {
  const icons = {}, blocks = [];
  let at = 0;
  for (const [id, src] of sources) {
    const raw = block(src);
    if (raw.length > MAX_RAW) throw new Error(`${id} unpacks to ${raw.length} B, the limit is ${MAX_RAW} B`);
    const packed = zlib.deflateRawSync(raw, { level: 9 });
    icons[id] = { title: src.motion.title, at, size: packed.length, raw: raw.length };
    at += packed.length;
    blocks.push(packed);
  }
  const header = Buffer.from(JSON.stringify({ format: 2, levels: LEVELS, presets, icons })), head = Buffer.alloc(8);
  head.write(SIGNATURE, 0, 'ascii');
  head.writeUInt32LE(header.length, 4);
  return Buffer.concat([head, header, ...blocks]);
}

// Reads the way a device does: the header first, then single icons on demand.
function open(pack) {
  if (pack.toString('latin1', 0, 4) !== SIGNATURE) throw new Error('not a Tweenicons pack');
  const base = 8 + pack.readUInt32LE(4);
  const header = JSON.parse(pack.toString('utf8', 8, base));
  function icon(id) {
    const { at, size, raw } = header.icons[id];
    const data = zlib.inflateRawSync(pack.subarray(base + at, base + at + size));
    if (data.length !== raw) throw new Error(`${id} unpacks to ${data.length} B, the header says ${raw} B`);
    const start = 4 + data.readUInt32LE(0);
    const { motion, parts } = JSON.parse(data.toString('utf8', 4, start));
    return { motion, parts, masks: data.subarray(start) };
  }
  return { header, base, icon };
}

module.exports = { LEVELS, MAX_RAW, iconIds, readPresets, source, build, open };
