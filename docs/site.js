// The showcase page. Poses, presets and easing come from engine.js; this file draws them.
'use strict';
const DATA = window.TWEENICONS;
const Engine = window.TweeniconsEngine;
const { sequence, sample } = Engine.create(DATA.presets);
const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const byId = Object.fromEntries(DATA.icons.map(i => [i.motion.id, i]));
const TONES = { off: 'var(--icon-off)', accent: 'var(--hue)', ink: 'var(--icon-ink)', surface: 'var(--tile)', white: '#fff' };
const tone = v => TONES[v] || v;
const title = s => s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ');

let mode = 'continuous', rate = 1;
const motion = () => Engine.motion('', mode, reduced.matches);

/* One drawn icon. Several can show the same data at once. */
let uid = 0;
const players = new Set();

function parse(data) {
  if (!data.art) {
    const doc = new DOMParser().parseFromString(data.svg, 'image/svg+xml');
    data.art = [...doc.documentElement.children].map(g => ({ name: g.id.slice(5), art: g.innerHTML }));
  }
  return Engine.icon(data.motion, data.art);
}

function markup(p, id) {
  const clip = p.clip || p.wipe, glyph = `<g data-part="${p.name}">${p.art}</g>`;
  if (!clip) return glyph;
  const [x, y, w, h, r = 0] = clip;
  return `<defs><clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath></defs><g clip-path="url(#${id})">${glyph}</g>`;
}

// svgs: one or more <svg> elements that show the same pose.
function player(data, svgs, active) {
  const ic = parse(data);
  ic.active = active;
  ic.visible = true;
  ic.clock = 0;
  for (const p of ic.parts) { p.nodes = []; p.masks = []; }
  for (const svg of svgs) {
    const base = 'c' + ++uid + '-';
    svg.innerHTML = ic.parts.map((p, i) => markup(p, base + i)).join('');
    ic.parts.forEach((p, i) => {
      p.nodes.push(svg.querySelector(`[data-part="${p.name}"]`));
      if (p.wipe) p.masks.push(svg.querySelector(`#${base + i} rect`));
    });
  }
  rest(ic);
  if (ic.loop) ic.cycle = sequence(ic, ic.loop, true, true);
  players.add(ic);
  return ic;
}

function paint(ic) {
  for (const p of ic.parts) {
    const parent = p.parent && ic.byName[p.parent].pose;
    if (p.drawn === p.pose && p.drawnParent === parent) continue;
    const { a, c } = p.pose, matrix = Engine.matrix(ic, p);
    const from = tone(p.from), to = tone(p.to);
    const fill = c <= 0 ? from : c >= 1 ? to : `color-mix(in srgb, ${from}, ${to} ${(c * 100).toFixed(2)}%)`;
    for (const n of p.wipe ? p.masks : p.nodes) n.setAttribute('transform', matrix);
    for (const n of p.nodes) {
      n.setAttribute('opacity', Math.max(0, Math.min(1, a)));
      n.style.fill = fill;
    }
    p.drawn = p.pose;
    p.drawnParent = parent;
  }
}

function rest(ic) {
  ic.play = null;
  ic.clock = 0;
  for (const p of ic.parts) p.pose = ic.active ? p.on : p.off;
  paint(ic);
}

const looping = ic => ic.active && ic.cycle && !ic.still && motion().loop;

function turn(ic, active) {
  if (ic.active === active) return;
  ic.active = active;
  if (!motion().transition || !ic.visible) { rest(ic); return; }
  // Switched again while moving: go back along the same path.
  if (ic.play) ic.play.direction *= -1;
  else ic.play = { ...sequence(ic, active ? ic.on : ic.off, active), direction: 1, time: 0 };
  wake();
}

