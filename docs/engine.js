// Copy of lib/engine.js, made by tools/build-gallery.js. Do not edit.
// Tweenicons playback engine: poses, presets and easing, no DOM.
// The reference for every player (gallery, frame renderer, microcontrollers).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TweeniconsEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = { x: 0, y: 0, sx: 1, sy: 1, r: 0, h: 0, k: 0, a: 1, c: 0 };

  // Motion modes (SPEC 4.1): what a player runs for one placed icon.
  const MODES = {
    continuous: { transition: true, loop: true },
    once: { transition: true, loop: false },
    off: { transition: false, loop: false }
  };

  // own: the icon's own mode; empty = use the player's default. Reduced motion always wins.
  function motion(own, fallback, reduced) {
    return reduced ? MODES.off : MODES[own] || MODES[fallback] || MODES.continuous;
  }

  function mix(from, to, t) {
    const value = {};
    for (const key in DEFAULTS) value[key] = from[key] + (to[key] - from[key]) * t;
    return value;
  }

  // A monotone cubic passes through a moving key without braking at every
  // waypoint. Only a change in direction brings that channel to rest.
  function flow(keys, j, u) {
    const [a, from] = keys[j - 1], [b, to] = keys[j], span = b - a;
    const value = mix(from, to, ease.smooth(u));
    function slope(i, key) {
      if (i === 0 || i === keys.length - 1) return 0;
      const [t, v] = keys[i], [l, prev] = keys[i - 1], [r, next] = keys[i + 1];
      const v1 = (v[key] - prev[key]) / (t - l), v2 = (next[key] - v[key]) / (r - t);
      return v1 * v2 > 0 ? 2 * v1 * v2 / (v1 + v2) : 0;
    }
    for (const key in DEFAULTS) {
      if (from[key] !== to[key])
        value[key] += span * u * (1 - u) * ((1 - u) * slope(j - 1, key) - u * slope(j, key));
    }
    return value;
  }

  const ease = {
    flow,
    linear: t => t,
    smooth: t => t * t * (3 - 2 * t),
    in: t => t * t,
    out: t => 1 - (1 - t) ** 2
  };

  function create(presets) {
    function frames(preset, from, to, symmetry = 360) {
      if (preset === 'spin') to = { ...from, r: from.r + 360 };
      if (preset === 'spin-down') to = { ...to, r: symmetry * Math.round((from.r + 305) / symmetry) };
      if (preset === 'coast') to = { ...to, r: symmetry * Math.ceil((from.r + 20) / symmetry) };
      const keys = presets[preset].map(([time, t, override]) => {
        const pose = mix(from, to, t);
        for (const key in override) if (key in DEFAULTS) pose[key] = override[key];
        pose.y += (override && override.yOffset) || 0;
        pose.r += (override && override.rOffset) || 0;
        return [time, pose];
      });
      return [[0, from], ...keys, [1, to]];
    }

    // active: playing towards the second state. loop: repeat from its rest pose.
    function sequence(ic, list, active, loop = false) {
      const tracks = [];
      for (const s of list) {
        [s.part].flat().forEach((name, index) => {
          const p = ic.byName[name];
          const start = s.at + index * s.stagger;
          const keys = frames(s.preset, loop ? p.on : p.pose, active ? p.on : p.off, p.symmetry);
          tracks.push({ p, start, ms: s.ms, keys, curve: ease[s.ease] });
        });
      }
      return { tracks, duration: Math.max(...tracks.map(t => t.start + t.ms)) };
    }

    function sample(seq, elapsed, loop = false) {
      for (const { p, start, ms, keys, curve } of seq.tracks) {
        let t = (elapsed - start) / ms;
        if (loop && t > 0) t %= 1;
        if (t <= 0) { p.pose = keys[0][1]; continue; }
        if (t >= 1) { p.pose = keys[keys.length - 1][1]; continue; }
        const j = keys.findIndex(([time]) => time >= t);
        const [a, from] = keys[j - 1], [b, to] = keys[j];
        const u = (t - a) / (b - a);
        p.pose = curve === flow ? flow(keys, j, u) : mix(from, to, curve(u));
      }
    }

    return { frames, sequence, sample };
  }

  // SVG transform of a part's current pose around its pivot.
  function transform(p) {
    const [cx, cy] = p.pivot, { x, y, sx, sy, r, h, k } = p.pose;
    return `translate(${x + cx} ${y + cy}) rotate(${r}) skewX(${h}) skewY(${k}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  }

  // Part transform including its parent (one level, as in SPEC 3.2).
  function matrix(ic, p) {
    return (p.parent ? transform(ic.byName[p.parent]) + ' ' : '') + transform(p);
  }

  const steps = list => (list || []).map(s => ({
    part: s.parts, preset: s.preset, at: s.at, ms: s.ms, stagger: s.stagger || 0, ease: s.ease || 'flow'
  }));

  // motion.json + the parts of icon.svg in draw order ([{name, art}]) -> a playable icon.
  // Colours stay tokens; each player maps them to its own colours.
  function icon(m, svgParts) {
    const [s0, s1] = m.states;
    const parts = svgParts.map(({ name, art }) => {
      const d = m.parts[name] || {}, fill = d.fill || {};
      return {
        name, art, pivot: d.pivot || [12, 12],
        off: { ...DEFAULTS, ...((d.pose && d.pose[s0]) || {}) },
        on: { ...DEFAULTS, ...((d.pose && d.pose[s1]) || {}) },
        parent: d.parent, clip: d.clip, wipe: d.wipe, symmetry: d.symmetry,
        from: fill.from || 'off', to: fill.to || 'accent'
      };
    });
    const ic = {
      id: m.id, name: m.title, states: m.states, labels: m.labels,
      colors: [m.accent.dark, m.accent.light], parts, motion: m,
      on: steps(m.transitions[s1]), off: steps(m.transitions[s0]),
      loop: m.loop && m.loop[s1] ? steps(m.loop[s1]) : null
    };
    ic.byName = Object.fromEntries(parts.map(p => [p.name, p]));
    for (const p of parts) p.pose = p.off;
    return ic;
  }

  return { DEFAULTS, MODES, motion, mix, flow, ease, create, transform, matrix, icon };
});
