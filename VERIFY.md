# VERIFY, round merge1 (verifier, 2026-12-05)

Tools: `node verify/measure.mjs` (raycasts and tube vertices from window.BB, writes verify/measure.json and verify/measure_table.json),
`node verify/phases.mjs` (non shot load, clicks phases 1 2 3 5 4, screenshots to shots/verify_phases/, console and #err, dash/arrow scan).

## 1. Measurements (built vs ground truth)

| item | built | truth | diff | |
|---|---|---|---|---|
| tower masonry top | 83.45 | 82.9 to 84.3 | in range | ok |
| saddle / cable at tower | 84.0 / 84.3 (tube centre) | 84 | +0.4% | ok |
| tower across at road | 43.4 (41.6 body + 0.9 end buttresses each side) | ~42 (41.5 roof, 42.7 water) | +3 to +4.6% | MISS |
| tower along at road | 16.5 | 16.2 | +1.9% | ok |
| base across / along at water (y=8) | 43.8 / 19.8 | 42.7 / 18.0 | +2.6% / +10% | MISS |
| caisson | 50 x 30 | 51 x 31 | -2 / -3% | MISS (minor) |
| arch openings | 10.3, 10.4 | 10.3 | 0 to +1% | ok |
| arch apex above road | 35.95, 36.0 | 36 | 0% | ok |
| arch sill (deck meets tower) | 38.7 (deck underside) | 38.7 | 0% | ok |
| roadway y midspan / at tower | 41.0 / 41.0 | 41.15 centre | -0.4% | ok (brief ambiguous: real deck crowns to midspan, built deck is flat) |
| deck width | 25.9 | 25.9 | 0% | ok |
| truss depth (outer chords) | 6.98 (38.7 to 45.7) | ~10 | -30% | MISS |
| promenade width | 5.5 | 5.5 | 0% | ok |
| promenade above traffic | 5.05 | not in brief (~5.5 real) | -8% | MISS (brief ambiguous) |
| deck underside clearance | 38.7 | 38.7 | 0% | ok |
| main span | 486.0 | 486.3 | -0.1% | ok |
| side span | 280 | 280 | 0% | ok |
| total length | 1833.9 | 1833.7 | 0% | ok |
| cable y midspan | 46.0 | 46 | 0% | ok |
| main cable sag (tube) | 38.3 | 38 | +0.9% | ok |
| cable diameter | 1.2 (r 0.6) | 0.40 | +200% | MISS (brief conflict: brief asks r 0.6 and 40 cm) |
| cable x | -8 -6 6 8 | brief says so | | brief vs photos conflict: refs 2 and 3 show inner pair flanking the promenade (~+-4) and outer pair at the deck edges (~+-12). Built suspenders at x +-6/+-8 land in the traffic lanes (cars at +-4.6, +-11) while stays go to the deck edge (+-12.6). |
| suspender r | 0.08 (16 cm) | brief says so | | real ropes ~5 cm, reads as black poles in close cams |
| stays | 88 (11 per fan) | | | refs show far denser fans |

## 2. Render vs reference (ranked fixes)

1. Deck truss side reads as a pale balustrade on a thin slab, not the deep dark open lattice of ref 1/4. Deepen to 10 m, dark paint, strong verticals and X bracing on the outer face. geometry + materials
2. Stone: clean light beige/grey uniform tile grid (CG brick). Refs: darker warm grey-brown granite, irregular course heights, weathering streaks, rusticated faces; in profile the towers are near white against haze, ref towers are dark against the sky. materials
3. Cable layout and thickness: x = +-6/+-8 bunches cables into two fat pairs; ref 2 shows inner pair near the centre of the tower and outer pair at the corners. r 0.6 is 3x real, near cams show fat black tubes. geometry (needs coordinator call on SPEC.CABLE_X, CABLE_R)
4. Arch shape: lancet rise 11.5 m over 24.5 m vertical jambs looks like a window with a pointed cap; ref 2 curve starts about halfway up the opening, with deep splayed reveals and no heavy impost band. geometry
5. Tower below deck is a plain stepped block; ref 1 shows the three legs continuing to the water as projecting piers with recessed panels. geometry
6. Suspenders and stays black and thick; refs show thin, light painted tan-grey ropes (brief's "dark steel" conflicts with the photos). materials + geometry (SUSP_R)
7. Water: blue, high frequency tiled speckle (obvious in profile); ref 4 calm green-brown with long tower reflections. No light reflections at night. materials + lighting
8. Sky and exposure: day is a flat gradient, low contrast, no clouds; ref 1 deep blue with cumulus and hard sun. Soft shadows are off: console warns PCFSoftShadowMap removed, falling back to PCFShadowMap (core.js). lighting
9. Stay fans too sparse (11 per fan); ref 2 diamond lattice of stays over suspenders. geometry
10. Context: river foreground quay is a flat dark placeholder slab; skyline boxes with uniform window grids; Manhattan Bridge missing (in refs 1 and 4); flat deck (real crowns to midspan, visible in ref 4). geometry + materials

Camera: river default sees the near tower almost end on, so the arches read only as shallow blind arch tops and no sky shows through them; the promenade is not visible from the river cam. Interactive auto orbit around the river target (camera y 5, target y 92) swings under the deck (phase 3 screenshot). cameras

## 3. Done criteria

- River view shows two massive stone towers: PASS (near tower massive, far tower small but stone).
- Two pointed arches per tower visible in the default view: FAIL (near tower arches seen edge on as shallow arch heads, no openings read).
- Raised promenade visible from the river view: FAIL (not discernible).
- Sagging cables visible: PASS.
- No slender pillars: PASS.
- No bright spiderweb of stays: PASS (stays dark; suspender grid is dark and heavy instead).
- 3 locked cameras rendered and compared each round: PASS (merge1 has river, tower, profile, promenade x 3 presets).
- All dimensions within 2 percent: FAIL (truss depth -30%, tower across +3 to 4.6%, base along +10%, cable diameter vs 40 cm).
- Towers read as Brooklyn Bridge towers in the default view: FAIL (partial: massing right, arches and stone character not reading).
- 5 phases work: PASS. Phases 1, 2, 3, 5, 4 clicked in a non shot load, #err empty, no console errors (one three.js warning above).
- House rule, no dashes or arrows in visible copy: FAIL, "↗" after the Threads link and "▶ Run all 5 phases" (index.html/app.js). Phase 3 copy still says "deck datum at y = 10" (app.js line 134), now 41.
