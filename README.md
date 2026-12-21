# Statecons

Open animated icons for smart home states. Each icon plays a short
choreography when its state changes: a bulb flickers to life, a lock's
shackle lifts and swings out, a blind rolls up slat by slat. Turning on and
turning off are animated separately.

- **MDI-like style:** 24 x 24 grid, filled shapes, readable at 24 px, so the
  icons sit well next to Material Design Icons.
- **Microcontroller friendly:** every moving piece is a separate part that only
  moves, rotates, scales, skews, fades or changes colour. The same data drives
  a browser and an ESP32 + LVGL display where each part is a font glyph.
- **Tied to Home Assistant:** icons name the HA domain, device class and the
  states they animate between.
- **Easy to contribute, for people and AI agents:** a small, strict format, a
  closed list of motion presets and a validator (planned).

Status: early. The format is a draft; 11 icons so far.

## Try it

Open `gallery/index.html` in a browser. Tap an icon to change its state; use
the 0.25x speed to see each step of the motion.

## Tools

Needs Node.js 18 or newer.

```
npm install
npm run check     # validate every icon in icons/ (or: npm run check -- lock)
npm run build     # rebuild gallery/icons.js from icons/ and presets/
npm run render    # frame strips to icons/<id>/preview.png (or: npm run render -- lock)
npm test          # both, and fail if gallery/icons.js is out of date
```

## How an icon is made

```
icons/lock/
  icon.svg      24 x 24 drawing, one <g id="part-..."> per moving piece
  motion.json   states, rest poses per state, and the step list for each change
```

The full format is in [SPEC.md](SPEC.md). The JSON Schema for `motion.json` is
in [schema/motion.schema.json](schema/motion.schema.json).

## Contributing

Read [AGENTS.md](AGENTS.md) first. It is written for AI coding agents and
works just as well for people: the steps to add an icon, the style rules and
the checks a pull request must pass. Every icon must be an original drawing.

## License

[MIT](LICENSE). Icons and code alike.
