# Tweenicons format, draft 0.1

This file defines what an icon is. The playback engine (`lib/engine.js`), used
by the gallery and the tools, is the reference player for this draft; where
they disagree, fix one of them.

## 1. Folder

One folder per icon: `icons/<id>/` with

| File | Required | Content |
|---|---|---|
| `icon.svg` | yes | the drawing, parts in rest geometry (section 2) |
| `motion.json` | yes | states, poses and choreography (section 3) |
| `preview.png` | generated | frame strips at 24 and 96 px, never edited by hand |

`<id>`: lower case, digits and `-`, starts with a letter (`garage-door`).

## 2. icon.svg

- `viewBox="0 0 24 24"`, no `width`/`height`, no `transform` on the root.
- Filled shapes only: `path`, `rect`, `circle`, `ellipse`, `polygon` and
  `g`. No strokes, fills, styles, gradients, filters, masks, text or images;
  colour comes from `motion.json`. Holes use `fill-rule="evenodd"` or a part
  filled with the `ink` colour.
- Each part is a top-level `<g id="part-<name>">` with no other attribute.
  Document order is draw order (first = bottom). Nothing outside a part.
- Parts are drawn in their geometry at rest in the first state. A `transform`
  on a shape or inner group inside a part is allowed (a ray drawn once and
  rotated); the build flattens it.
- `<name>`: lower case, digits and `-`. Repeated pieces are numbered from 1:
  `slat-1`, `slat-2`.
- At most 16 parts. Keep the art inside the 24 x 24 box when every part is at
  rest in either state; motion may leave the box briefly.
- Style: MDI-like. Minimum feature 1.5 units, corner radius 0.4 to 1 unit,
  2 unit keylines. The icon must read at 24 px in both states.
- Original drawings only. Do not trace or copy another icon set.

## 3. motion.json

```json
{
  "$schema": "../../schema/motion.schema.json",
  "id": "lock",
  "title": "Lock",
  "ha": { "domain": "lock" },
  "states": ["locked", "unlocked"],
  "accent": { "dark": "#ffac72", "light": "#ba5020" },
  "parts": {
    "shackle": { "pivot": [16.25, 11], "pose": { "unlocked": { "y": -2, "r": 28, "c": 1 } } },
    "body":    { "pivot": [12, 22],    "pose": { "unlocked": { "c": 1 } } },
    "keyhole": { "pivot": [12, 15.2], "parent": "body", "fill": { "from": "ink" },
                 "pose": { "unlocked": { "r": 90 } } }
  },
  "transitions": {
    "unlocked": [
      { "parts": ["keyhole"], "preset": "turn",       "at": 0,   "ms": 400 },
      { "parts": ["body"],    "preset": "jiggle",     "at": 95,  "ms": 580 },
      { "parts": ["shackle"], "preset": "lift-swing", "at": 230, "ms": 730 }
    ],
    "locked": [
      { "parts": ["shackle"], "preset": "latch", "at": 0,   "ms": 580 },
      { "parts": ["body"],    "preset": "snap",  "at": 450, "ms": 390 },
      { "parts": ["keyhole"], "preset": "reset", "at": 470, "ms": 400 }
    ]
  }
}
```

### 3.1 Top level

| Key | Meaning |
|---|---|
| `id` | same as the folder name |
| `title` | short English name |
| `ha` | `domain` (required), `device_class`, `state_from` (an attribute such as `hvac_action` instead of the entity state) |
| `states` | exactly two HA state values: `[rest, active]`. The first is the default |
| `labels` | optional display names for the two states (`["Closed", "Open"]` for a `binary_sensor`) |
| `accent` | accent colour for a dark and a light background |
| `parts` | one entry per part in `icon.svg`, same names |
| `transitions` | for each target state, the steps played when entering it |
| `loop` | optional: steps repeated while a state lasts (fan, flame, vacuum) |

An icon for one value of an entity with many values (a weather condition) uses
`unknown` as its rest state. A player shows the active state when the entity
equals the second word and the rest state for every other value.

More than two states (a cover that is `opening`, a media player that is
`buffering`) is out of scope for 0.1.

### 3.2 Parts and poses

A pose is a set of channels. Missing channels take the default.

| Channel | Default | Meaning |
|---|---|---|
| `x`, `y` | 0 | translation in grid units |
| `sx`, `sy` | 1 | scale |
| `r` | 0 | rotation, degrees, clockwise |
| `h` | 0 | skew along x, degrees |
| `k` | 0 | skew along y, degrees |
| `a` | 1 | opacity, 0 to 1 |
| `c` | 0 | colour mix from `fill.from` (0) to `fill.to` (1) |

A part's transform, applied to its rest geometry:
`translate(pivot + (x, y)) rotate(r) skewX(h) skewY(k) scale(sx, sy) translate(-pivot)`.
A part with a `parent` gets the parent's transform first, so a keyhole turns
with the lock body. Opacity and colour are not inherited.

Part keys:

| Key | Meaning |
|---|---|
| `pivot` | `[x, y]` in grid units, default `[12, 12]` |
| `pose` | rest pose per state name; a state left out uses all defaults |
| `parent` | name of an earlier part |
| `fill` | `from` / `to` colour tokens, default `off` to `accent` |
| `clip` | `[x, y, w, h]`: fixed clip rectangle (garage door panels) |
| `wipe` | `[x, y, w, h]`: clip rectangle that moves with the part (a switch track filling up) |
| `symmetry` | degrees of rotational symmetry (120 for a three-blade fan); a spin may stop on any multiple |

