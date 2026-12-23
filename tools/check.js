#!/usr/bin/env node
// Validates icons/<id>/ against SPEC.md. Usage: node tools/check.js [id ...]
'use strict';
const fs = require('fs');
const path = require('path');
const Ajv = require('ajv/dist/2020');
const Engine = require('../lib/engine');
const shape = require('../lib/shape');
const parts = require('../lib/svg-parts');
const { COMPANIONS } = require('./groups');

const root = path.join(__dirname, '..');
const schema = JSON.parse(fs.readFileSync(path.join(root, 'schema/motion.schema.json'), 'utf8'));
const presets = JSON.parse(fs.readFileSync(path.join(root, 'presets/presets.json'), 'utf8')).presets;
const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);

const DEFAULTS = { x: 0, y: 0, sx: 1, sy: 1, r: 0, h: 0, k: 0, a: 1, c: 0 };
const SHAPES = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'polygon']);
const ATTRS = new Set(['id', 'd', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r',
  'points', 'fill-rule', 'transform']);
const MAX_TRANSITION_MS = 1200;
const MAX_OVERFLOW = 0.3;    // units outside the 24 x 24 box at rest, where players cut the art off
const MIN_SHAPE_CHANGE = 4;  // percent of the picture, colour ignored (SPEC 4.1)
// State words Home Assistant sends for these domains; other domains vary too much to check.
const HA_STATES = { cover: ['closed', 'open'], valve: ['closed', 'open'], lock: ['locked', 'unlocked'], binary_sensor: ['off', 'on'], light: ['off', 'on'], switch: ['off', 'on'] };

// Small tag scanner: icon SVGs are plain shapes, no text content or CDATA.
function scanSvg(text, err) {
  const tags = [];
  const body = text.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  let m, depth = 0, last = 0;
  while ((m = re.exec(body))) {
    if (body.slice(last, m.index).trim()) err('unexpected text in SVG: ' + body.slice(last, m.index).trim().slice(0, 40));
    last = re.lastIndex;
    const [, close, name, rawAttrs, selfClose] = m;
    if (close) { depth--; continue; }
    const attrs = {};
    for (const a of rawAttrs.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) attrs[a[1]] = a[2];
    tags.push({ name, attrs, depth });
    if (!selfClose) depth++;
  }
  if (body.slice(last).trim()) err('unexpected text at the end of the SVG');
  if (depth !== 0) err('unbalanced tags in SVG');
  return tags;
}

function checkSvg(file, err) {
  const tags = scanSvg(fs.readFileSync(file, 'utf8'), err);
  const svg = tags[0];
  if (!svg || svg.name !== 'svg') { err('icon.svg must start with <svg>'); return []; }
  if (svg.attrs.viewBox !== '0 0 24 24') err('viewBox must be "0 0 24 24"');
  for (const a of Object.keys(svg.attrs))
    if (a !== 'viewBox' && a !== 'xmlns') err(`<svg> must not have "${a}"`);
  const parts = [];
  for (const t of tags.slice(1)) {
    if (t.depth === 1) {
      if (t.name !== 'g' || !/^part-[a-z][a-z0-9-]*$/.test(t.attrs.id || ''))
        err(`top level holds only <g id="part-<name>">, found <${t.name}${t.attrs.id ? ' id="' + t.attrs.id + '"' : ''}>`);
      else parts.push(t.attrs.id.slice(5));
      for (const a of Object.keys(t.attrs)) if (a !== 'id') err(`part group "${t.attrs.id}" must only have an id, found "${a}"`);
      continue;
    }
    if (!SHAPES.has(t.name)) err(`<${t.name}> is not allowed (allowed: ${[...SHAPES].join(', ')})`);
    for (const a of Object.keys(t.attrs)) if (!ATTRS.has(a)) err(`attribute "${a}" on <${t.name}> is not allowed`);
    if (t.attrs.id) err(`ids are only for part groups, found id "${t.attrs.id}" on <${t.name}>`);
  }
  if (!parts.length) err('icon.svg has no parts');
  return parts;
}

function differs(p, q) {
  return Object.keys(DEFAULTS).some(k => (p?.[k] ?? DEFAULTS[k]) !== (q?.[k] ?? DEFAULTS[k]));
}

// A player swaps a companion for its main icon at rest, so nothing may show the change.
function checkCompanion(m, svgFile, mainId, err) {
  const from = path.join(root, 'icons', mainId);
  const main = JSON.parse(fs.readFileSync(path.join(from, 'motion.json'), 'utf8'));
  const drawing = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  if (drawing(svgFile) !== drawing(path.join(from, 'icon.svg'))) err(`icon.svg must be the same as in icons/${mainId}`);
  const rest = i => {
    const ic = Engine.icon(i, parts.svgParts(drawing(svgFile)));
    return JSON.stringify([i.states[0], i.accent, ic.parts.map(p => [p.name, p.pivot, p.off, p.parent, p.clip, p.wipe, p.from])]);
  };
  if (rest(m) !== rest(main)) err(`the rest state must look the same as in icons/${mainId}`);
}

