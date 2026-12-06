# Brooklyn Bridge, Claude swarm brief (from Mmuse, 2026-12-05)

Start from index.html (split from the emailed export into js/ modules). Do not rebuild from scratch. Fix, do not replace with a generic suspension bridge.

## What is wrong
Proportions, geometry and structure are off; not photorealistic. In the default view the towers read as plain slender beige pillars with no clear twin Gothic arches. Fix in order: 1 tower mass and shape, 2 arch shape and placement, 3 deck height, width, promenade, 4 cable sag and stay layout, 5 materials, lighting, photorealism.

## Ground truth (hard constraints, do not invent)
- Total length 6,016 ft (1,833.7 m). Main span 1,595.5 ft (486.3 m). Side spans 930 ft (280 m) each.
- Width 85 ft (25.9 m).
- Tower height 272 ft (82.9 m) above water, about 84.3 m in other surveys.
- Clearance below deck 127 ft (38.7 m) above mean high water. Deck at center about 41.15 m above mean high tide.
- Towers: granite and limestone, Neo-Gothic, each pierced by two tall pointed arches. Arches rise about 36 m above the roadway.
- Main cables: 4, about 40 cm diameter, 5,434 wires in 19 strands.
- Deck: 5 traffic lanes, two way bike lane, raised central pedestrian promenade about 5.5 m wide, above the traffic.
- Trusses parallel to the roadway, about 10 m deep.
- Hybrid cable stayed and suspension: diagonal stays fan from the towers to the deck, plus vertical suspenders.

## Catenary math (keep)
towerDist 486, sag 38, tower top y 84, formula y = a*cosh(z/a) - a + 84 - 38, 128 points z = -243..243, cables at x = -8, -6, 6, 8, TubeGeometry radius 0.6, suspenders every 4.6 m radius 0.08 from deck up to cable.
a = 200 is wrong (tower y ~214, sag ~167). Solved a = 783.2. Show formula and solved a on the page.
Coordinator note: the old spec put the deck at y = 10. Ground truth says ~41 m, and the cable midspan at y = 46 only makes sense with a deck near 41. SPEC.DECK_Y is now 41.

## Photorealism checklist
- Towers: coursed granite blocks, not flat beige. Visible stone courses, cornices, saddle caps. Wide caisson bases in the river.
- Arches: two tall pointed Gothic arches per tower, side by side, traffic passes through. Visible in the default view.
- Cables: 4 thick main cables, dark steel, correct sag. Suspenders vertical, evenly spaced. Stays thinner, darker, anchored to deck edges, not a bright spiderweb.
- Deck: raised central promenade clearly above traffic, railings, lamps, X bracing in the side trusses.
- Water: dark East River tone, no blown out light cone, subtle waves and reflections.
- Shorelines: just beyond each tower, tall Manhattan skyline one end (z<0), low rise Brooklyn the other (z>0).
- Lighting: day, dusk, night presets, soft shadows and haze. No flat Phong hotspot.
- Camera: default is the classic river side three quarter view, both towers and cable sag in profile.

## Keep
The 5 phases (capture, splat, measure, agent rebuild, side by side with SPLAT to SYNTHETIC slider), day/dusk/night, sliders, toggles.

## Done criteria
From the river side view you instantly see two massive stone towers, two pointed arches per tower, the raised promenade, and the sagging cables, with no slender pillars and no bright spiderweb of stays. Every round renders the 3 locked cameras and compares to the reference photos. A change passes only if dimensions are within 2 percent of spec and the towers read as Brooklyn Bridge towers in the default view.

## House rules
No em dashes, en dashes or arrows in visible copy.

## Round 3 ruling (MLow, 2026-12-05)
Cables move to match the photos: SPEC.CABLE_X = [-12.6, -3.9, 3.9, 12.6], SPEC.CABLE_R = 0.2 (40 cm). Catenary a = 783.2, sag 38, tower top 84 unchanged.

## Round 4 ruling (coordinator, 2026-12-05)
- Inner trusses top out level with the promenade floor (chord top 5.15 m above the roadway); the 7.7 m outer trusses stay (brief: 10 m deep).
- Because of those outer trusses, the main span walkway only shows from above about 58 m on the river side: river camera is now (55, 59, 435).
- Stays are 7 cm wire rope. Any river view near the bridge axis looks through the side span fan; that is how the real bridge reads.
- Real sun (NOAA, bridge axis bearing 136.3 from OSM), seasons, weather, live traffic, Jane's Carousel, Empire Stores and Cecconi's at OSM positions.
- Known: the scene is mirrored against the real map (downstream is +x, which appears on the left when facing Brooklyn). Sun and shadows follow the landmarks, not the mirror.