Colour tokens: `off` (the neutral icon colour), `accent`, `ink` (the
background behind the icon, for cut-outs that move), `surface` (a slightly
raised background), `white`, or a `#rrggbb` value.

### 3.3 Steps

```json
{ "parts": ["ray-3", "ray-2", "ray-4"], "preset": "shoot", "at": 325, "ms": 425, "stagger": 65, "ease": "flow" }
```

| Key | Meaning |
|---|---|
| `parts` | one or more part names; with `stagger`, they start in this order |
| `preset` | a name from `presets/presets.json` |
| `at` | start time in ms from the state change |
| `ms` | duration of each part's motion |
| `stagger` | delay between consecutive parts, default 0 |
| `ease` | `flow` (default), `linear`, `smooth`, `in`, `out` |

A step moves each part from its current pose to its rest pose in the target
state. A part with no step in a transition jumps to that rest pose when the
transition ends; give every part that changes a step.

Limits: a transition ends within 1200 ms (`at + stagger * (n - 1) + ms` for
every step). Loop steps repeat with period `ms` and start from the rest pose of
the looping state.

### 3.4 Presets

A preset is a list of keys `[time, progress, overrides]`:

- `time` is 0 to 1 across the step's `ms`.
- `progress` mixes the start pose (0) and the end pose (1). Values below 0 or
  above 1 give anticipation and overshoot.
- `overrides` set channels to absolute values at that key (a jiggle's
  rotation), or add offsets with `yOffset` / `rOffset`.

The start `[0, 0]` and end `[1, 1]` keys are implied. With `ease: flow` the
motion passes through keys without stopping (monotone cubic); other easings
apply per segment. `spin` adds 360 degrees per period; `spin-down` makes
most of a turn and stops on a multiple of the part's `symmetry`; `coast` stops on
the next one at least 20 degrees ahead, for slow loops.

Presets live in one shared file. Icons pick from that list; a new preset is
its own pull request with a gallery example.

## 4. Playback rules (for any player)

- A state change starts the target state's transition from the current poses.
- A second change during a transition reverses it from the current frame.
- With reduced motion requested, parts jump to the rest pose; loops do not run.
- A microcontroller player renders each part as an alpha mask with an affine
  transform, opacity and a fill colour, and clips to `clip` / `wipe`
  rectangles. Nothing in this format needs more than that.

### 4.1 Motion modes

A player lets the user choose how much an icon moves. The mode belongs to the
place where the icon is used (a tile, a button), not to `motion.json`: the same
icon can loop on one tile and stand still on another.

| Mode | Transition | Loop |
|---|---|---|
| `continuous` | plays | runs while the active state lasts |
| `once` | plays | never runs; the icon holds the active rest pose |
| `off` | none, jumps to the new rest pose | never runs |

- A player has one default mode; each placed icon may override it. With nothing
  set, the default is `continuous`. An unknown value counts as not set.
- A mode change while a loop runs puts the icon in its rest pose at once.
- Reduced motion acts as `off` for every icon.
- With `once`, a player has nothing to draw after the transition, so it can stop
  its timer. Prefer it as the default on slow devices and on pages with many
  looping icons.
- Every icon must work in every mode. With the motion over, its two rest poses
  must look different without colour: at least 4% of the picture changes
  (`npm run check` measures it; turning a symmetric part does not count).
- `loop` stays optional. Give one only to things that keep doing something (a
  fan, a flame, a running machine). An icon without a loop looks the same in
  `continuous` and `once`.
- `lib/engine.js` has the table as `MODES` and the choice as
  `motion(own, fallback, reduced)`.

## 5. Device pack

`node tools/pack.js` writes `dist/tweenicons.pack`, the icons in a form a
microcontroller can read. All numbers are little endian. This is pack format 2;
format 1 (signature `SCPK`) is no longer written.

| Bytes | Content |
|---|---|
| 4 | `TWPK` |
| 4 | header length, unsigned 32-bit |
| header length | header, UTF-8 JSON |
| the rest | one compressed block per icon, in header order, no gaps |

Header:

```json
{ "format": 2, "levels": [32, 64, 128], "presets": {},
  "icons": { "lock": { "title": "Lock", "at": 0, "size": 1200, "raw": 14000 } } }
```

| Key | Meaning |
|---|---|
| `levels` | mask sizes in pixels; 24 grid units equal one level's size |
| `presets` | the content of `presets/presets.json` (section 3.4) |
| `icons` | one entry per icon, sorted by id |
| `at` | start of the icon's block, counted from the end of the header |
| `size` | compressed bytes of the block |
| `raw` | bytes after unpacking, at most 65536 |

A block is a raw deflate stream (RFC 1951, no zlib or gzip wrapper). It
unpacks to:

| Bytes | Content |
|---|---|
| 4 | JSON length, unsigned 32-bit |
| JSON length | `{"motion": {...}, "parts": [{"name", "masks"}]}`, UTF-8 |
| the rest | mask bytes (A8), one per pixel, row by row |

`motion` is the icon's `motion.json` without `$schema`. `parts` is in draw
order; `masks` has one `[offset, x, y, w, h]` per level. `offset` counts from
the first mask byte of this icon, and `x, y` is the top left corner in pixels
from the icon origin. It can be negative when the art sticks out of the box.

A player must refuse a file with another signature or `format`.

## 6. Open questions for 0.2

- `ink` on a non-flat background (glass, photos): a moving cut-out shows the
  wrong colour. Options: real holes only, or a player-side mask.
- Intermediate states (`opening`, `closing`, `buffering`) as loops.
- Following a value (cover position, fan percentage, brightness) instead of
  two states.