function checkIcon(dir) {
  const id = path.basename(dir);
  const errors = [];
  const err = msg => errors.push(msg);
  const svgFile = path.join(dir, 'icon.svg');
  const jsonFile = path.join(dir, 'motion.json');
  if (!/^[a-z][a-z0-9-]*$/.test(id)) err('folder name must be lower case letters, digits and "-"');
  if (!fs.existsSync(svgFile)) err('icon.svg is missing');
  if (!fs.existsSync(jsonFile)) err('motion.json is missing');
  if (errors.length) return errors;

  let m;
  try { m = JSON.parse(fs.readFileSync(jsonFile, 'utf8')); } catch (e) { return ['motion.json: ' + e.message]; }
  if (!validate(m)) {
    for (const e of validate.errors) err(`motion.json${e.instancePath || ''}: ${e.message}`);
    return errors;
  }
  const svgParts = checkSvg(svgFile, msg => err('icon.svg: ' + msg));
  if (m.id !== id) err(`"id" is "${m.id}", the folder is "${id}"`);

  const names = Object.keys(m.parts);
  for (const n of svgParts) if (!names.includes(n)) err(`part "${n}" is in icon.svg but not in motion.json "parts"`);
  for (const n of names) if (!svgParts.includes(n)) err(`part "${n}" is in motion.json but not in icon.svg`);
  if (new Set(svgParts).size !== svgParts.length) err('icon.svg has a part name twice');

  const [s0, s1] = m.states;
  for (const [n, p] of Object.entries(m.parts)) {
    if (p.parent) {
      if (!svgParts.includes(p.parent)) err(`part "${n}": parent "${p.parent}" does not exist`);
      else if (svgParts.indexOf(p.parent) >= svgParts.indexOf(n)) err(`part "${n}": parent "${p.parent}" must come earlier in icon.svg`);
    }
    for (const s of Object.keys(p.pose || {}))
      if (!m.states.includes(s)) err(`part "${n}": pose for unknown state "${s}"`);
  }

  const words = HA_STATES[m.ha.domain];
  if (words && !m.ha.state_from && words.join() !== m.states.join())
    err(`"states" for a ${m.ha.domain} are ${JSON.stringify(words)}, found ${JSON.stringify(m.states)}`);

  const keys = Object.keys(m.transitions);
  if (!keys.includes(s0) || !keys.includes(s1)) err(`"transitions" needs exactly the states "${s0}" and "${s1}"`);
  for (const s of Object.keys(m.loop || {})) if (!m.states.includes(s)) err(`"loop" for unknown state "${s}"`);

  const lists = [...Object.entries(m.transitions).map(([s, l]) => ['transition to ' + s, l, false]),
                 ...Object.entries(m.loop || {}).map(([s, l]) => ['loop in ' + s, l, true])];
  for (const [where, list, loop] of lists) {
    let end = 0;
    for (const st of list) {
      if (!presets[st.preset]) err(`${where}: unknown preset "${st.preset}"`);
      for (const n of st.parts) if (!m.parts[n]) err(`${where}: unknown part "${n}"`);
      end = Math.max(end, st.at + (st.stagger || 0) * (st.parts.length - 1) + st.ms);
    }
    if (!loop && end > MAX_TRANSITION_MS) err(`${where} ends at ${end} ms, the limit is ${MAX_TRANSITION_MS} ms`);
  }

  // A part that rests differently in the two states would jump without a step.
  for (const [n, p] of Object.entries(m.parts)) {
    if (!differs(p.pose?.[s0], p.pose?.[s1])) continue;
    for (const s of [s0, s1])
      if (!(m.transitions[s] || []).some(st => st.parts.includes(n)))
        err(`part "${n}" rests differently in "${s0}" and "${s1}" but has no step in the transition to "${s}"`);
  }

  if (!errors.length && COMPANIONS[id]) checkCompanion(m, svgFile, COMPANIONS[id], err);

  // With the motion over (mode "once") the states must still look different without colour.
  if (!errors.length) {
    const ic = Engine.icon(m, parts.svgParts(fs.readFileSync(svgFile, 'utf8')));
    const change = shape.change(ic);
    [['off', s0], ['on', s1]].forEach(([key, state]) => {
      const far = shape.overflow(ic, key);
      if (far > MAX_OVERFLOW) err(`at rest in "${state}" the art leaves the 24 x 24 box by ${far.toFixed(2)} units and gets cut off`);
    });
    if (change < MIN_SHAPE_CHANGE)
      err(`the two rest poses differ by ${change.toFixed(1)}% without colour, at least ${MIN_SHAPE_CHANGE}% is needed: change a shape, not only the colour`);
  }
  return errors;
}

const iconsDir = path.join(root, 'icons');
const wanted = process.argv.slice(2);
const dirs = (wanted.length ? wanted : fs.readdirSync(iconsDir)).map(d => path.join(iconsDir, d))
  .filter(d => fs.statSync(d).isDirectory());
let failed = 0;
for (const dir of dirs) {
  const errors = checkIcon(dir);
  if (errors.length) {
    failed++;
    console.log(`FAIL icons/${path.basename(dir)}`);
    for (const e of errors) console.log('  - ' + e);
  } else console.log(`ok   icons/${path.basename(dir)}`);
}
console.log(`${dirs.length - failed} of ${dirs.length} icons passed`);
process.exit(failed ? 1 : 0);
