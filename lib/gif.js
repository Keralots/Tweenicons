// Small animated GIF writer: one shared palette, frames store only what changed.
'use strict';

// Median cut over the colours of all frames ([Uint8Array RGBA]), at most `size` entries.
function palette(frames, size) {
  const count = new Map();
  for (const f of frames)
    for (let i = 0; i < f.length; i += 4) {
      const v = f[i] << 16 | f[i + 1] << 8 | f[i + 2];
      count.set(v, (count.get(v) || 0) + 1);
    }
  const ch = (v, c) => v >> (16 - 8 * c) & 255;
  const box = list => {
    let span = -1, axis = 0;
    for (let c = 0; c < 3; c++) {
      let lo = 255, hi = 0;
      for (const [v] of list) { const x = ch(v, c); if (x < lo) lo = x; if (x > hi) hi = x; }
      if (hi - lo > span) { span = hi - lo; axis = c; }
    }
    // Square root keeps the few antialiased edge pixels from losing to the background.
    return { list, axis, weight: span * Math.sqrt(list.reduce((n, e) => n + e[1], 0)) };
  };
  const boxes = [box([...count])];
  while (boxes.length < size) {
    boxes.sort((a, b) => b.weight - a.weight);
    if (boxes[0].weight <= 0) break;
    const { list, axis } = boxes.shift();
    list.sort((a, b) => ch(a[0], axis) - ch(b[0], axis));
    const half = list.reduce((n, e) => n + Math.sqrt(e[1]), 0) / 2;
    let cut = 0, sum = 0;
    while (cut < list.length - 1 && sum < half) sum += Math.sqrt(list[cut++][1]);
    boxes.push(box(list.slice(0, cut)), box(list.slice(cut)));
  }
  // Each box becomes its most used colour, so flat areas stay exact.
  const colours = boxes.map(b => b.list.reduce((m, e) => e[1] > m[1] ? e : m)[0]);
  const index = new Map();
  for (const v of count.keys()) {
    let best = 0, dist = Infinity;
    colours.forEach((p, i) => {
      const d = (ch(v, 0) - ch(p, 0)) ** 2 + (ch(v, 1) - ch(p, 1)) ** 2 + (ch(v, 2) - ch(p, 2)) ** 2;
      if (d < dist) { dist = d; best = i; }
    });
    index.set(v, best);
  }
  return { colours, index };
}

// LZW with 8-bit input codes, split into GIF sub-blocks.
function lzw(data) {
  const CLEAR = 256, END = 257, bytes = [];
  let bits = 0, n = 0, width = 9, next = 258, dict = new Map();
  const put = code => {
    bits |= code << n;
    for (n += width; n >= 8; n -= 8) { bytes.push(bits & 255); bits >>>= 8; }
  };
  put(CLEAR);
  let cur = data[0];
  for (let i = 1; i < data.length; i++) {
    const key = cur << 8 | data[i], hit = dict.get(key);
    if (hit !== undefined) { cur = hit; continue; }
    put(cur);
    if (next === 4096) {
      put(CLEAR);
      dict = new Map(); next = 258; width = 9;
    } else {
      if (next === 1 << width) width++;
      dict.set(key, next++);
    }
    cur = data[i];
  }
  put(cur);
  put(END);
  if (n > 0) bytes.push(bits & 255);
  const out = [Buffer.from([8])];
  for (let i = 0; i < bytes.length; i += 255) {
    const block = bytes.slice(i, i + 255);
    out.push(Buffer.from([block.length, ...block]));
  }
  out.push(Buffer.from([0]));
  return Buffer.concat(out);
}

// frames: RGBA pixels of equal size. delay: hundredths of a second. Loops forever.
function encode(frames, width, height, delay) {
  const CLEAR = 255, { colours, index } = palette(frames, 255);
  const u16 = v => [v & 255, v >> 8];
  const table = Buffer.alloc(768);
  colours.forEach((v, i) => table.writeUIntBE(v, i * 3, 3));
  const out = [Buffer.from('GIF89a'), Buffer.from([...u16(width), ...u16(height), 0xf7, 0, 0]), table,
    Buffer.from([0x21, 0xff, 11]), Buffer.from('NETSCAPE2.0'), Buffer.from([3, 1, 0, 0, 0])];
  let prev = null, held = null;
  const flush = () => {
    if (!held) return;
    const { x, y, w, h, data, time } = held;
    out.push(Buffer.from([0x21, 0xf9, 4, 0x05, ...u16(time), CLEAR, 0,
      0x2c, ...u16(x), ...u16(y), ...u16(w), ...u16(h), 0]), lzw(data));
  };
  for (const f of frames) {
    const cur = new Uint8Array(width * height);
    for (let i = 0; i < cur.length; i++) cur[i] = index.get(f[i * 4] << 16 | f[i * 4 + 1] << 8 | f[i * 4 + 2]);
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let i = 0; i < cur.length; i++) {
      if (prev && prev[i] === cur[i]) continue;
      const x = i % width, y = (i - x) / width;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    // Nothing changed: show the last frame for longer.
    if (x1 < 0) { held.time += delay; continue; }
    flush();
    const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y + y0) * width + x + x0;
        data[y * w + x] = prev && prev[i] === cur[i] ? CLEAR : cur[i];
      }
    held = { x: x0, y: y0, w, h, data, time: delay };
    prev = cur;
  }
  flush();
  out.push(Buffer.from([0x3b]));
  return Buffer.concat(out);
}

module.exports = { encode };
