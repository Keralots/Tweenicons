// How much an icon's picture changes between its two rest poses when colour is ignored.
'use strict';
const { Resvg } = require('@resvg/resvg-js');
const { THEMES, cell } = require('./draw');

const SIZE = 48;
const GREY = '#808080';
const THEME = { ...THEMES.dark, off: GREY, ink: '#000000', surface: '#000000' };

// Any colour a part changes to counts as grey; colours a part always has count as white.
function plain(token, first) {
  if (!/^#/.test(token)) return token;
  return first ? '#ffffff' : GREY;
}

// Percent of the drawn picture that differs (0 = same picture, only the colours change).
function change(ic) {
  const plainIcon = { ...ic, colors: [GREY, GREY], parts: ic.parts.map(p => ({ ...p, from: plain(p.from, true), to: plain(p.to, false) })) };
  plainIcon.byName = Object.fromEntries(plainIcon.parts.map(p => [p.name, p]));
  const shot = key => {
    for (const p of plainIcon.parts) p.pose = p[key];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">` +
      `<rect width="100%" height="100%" fill="#000000"/>${cell(plainIcon, 0, 0, SIZE, 's', THEME)}</svg>`;
    return new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels;
  };
  const a = shot('off'), b = shot('on');
  let diff = 0, all = 0;
  for (let i = 0; i < a.length; i += 4) {
    diff += Math.abs(a[i] - b[i]);
    all += Math.max(a[i], b[i]);
  }
  return all ? 100 * diff / all : 0;
}

module.exports = { change };
