#!/usr/bin/env node
// Renders the animated preview in the README: gallery/demo.gif.
// Usage: node tools/demo.js [id ...]
'use strict';
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const Engine = require('../lib/engine');
const { svgParts } = require('../lib/svg-parts');
const { THEMES, cell } = require('../lib/draw');
const gif = require('../lib/gif');

const root = path.join(__dirname, '..');
const presets = JSON.parse(fs.readFileSync(path.join(root, 'presets/presets.json'), 'utf8')).presets;
const engine = Engine.create(presets);
const THEME = THEMES.dark;

const IDS = [
  'light', 'lock', 'ceiling-fan', 'garage-door', 'washing-machine', 'blind',
  'door', 'robot-vacuum', 'fireplace', 'motion-sensor', 'umbrella', 'speaker',
  'sprinkler', 'kettle', 'alarm-clock', 'curtain', 'plant', 'tv'
];
const COLS = 6, TILE = 112, ICON = 72, GAP = 12;
// Milliseconds. GIF time runs in 10 ms units; 40 ms is 25 frames a second.
const STEP = 40, STAGGER = 90, ON_AT = 400, OFF_AT = 4000, END = 7000;

const ids = process.argv.length > 2 ? process.argv.slice(2) : IDS;
const icons = ids.map(id => {
  const read = name => fs.readFileSync(path.join(root, 'icons', id, name), 'utf8');
  return Engine.icon(JSON.parse(read('motion.json')), svgParts(read('icon.svg')));
});

// Moves an icon to time t. Frames come in order, so each change starts from the last pose.
function pose(ic, t, delay) {
  const on = ON_AT + delay, off = OFF_AT + delay;
  if (t < on) return;
  if (t < off) {
    ic.rise = ic.rise || engine.sequence(ic, ic.on, true);
    const since = t - on - ic.rise.duration;
    if (since < 0) return engine.sample(ic.rise, t - on);
    for (const p of ic.parts) p.pose = p.on;
    if (!ic.loop) return;
    ic.run = ic.run || engine.sequence(ic, ic.loop, true, true);
    return engine.sample(ic.run, since, true);
  }
  ic.fall = ic.fall || engine.sequence(ic, ic.off, false);
  if (t - off < ic.fall.duration) return engine.sample(ic.fall, t - off);
  for (const p of ic.parts) p.pose = p.off;
}

const width = GAP + COLS * (TILE + GAP);
const height = GAP + Math.ceil(icons.length / COLS) * (TILE + GAP);
const frames = [];
for (let t = 0; t < END; t += STEP) {
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="100%" height="100%" fill="${THEME.bg}"/>`;
  icons.forEach((ic, i) => {
    const x = GAP + i % COLS * (TILE + GAP), y = GAP + Math.floor(i / COLS) * (TILE + GAP);
    pose(ic, t, i * STAGGER);
    svg += `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="16" fill="${THEME.tile}"/>` +
      cell(ic, x + (TILE - ICON) / 2, y + (TILE - ICON) / 2, ICON, `i${i}`, THEME);
  });
  frames.push(new Resvg(svg + '</svg>', { font: { loadSystemFonts: false } }).render().pixels);
}

const out = path.join(root, 'gallery/demo.gif');
const data = gif.encode(frames, width, height, STEP / 10);
fs.writeFileSync(out, data);
console.log(`gallery/demo.gif: ${icons.length} icons, ${frames.length} frames, ${width} x ${height}, ${data.length} B`);
