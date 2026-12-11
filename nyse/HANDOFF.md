# NYSE scene, handoff, 11 Dec 2026

Branch `nyse-photoreal` in NEW YORKERS SITE. **Not deployed, not merged, not pushed.**

## Where things are
- Page: `nyse/index.html`. Modules in `nyse/js/`, in load order: core, sky, exchange, neighbours, landmarks, street, interior, people, market, app.
- Quotes: `functions/api/nyse/quotes.js`. Massive when `MASSIVE_API_KEY` is set, otherwise Yahoo last close.
- Notes: `nyse/BUILD-NOTES.txt` lists sources, licences and every unverified figure.
- Audit: `nyse/AUDIT-GEMINI.md` records what was applied and what was declined.
- Captures: `nyse/captures/index.html`, 27 frames.

## Run and shoot
```
node _build/nyse/preview.mjs
node _build/nyse/shoot.mjs <outdir> Day,Dusk,Night broad,federal,wall desktop
node _build/nyse/probe.mjs '<js expression>'
```
The shoot script waits for `window.__NY_READY`. Close up cams: capitals, pediment, window, podium, shopfront, girl, washington, cutaway, floor.

## Traps found this session
- The NYSE mass box once ran the full lot depth, so the mirrored New Street clone covered the Broad Street front. Each half now builds half the lot.
- The `NY.add` batch key must include the target group. Otherwise a local frame merges into a world batch.
- `leafGeometry` produced NaN from `pow` of a tiny negative, which hid the whole carved batch.
- Landmarks must call `NY.flushFacades()`, or only their cornices render.
- OrbitControls `maxPolarAngle` must be about 0.97 pi, or street cameras get lifted.
- Night floods and bloom blow the flag to white easily. Keep floods near 60/90.

## Next
See section 10 of BUILD-NOTES. The pediment figures are the largest gap. The other open items are a fine jointed marble ashlar, cutaway with the shell clipped instead of hidden, and an AgX A/B.