let request = 0, last = 0;
const busy = ic => ic.visible && (ic.play || looping(ic));
function wake() {
  if (request) return;
  last = performance.now();
  request = requestAnimationFrame(tick);
}
function tick(now) {
  request = 0;
  const delta = Math.min(100, Math.max(0, now - last)) * rate;
  let more = false;
  last = now;
  for (const ic of players) {
    if (!busy(ic)) continue;
    if (ic.play) {
      const q = ic.play;
      q.time += delta * q.direction;
      if (q.time >= q.duration || (q.time <= 0 && q.direction < 0)) rest(ic);
      else { sample(q, q.time); paint(ic); }
    } else {
      ic.clock += delta;
      sample(ic.cycle, ic.clock, true);
      paint(ic);
    }
    more = more || busy(ic);
  }
  if (more) request = requestAnimationFrame(tick);
}

function hues(el, m) {
  el.style.setProperty('--dark', m.accent.dark);
  el.style.setProperty('--day', m.accent.light);
}
const stateName = (m, active) => title((m.labels || m.states)[Number(active)]);

/* Hero: a small deck that lives on its own. */
const DECK = [
  ['sunny', 'Weather', 1], ['light', 'Kitchen', 0], ['lock', 'Front door', 0],
  ['fan', 'Bedroom fan', 1], ['roller-shutter', 'Shutters', 0], ['washing-machine', 'Laundry', 1],
  ['garage-door', 'Garage', 0], ['robot-vacuum', 'Vacuum', 0], ['kettle', 'Kettle', 1]
];
const deck = DECK.filter(([id]) => byId[id]).map(([id, name, on]) => {
  const m = byId[id].motion, el = document.createElement('button');
  el.type = 'button';
  el.className = 'tile';
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span><span class="tile-name"></span><span class="tile-state"></span></span>';
  el.querySelector('.tile-name').textContent = name;
  hues(el, m);
  $('#deck').append(el);
  const tile = { el, m, ic: player(byId[id], [el.firstChild], !!on) };
  el.onclick = () => { flip(tile); nextFlip = performance.now() + 4000; };
  label(tile);
  return tile;
});
function label({ el, m, ic }) {
  el.classList.toggle('on', ic.active);
  el.setAttribute('aria-pressed', ic.active);
  el.querySelector('.tile-state').textContent = id2state(m, ic.active);
}
// "unknown" is a weather icon's rest state and means nothing on a tile.
function id2state(m, active) {
  return m.states[0] === 'unknown' && !active ? 'Not now' : stateName(m, active);
}
function flip(tile) { turn(tile.ic, !tile.ic.active); label(tile); }

let paused = false, nextFlip = 0, order = [], deckSeen = true;
setInterval(() => {
  const now = performance.now();
  if (paused || !deckSeen || document.hidden || now < nextFlip || !motion().transition) return;
  if (!order.length) order = deck.map((_, i) => i).sort(() => Math.random() - 0.5);
  flip(deck[order.pop()]);
  nextFlip = now + 1300 / rate;
}, 200);
$('#pause').onclick = () => {
  paused = !paused;
  $('#pause').textContent = paused ? 'play' : 'pause';
};
new IntersectionObserver(([e]) => {
  deckSeen = e.isIntersecting;
  for (const t of deck) t.ic.visible = deckSeen;
  wake();
}).observe($('#deck'));

/* Icon browser. An icon is drawn when it first scrolls into view, and lights up then. */
const FIRST = 84; // icons shown before "Show all"
let allOn = true, group = '', query = '', picked = null, whole = false;
// A companion variant shares its main icon's picture at rest: listed with it, not on its own.
const mains = DATA.icons.filter(i => !DATA.companions[i.motion.id]);
const companionsOf = id => DATA.icons.filter(i => DATA.companions[i.motion.id] === id);
const byTitle = [...mains].sort((a, b) => a.motion.title.localeCompare(b.motion.title, 'en'));
const cards = byTitle.map(data => {
  const m = data.motion, el = document.createElement('button');
  el.type = 'button';
  el.className = 'icon';
  el.title = m.id;
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span>';
  el.lastChild.textContent = m.title;
  hues(el, m);
  const card = {
    el, data, m, ic: null,
    text: [m.id.replace(/-/g, ' '), m.id, m.title, m.ha && m.ha.domain, m.ha && m.ha.device_class, DATA.groups[data.group], ...m.states, ...companionsOf(m.id).map(i => i.motion.title)].flat().filter(Boolean).join(' ').toLowerCase()
  };
  el.onclick = () => { draw(card); switchCard(card, !card.ic.active); pick(card); };
  return card;
});
$('#grid').append(...cards.map(c => c.el));

