// Draws a posed icon as SVG markup, in the gallery's theme colours.
'use strict';
const Engine = require('./engine');

const THEMES = {
  dark: { bg: '#0d1016', tile: '#181d26', text: '#a4aebe', off: '#97a4b8', ink: '#10151d', surface: '#181d26' },
  light: { bg: '#f4f6fa', tile: '#ffffff', text: '#505f73', off: '#738297', ink: '#edf1f7', surface: '#ffffff' }
};

const fmt = n => Math.round(n * 1000) / 1000;

function hex(v) { return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)); }
function colour(token, accent, theme) {
  const t = { off: theme.off, accent, ink: theme.ink, surface: theme.surface, white: '#ffffff' }[token];
  return t || token;
}
// Same as CSS color-mix(in srgb, a, b c%): a straight mix of the sRGB values.
function blend(a, b, c) {
  const p = hex(a), q = hex(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * c).toString(16).padStart(2, '0')).join('');
}

// tag: prefix that keeps clip ids unique within one SVG.
function drawIcon(ic, tag, theme) {
  const accent = ic.colors[theme === THEMES.light ? 1 : 0];
  let defs = '', body = '';
  ic.parts.forEach((p, i) => {
    const a = Math.max(0, Math.min(1, p.pose.a)), c = p.pose.c;
    const fill = c <= 0 ? colour(p.from, accent, theme) : c >= 1 ? colour(p.to, accent, theme)
      : blend(colour(p.from, accent, theme), colour(p.to, accent, theme), c);
    const m = Engine.matrix(ic, p).replace(/-?\d+\.\d{4,}/g, s => fmt(Number(s)));
    const id = `${tag}-c${i}`;
    if (p.wipe) {
      const [x, y, w, h] = p.wipe;
      defs += `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" transform="${m}"/></clipPath>`;
      body += `<g clip-path="url(#${id})"><g opacity="${fmt(a)}" fill="${fill}">${p.art}</g></g>`;
    } else if (p.clip) {
      const [x, y, w, h] = p.clip;
      defs += `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`;
      body += `<g clip-path="url(#${id})"><g transform="${m}" opacity="${fmt(a)}" fill="${fill}">${p.art}</g></g>`;
    } else {
      body += `<g transform="${m}" opacity="${fmt(a)}" fill="${fill}">${p.art}</g>`;
    }
  });
  return `<defs>${defs}</defs>${body}`;
}

function cell(ic, x, y, size, tag, theme) {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" overflow="visible">${drawIcon(ic, tag, theme)}</svg>`;
}

module.exports = { THEMES, cell };
