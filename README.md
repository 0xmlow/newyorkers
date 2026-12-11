# MOSH LAB 👁️

MLow's glitch instrument. A PhotoMosh style effect rack rebuilt from scratch as a native desktop app and a web page: 60 stackable WebGL effects, 48 presets, seeded randomness, loop perfect GIF export, MP4 and WebM capture, webcam and video input, and the full MLOW x Blossom identity baked in.

Every animation in the engine is periodic, so a GIF's last frame hands off to the first with no seam. Every random decision flows from the seed field, so any look is reproducible forever.

**Play with it online, no install:** [n3wyorkers.com/moshlab](https://n3wyorkers.com/moshlab)

## Run it

```bash
npm install
npm start
```

No build step. The app is plain HTML, CSS, and JavaScript inside `app/`; Electron just gives it a window, a menu, and a Dock icon. You can also open `app/index.html` directly in any Chromium browser and everything works.

On a phone the page stacks: the picture on top, sized to its own shape, the transport under it, one scrolling panel, and a tab bar for SOURCE, EFFECTS, ZONES, PRESETS and EXPORT. The rack has a search box and ON ONLY. Hold ORIG with a finger to see the source, use ERASE in ZONES where a mouse would hold alt, and the fullscreen button falls back to a full page stage where a canvas cannot go fullscreen (iPhone). Photos bigger than the GPU texture limit are shrunk on load.

## Build a distributable

```bash
npm run dist        # macOS dmg (Apple Silicon)
npm run dist:win    # Windows installer
npm run dist:linux  # Linux AppImage
```

Output lands in `dist/`. Unsigned by default; set the usual electron-builder signing env vars if you want notarization.

## The rack

60 effects in five stages. The chain runs top to bottom and every effect can be reordered, locked, and tuned.

- **Geometry**: kaleido, mirror, bulge/pinch, swirl, tile, wave warp, ripple scan, wobble, polar, Droste tunnel
- **Break**: pixelate, LED wall, slices, glitch blocks, datamosh, melt, JPEG crush, crystals, interlace, pixel sort, shatter, lenticular
- **Texture**: RGB shift, bad TV, VHS, noise, ghost trails, glow, blur, sharpen, oil paint, zoom blur, lens fringe, vortex trails
- **Color**: hue/levels, dither lab, posterize, halftone, edges, duotone, heatmap, prism, invert, solarize, deep fry, strobe, neon edges, risograph, channel swap, bit rot
- **Finish**: scanlines, CRT, vignette, code overlay, ASCII, emoji mosaic, emoji rain, petal storm, blossom stamp, cam HUD

### NEW YORKERS 👁️

The NEW YORKERS panel pulls any piece from the census at n3wyorkers.com: by number, by name, at random, your ❤️ faves, or every New Yorker in a wallet (paste a 0x address or a name.eth from the collector list). The paintings load at 1000px straight from the site, so the desktop app needs a connection for this panel; everything else works offline.

### THE MOSH MACHINE 🎰

SPIN (or S) opens the machine. Three reels: WHO (a New Yorker), WHAT (a preset), SEED. Lock any reel to keep it while the others spin; lock WHO on your own piece and pull until it hits. Every pull rolls a rarity, and the rarer the roll the harder it moshes:

| Rarity | Odds | What it does | Chips |
|---|---|---|---|
| COMMON | 55% | the preset as it is | 0 |
| RARE | 25% | the preset plus a mosh on top | +15 |
| EPIC | 13% | the preset plus a HYPER mosh | +40 |
| LEGENDARY | 6% | the preset plus HYPER, confetti | +120 |
| MYTHIC | 1% | THE SIGNATURE plus HYPER, unlocks the 317 preset | +1000 |

A 317 in the piece number or the seed, or a triple in the seed, is a JACKPOT and pays triple. Five rare or better in a row pays a house bonus. A pull costs 10 chips and the house refills you when you are broke: chips are play chips, free, worth nothing and never for sale. DEGEN MODE pulls every five seconds while the window is visible. The last 24 pulls sit in a strip under the reels; click one to bring that exact look back. Exports carry the rarity in the file name, as in `NY4439-The-Powder-Room-Portrait_EPIC_NY-89365.gif`.

### Dither Lab 🧮

Eight threshold algorithms (Bayer 2x2 / 4x4 / 8x8, interleaved gradient noise, white noise, halftone dot, diagonal lines, checker) crossed with seven palettes (gray levels, 1 bit, Game Boy, 8 bit RGB, Blossom brand, print CMY, original color). GIF export additionally runs Floyd Steinberg error diffusion over a median cut palette.

### Mosh buttons

- **MOSH 🎛️** picks 2 to 5 unlocked effects with art directed parameter ranges and orders them sanely.
- **HYPER 🌀** picks 4 to 8 and opens every parameter to its full range.
- **AUTO ♻️** re-rolls on its own every N loops. Point it at the webcam and let it run.
- **🔒** on any effect protects it from all three.
- **↩️** restores the chain from before the last roll.

### Export

- **GIF**: one perfect loop, custom encoder, global palette, dithered.
- **MP4 / WebM**: records N loops of live playback at 30 fps.
- **PNG**: current frame at export resolution.
- **Batch GIF**: the same chain across every loaded image, one file each.

Every export carries the white MLOW wordmark bottom right, with a soft dark halo so it reads on bright art. It is drawn only on the final pass while an export runs, so the live preview stays clean and feedback effects never see it.

### Presets

48 built in, from STILL WAITING and SUBWAY GHOST to TUNNEL VISION, TINY PLANET, PIXEL WATERFALL, WARHOL WALL, HYPERSPACE and THE FLOOD. One click loads the chain; MOSH from there to mutate it.

### Sources

Images (load a whole folder), video files, or the webcam. The chain does not care what it is fed.

### Settings

Everything autosaves as you work and comes back on launch. SAVE ALL exports a portable settings file; presets save individually and travel as JSON.

## Zones 🎯 glitch part of the piece

A zone is a soft selection of the frame. Every effect in the rack carries a chip: ▣ whole frame, ◉ inside the zone, ◎ outside it. Or set CHAIN LANDS to send the whole chain inside or outside at once (that survives MOSH, HYPER and presets). Each image keeps its own zone; exports use it as is.

- 🎯 SUBJECT learns the background from the frame's border and keeps what is left. Good on a clear figure against a ground, a guess on a full bleed painting.
- 🪄 WAND (W) click an object: it grows through like colours and stops at edges. Click again to add, alt click to remove. TOLERANCE sets how far it grows.
- 🌗 TONE click a colour to take it everywhere in the frame.
- 🖌 BRUSH (B), ▭ BOX, ◯ OVAL. Alt erases or cuts out.
- ⬇ MASK loads a white on black PNG or a cut out with alpha. The sharpest object masks come from `subject_mask` in the glitch skills (the Mac's own Vision model): `subject_mask piece.png mask.png`, then ⬇ MASK.
- INVERT, CLEAR, 👁 SHOW, FEATHER, and ZONES ON to bypass without losing the selection.

The zone lives in frame space, so run geometry effects (kaleido, polar, tile) after the zoned ones, or zone them too.

## Noise plates 📡

A plate is any image, animated GIF or video loaded beside the source. The Noise Project loops by Patrick Amadon are CC0 and are what this was built for. LOAD PLATES takes many files at once; pick one from the list. With no file loaded a built in block static stands in.

- The NOISE PLATE effect reads the plate nine ways: screen, add, multiply, difference, overlay, displace, hard cut, plate mosh (the plate decides where the last frame smears through) and hue drive.
- PLATE GATES lets zoned effects show only where the plate is bright (plate only), or only inside the zone and where the plate is bright (zone × plate). GATE LEVEL and GATE SOFT set the cut.
- GIF plates are locked to the loop (PLATE LOOPS per loop), so exports still close on themselves. Video plates free run.

Also new in V3: DATABEND, MACROBLOCK, JPEG BLEED, LUMA DISPLACE, TRACKING ERROR, SLIT SCAN, BIT SHIFT. Sixty nine effects in all, counting N3W TYPE.

## The interface (December 2026)

Three columns on a wide screen: the effect rack, the stage, and a right column with five tabs, SOURCE, SELECT, NOISE, PRESETS and EXPORT (one group at a time, the same groups the phone tab bar uses). The rack has a search box and filter chips: ALL, ON, WARP, BREAK, TEXTURE, COLOR, FINISH. Until a picture is loaded a start bar sits on the stage with OPEN IMAGE OR GIF, RANDOM NEW YORKER and VIDEO. SELECT is the zones panel, renamed and written as two steps: select a part, then choose where the glitch lands.

## The Noise Project, bundled 📡

The NOISE tab shows 45 loops from The Noise Project by Patrick Amadon (CC0). Click one and it becomes the plate, and the NOISE PLATE effect switches on. `app/noise/` holds one JPEG sheet per loop (up to 16 frames at 360 px, about 26 MB in all, fetched only when picked), `thumbs.jpg` for the grid and `noise.js` for the list. They are web cuts made from the full GIFs by a script (ffmpeg select, scale, tile); the full files are not in this repository. Your own images, GIFs and videos still load as plates under YOUR OWN PLATES.

## Animated GIFs in 🎞️

Load a GIF with IMAGES or drop it on the stage and it keeps moving while the chain runs on it. The app reads the file itself (`readGif` in `app.js`: LZW, frame disposal, transparency, interlace; no library, works in every browser and in the desktop app). Frames are kept as canvases and shrunk if the whole loop would not fit in memory (about 90 million pixels on a desktop, 20 million on a phone, and no more than 160 or 60 frames).

- When a GIF comes in, the loop length is set to a whole number of its plays, close to its own speed. Change SECONDS and it replays a whole number of times per loop, so a GIF export still closes.
- GIF, PNG, MP4, WebM and batch export all work on it. Zones, subject select and the wand read the first frame; a zone does not follow motion.
- Noise plates use the same reader where the browser has no ImageDecoder (Safari, Firefox).

## N3W TYPE 🔤 MLow's own fonts

`fonts.js` carries N3W Skyline and N3W Redacted (version 1.200, SIL Open Font License 1.1) as data URIs, so there is still no outside request. Source of truth: `N3W CUSTOM LOGOS/fontbuild/out`; rebuild `fonts.js` from the two woff2 files when the fonts change.

N3W TYPE is the first effect in the rack, so every effect under it moshes the words with the picture. Type any words, pick SKYLINE, REDACTED or MONO, and a layout: one line, stacked, wall (tiled) or ticker (scrolls, and closes with the loop). MOSH and HYPER leave the words, face and layout alone and only move size, position, colour and outline. The interface wordmark and THE MOSH MACHINE title are set in Redacted. The fonts' own rules apply: lowercase becomes capitals, O is the evil eye, NEW YORKERS becomes N3W YORKERS.

## Secrets 🤫

The eye is watching. A few things worth typing, clicking, or entering as a seed. One of them is a number that matters.

## Structure

```
moshlab/
  main.js              Electron shell
  app/
    index.html         layout and brand skin
    effects.js         the 60 GLSL effect definitions
    overlays.js        canvas drawn layers and the preset bank
    casino.js          the NEW YORKERS source and THE MOSH MACHINE
    app.js             engine, UI, export, persistence
    brand-assets.js    MLOW logo, eye, and the 7 Blossom icons as data URIs
    fonts.js           N3W Skyline and N3W Redacted as data URIs
    noise.js           the list of bundled Noise Project plates
    noise/             the plates, one JPEG sheet each, and thumbs.jpg
    zones.js           zones, masks and noise plates
  build/               app icons
```

Adding an effect is one entry in `effects.js`: an id, a stage, a param schema, and a fragment shader. The UI, randomizer, presets, and persistence pick it up automatically.

## Brand

Identity follows the MLow brand system: Ink Black ground, Evil Eye Blue and Shock Pink accents, Georgia display type over Consolas labels, the evil eye as the sovereign mark and the Blossom icons as the community mark.

Built by MLOW with Claude. MIT license.
