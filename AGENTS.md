# Adding or changing an icon (for AI agents and people)

Read [SPEC.md](SPEC.md) once. This page is the short procedure. Follow it in
order and do not skip the checks.

## Steps

1. **Pick the icon.** One HA domain (and device class) with exactly two states
   to animate between. Check `icons/` for an existing icon first. The folder
   name is the id: `icons/garage-door/`.
2. **Plan the parts before drawing.** Write down which pieces move, around
   which pivot, and what each does on the way in and on the way out. Pieces
   that never move can share one part.
3. **Draw `icon.svg`.** 24 x 24, filled shapes only, one
   `<g id="part-<name>">` per part, in rest geometry of the first state, no
   colours (they come from `motion.json`). MDI-like style: minimum feature 1.5
   units, readable at 24 px. Draw it yourself; never trace or copy another
   icon set. `icons/lock/` is a small complete example.
4. **Write `motion.json`.** Rest poses for both states, then one step list per
   target state. Use only presets from `presets/presets.json`. Give the way in
   and the way out different motion (a door swings open but slams shut).
   Keep each transition within 1200 ms.
5. **Check.** Run `npm install` once, then `npm run check -- <id>` and fix
   every error it lists. Then look at the motion: `npm run render -- <id>`
   writes `icons/<id>/preview.png`, one row of frames per transition (and
   loop) at 96 px with the 24 px version under each frame, ending with the rest
   pose. Open the image and check every frame: nothing cut off, nothing
   vanishing by accident, no jump between the last frame and "rest", the
   state readable at 24 px. People can also open `gallery/index.html` (after
   `npm run build`) at 0.25x speed. `npm test` must pass before a pull
   request; it also builds the device pack, where one icon may unpack to at
   most 64 KB.
6. **Pick a group.** The showcase page sorts icons by Home Assistant domain. For
   a `switch`, `binary_sensor` or `input_boolean` icon add the id to a group in
   `tools/groups.js`, or it lands in Household. A companion variant (another
   motion for the same picture, such as `temperature-falling`) goes in
   `COMPANIONS` there; its drawing and rest state must match the main icon and
   it gets no card of its own. Then run `npm run build`.
7. **Describe the pull request:** the icon, its states, one line per
   transition, and confirm the drawing is original.

## Rules that are easy to break

- Only these channels exist: `x y sx sy r h k a c` (SPEC 3.2). No path
  morphing, no blur, no stroke drawing. A microcontroller must be able to play
  it with transforms, opacity, colour and rectangle clips.
- Every part named in `motion.json` exists in `icon.svg` and the other way
  round.
- A part whose rest pose differs between the states needs a step in both
  transitions, or it jumps.
- The two rest poses must differ in shape, not only in colour, so the icon
  still reads in the `once` and `off` modes (SPEC 4.1). `npm run check` fails
  below 4%.
- `states` are the words Home Assistant sends (`closed` / `open` for a cover).
- Both rest poses stay inside the 24 x 24 box, or players cut the art off. A
  lid or lever that turns often sticks out. `npm run check` measures it.
- Centre the rest pose in the 24 x 24 box. A part that makes room for something
  new moves aside in the active state only.
- Add a `loop` only to things that keep doing something.
- Colour should follow motion (`c` animated by a step), not switch at once.
- Never invent a preset inside an icon. A new preset is a separate pull
  request with a gallery example.
- English only. No em or en dashes in any file.

## Good motion, in short

- Anticipation before a big move, a small overshoot at the end.
- Stagger repeated parts (rays, slats, panels) by 40 to 120 ms.
- Something must read as the state at a glance at 24 px: colour plus one clear
  shape change.
- Loops (fan, flame) are calm; they run for a long time on a small screen.
