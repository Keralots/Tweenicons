#!/usr/bin/env node
// Renders frame strips of each transition (and loop) to icons/<id>/preview.png.
// Usage: node tools/render.js [id ...] [--frames N] [--light]
'use strict';
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const Engine = require('../lib/engine');
const { svgParts } = require('../lib/svg-parts');
const { THEMES, cell } = require('../lib/draw');

const root = path.join(__dirname, '..');
const presets = JSON.parse(fs.readFileSync(path.join(root, 'presets/presets.json'), 'utf8')).presets;
const engine = Engine.create(presets);

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const FRAMES = Math.max(2, Number(opt('--frames', 8)));
const LIGHT = args.includes('--light') && args.splice(args.indexOf('--light'), 1);

const THEME = LIGHT ? THEMES.light : THEMES.dark;

const BIG = 96, SMALL = 24, GAP = 14, LABEL = 132, PAD = 20, ROW = BIG + SMALL + 54;

// One row: frames across a transition (or one loop period), plus the final rest pose.
function row(ic, title, list, active, loop, y, tagBase) {
  for (const p of ic.parts) p.pose = loop ? p.on : active ? p.off : p.on;
  const seq = engine.sequence(ic, list, active, loop);
  const times = [...Array(FRAMES)].map((_, i) => loop ? seq.duration * i / FRAMES : seq.duration * i / (FRAMES - 1));
  let out = `<text x="${PAD}" y="${y + BIG / 2}" font-size="14" fill="${THEME.text}">${title}</text>`;
  const shots = times.map(t => {
    for (const p of ic.parts) p.pose = loop ? p.on : active ? p.off : p.on;
    engine.sample(seq, t, loop);
    return [Math.round(t) + ' ms', true];
  });
  if (!loop) shots.push(['rest', false]);
  shots.forEach(([label, sampled], i) => {
    const x = PAD + LABEL + i * (BIG + GAP);
    for (const p of ic.parts) p.pose = loop ? p.on : active ? p.off : p.on;
    if (sampled) engine.sample(seq, times[i], loop);
    else for (const p of ic.parts) p.pose = active ? p.on : p.off;
    out += `<rect x="${x}" y="${y}" width="${BIG}" height="${BIG}" rx="12" fill="${THEME.tile}"/>`;
    out += cell(ic, x + 8, y + 8, BIG - 16, `${tagBase}b${i}`, THEME);
    out += `<rect x="${x + (BIG - 40) / 2}" y="${y + BIG + 6}" width="40" height="40" rx="8" fill="${THEME.tile}"/>`;
    out += cell(ic, x + (BIG - SMALL) / 2, y + BIG + 14, SMALL, `${tagBase}s${i}`, THEME);
    out += `<text x="${x + BIG / 2}" y="${y + BIG + 64}" font-size="12" text-anchor="middle" fill="${THEME.text}">${label}</text>`;
  });
  return out;
}

function render(id) {
  const dir = path.join(root, 'icons', id);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'motion.json'), 'utf8'));
  const ic = Engine.icon(m, svgParts(fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8')));
  const [s0, s1] = m.states;
  const rows = [[`to ${s1}`, ic.on, true, false], [`to ${s0}`, ic.off, false, false]];
  if (ic.loop) rows.push([`while ${s1}`, ic.loop, true, true]);
  const width = PAD * 2 + LABEL + (FRAMES + 1) * (BIG + GAP) - GAP;
  const height = PAD * 2 + 30 + rows.length * (ROW + 10);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="100%" height="100%" fill="${THEME.bg}"/>` +
    `<text x="${PAD}" y="${PAD + 16}" font-size="16" font-weight="bold" fill="${THEME.text}">${m.title} (${id})</text>`;
  rows.forEach(([title, list, active, loop], i) => {
    svg += row(ic, title, list, active, loop, PAD + 34 + i * (ROW + 10), `r${i}`);
  });
  svg += '</svg>';
  const png = new Resvg(svg, {
    font: { loadSystemFonts: true, defaultFontFamily: 'Arial' },
    background: THEME.bg
  }).render().asPng();
  const out = path.join(dir, LIGHT ? 'preview-light.png' : 'preview.png');
  fs.writeFileSync(out, png);
  return path.relative(root, out);
}

const iconsDir = path.join(root, 'icons');
const ids = args.length ? args : fs.readdirSync(iconsDir).filter(d => fs.statSync(path.join(iconsDir, d)).isDirectory());
for (const id of ids) console.log(render(id));