function draw(card) {
  if (!card.ic) card.ic = player(card.data, [card.el.firstChild], false);
}
function switchCard(card, active) {
  clearTimeout(card.timer);
  turn(card.ic, active);
  card.el.classList.toggle('on', active);
  card.el.setAttribute('aria-pressed', active);
}
const cardOf = new Map(cards.map(c => [c.el, c]));
const seen = new IntersectionObserver(entries => {
  let n = 0;
  for (const e of entries) {
    const card = cardOf.get(e.target);
    if (!e.isIntersecting) { if (card.ic) card.ic.visible = false; continue; }
    const fresh = !card.ic;
    draw(card);
    card.ic.visible = true;
    if (fresh && allOn) card.timer = setTimeout(() => switchCard(card, true), Math.min(900, 80 + 28 * n++));
  }
  wake();
}, { rootMargin: '40px' });
for (const c of cards) seen.observe(c.el);

$('#all').onclick = () => {
  allOn = !allOn;
  $('#all').textContent = allOn ? 'Turn all off' : 'Turn all on';
  for (const c of cards) if (c.ic) switchCard(c, allOn);
};

function filter() {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const cut = !whole && !group && !words.length;
  let n = 0;
  for (const c of cards) {
    const show = (!group || c.data.group === group) && words.every(w => c.text.includes(w));
    if (show) n++;
    c.el.hidden = !show || (cut && n > FIRST);
  }
  $('#found').textContent = n + (n === 1 ? ' icon' : ' icons');
  $('#empty').hidden = n > 0;
  $('#more').hidden = !cut || n <= FIRST;
  $('#more').textContent = `Show all ${n} icons`;
}
const chips = [['', 'All'], ...Object.entries(DATA.groups)].map(([key, name]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = name;
  b.dataset.group = key;
  return b;
});
$('#chips').append(...chips);
function setGroup(key) {
  group = key;
  for (const b of chips) b.setAttribute('aria-pressed', b.dataset.group === key);
  filter();
}
$('#chips').onclick = e => { const b = e.target.closest('button'); if (b) setGroup(b.dataset.group); };
$('#search').oninput = e => { query = e.target.value; filter(); };
$('#more').onclick = () => {
  whole = true;
  filter();
  cards[FIRST].el.focus({ preventScroll: true });
};
$('#clear').onclick = () => { $('#search').value = query = ''; setGroup(''); $('#search').focus(); };

function choose(box, button) {
  for (const b of box.children) b.setAttribute('aria-pressed', b === button);
}
$('#mode').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  mode = b.dataset.mode;
  choose($('#mode'), b);
  for (const ic of players) if (!ic.still) rest(ic);
  wake();
};
$('#speed').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  rate = Number(b.dataset.rate);
  choose($('#speed'), b);
};
reduced.addEventListener('change', () => {
  for (const ic of players) if (!ic.still) rest(ic);
  wake();
});

function pick(card) {
  const m = card.m;
  $('#picked').hidden = false;
  if (picked) picked.el.classList.remove('is-picked');
  picked = card;
  card.el.classList.add('is-picked');
  $('#picked-title').textContent = m.title;
  $('#picked-id').textContent = m.id;
  const cls = m.ha && [m.ha.device_class].flat().filter(Boolean).join(', ');
  $('#picked-info').textContent = `${m.ha ? m.ha.domain : 'any'}${cls ? ' (' + cls + ')' : ''}: ${m.states[0]} / ${m.states[1]}`;
  $('#picked-files').href = 'https://github.com/Keralots/Tweenicons/tree/main/icons/' + m.id;
  $('#picked-companions').replaceChildren(...companionsOf(m.id).map(data => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link-btn';
    b.textContent = 'companion: ' + data.motion.title;
    b.onclick = () => { inspect(data); $('#motion-head').scrollIntoView(); play(); };
    return b;
  }));
  inspect(card.data);
}

