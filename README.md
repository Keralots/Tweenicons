# Tweenicons

[![Test](https://github.com/Keralots/Tweenicons/actions/workflows/test.yml/badge.svg)](https://github.com/Keralots/Tweenicons/actions/workflows/test.yml)

Open animated icons for smart home states. Each icon plays a short
choreography when its state changes: a bulb flickers to life, a lock's
shackle lifts and swings out, a blind rolls up slat by slat. Turning on and
turning off are animated separately.

![Eighteen icons changing state one after another, then changing back](gallery/demo.gif)

- **MDI-like style:** 24 x 24 grid, filled shapes, readable at 24 px, so the
  icons sit well next to Material Design Icons.
- **Microcontroller friendly:** every moving piece is a separate part that only
  moves, rotates, scales, skews, fades or changes colour. The same data drives
  a browser and an ESP32 + LVGL display, where each part is a small alpha mask.
- **Tied to Home Assistant:** icons name the HA domain, device class and the
  states they animate between.
- **Easy to contribute, for people and AI agents:** a small, strict format, a
  closed list of motion presets and a validator.

Status: early. The format is a draft; 373 icons so far.

## Try it

See all icons moving on the [Tweenicons page](https://tweenicons.stolaris.dev/).

Working on an icon? Open `gallery/index.html` in a browser. Tap an icon to change its state; use
the 0.25x speed to see each step of the motion.

## Tools

Needs Node.js 18 or newer.

```
npm install
npm run check     # validate every icon in icons/ (or: npm run check -- lock)
npm run build     # rebuild the gallery, the page in docs/ and the device pack from icons/ and presets/
npm run render    # frame strips to icons/<id>/preview.png (or: npm run render -- lock)
npm run demo      # rebuild gallery/demo.gif, the animation at the top of this page
npm test          # check, fail if the gallery, docs/ or the device pack is out of date
npm run pack      # rebuild only the device pack; with ids (npm run pack -- lock) a small one in dist/
```

## Device pack

[`pack/tweenicons.pack`](pack/tweenicons.pack) is one file with everything a microcontroller player
needs: the presets, each icon's `motion.json` and an 8-bit alpha (A8) mask of
every part at 32, 64 and 128 px. Each icon is compressed on its own, so a
device keeps the whole pack in flash (under 1 MB) and unpacks only the icons
it shows. The byte layout is in [SPEC.md](SPEC.md), section 5.

### Install on a TouchDeck

In the deck's web portal open **Pages & tiles > Icons > Animated icons** and
press **Install latest from GitHub**. It takes the pack of the newest release.
Without internet access, download `pack/tweenicons.pack` from this page and use
**Upload .pack file** in the same place.

### Making a release

1. Raise `version` in `package.json`, run `npm run build` and `npm test`, commit.
2. Tag that commit `v<version>` and publish a normal release for the tag, not a
   draft or pre-release: devices ask GitHub for the latest release.
3. Never move a published tag. The download network keeps a tag's files for
   good, so a fix needs a new version.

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