/* Timeline of one icon. */
let demo = null, seq = null, forward = true, playing = 0;
function inspect(data) {
  if (demo) players.delete(demo);
  const m = data.motion;
  demo = player(data, [$('#big'), $('#s48'), $('#s24')], false);
  demo.still = true; // moved by the slider, not by the page clock
  hues($('.motion'), m);
  $('#motion-title').textContent = m.title;
  $('#big').setAttribute('aria-label', m.title);
  $('#direction').innerHTML = '';
  [1, 0].forEach(i => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'to ' + m.states[i];
    b.onclick = () => { direct(!!i); play(); };
    $('#direction').append(b);
  });
  direct(true);
}
function direct(on) {
  stop();
  forward = on;
  choose($('#direction'), $('#direction').children[on ? 0 : 1]);
  demo.active = !on;
  rest(demo);
  seq = sequence(demo, on ? demo.on : demo.off, on);
  const box = $('#tracks');
  box.innerHTML = '';
  const steps = demo.motion.transitions[demo.states[Number(on)]];
  const rows = new Map(demo.parts.map(p => [p.name, []]));
  for (const s of steps) [s.parts].flat().forEach((name, i) => rows.get(name).push({ at: s.at + i * (s.stagger || 0), ms: s.ms, preset: s.preset }));
  for (const [name, list] of rows) {
    if (!list.length) continue;
    const row = document.createElement('div');
    row.className = 'track';
    row.innerHTML = '<span class="track-name"></span><span class="lane"></span>';
    row.firstChild.textContent = name;
    for (const s of list) {
      const bar = document.createElement('span');
      bar.className = 'bar';
      bar.textContent = bar.title = s.preset;
      bar.style.left = s.at / seq.duration * 100 + '%';
      bar.style.width = s.ms / seq.duration * 100 + '%';
      row.lastChild.append(bar);
    }
    box.append(row);
  }
  const needle = document.createElement('span');
  needle.className = 'needle';
  box.append(needle);
  seek(0);
}
function seek(t) {
  if (t >= seq.duration) for (const p of demo.parts) p.pose = forward ? p.on : p.off;
  else sample(seq, t);
  paint(demo);
  $('#time').value = Math.round(t / seq.duration * 1000);
  $('#time').setAttribute('aria-valuetext', Math.round(t) + ' ms');
  $('#clock').textContent = Math.round(t) + ' ms';
  $('#tracks').style.setProperty('--at', t / seq.duration);
}
function stop() {
  cancelAnimationFrame(playing);
  playing = 0;
}
function play() {
  stop();
  if (reduced.matches) { seek(seq.duration); return; }
  let t = 0, from = performance.now();
  // Slower than in the list, so the steps can be followed.
  const step = now => {
    t += Math.max(0, now - from) * 0.5;
    from = now;
    seek(Math.min(t, seq.duration));
    playing = t < seq.duration ? requestAnimationFrame(step) : 0;
  };
  playing = requestAnimationFrame(step);
}
$('#play').onclick = play;
$('#time').oninput = e => { stop(); seek(e.target.value / 1000 * seq.duration); };

/* Page. */
const root = document.documentElement;
const themeText = () => { $('#theme').textContent = root.dataset.theme === 'light' ? 'dark theme' : 'light theme'; };
$('#theme').onclick = () => {
  if (root.dataset.theme === 'light') delete root.dataset.theme;
  else root.dataset.theme = 'light';
  try { localStorage.setItem('tweeniconsTheme', root.dataset.theme || 'dark'); } catch (_) {}
  themeText();
};
themeText();
$('#count').textContent = mains.length;
$('#rail-version').textContent = 'v' + DATA.version;

const links = [...document.querySelectorAll('.toc-item')];
const heads = links.map(a => $(a.getAttribute('href')));
function mark() {
  let now = 0;
  heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.4) now = i; });
  if (innerHeight + scrollY >= document.body.scrollHeight - 4) now = heads.length - 1;
  links.forEach((a, i) => a.classList.toggle('is-active', i === now));
}
addEventListener('scroll', mark, { passive: true });
setGroup('');
inspect(byId.lock || DATA.icons[0]);
mark();
