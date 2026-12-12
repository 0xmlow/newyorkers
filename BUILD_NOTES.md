# Build notes

South Street Seaport as it stands on 11 December 2026. The page shows these notes under Build notes; this copy is generated from js/notes.js. The figures that depend on the scene (Pier 16 area, Row heights) are computed live in the page.

## Real photographs
- Every hero surface: 21 photoscanned PBR sets from Poly Haven (CC0), 2k on the Row, Belgian block and paving: albedo, normal and AO/roughness/metal maps, each tiled at its scanned real size (SOURCES.md).
- Street and pier furniture: 21 photoscanned glTF models from Poly Haven (CC0): Seaport style lantern heads, cast iron park benches, oak barrel planters, hydrants, ribbed litter cans, life rings, barrels and crates on Pier 16, utility cabinets under the FDR (assets/models/PROVENANCE.json).
- Salmon brick matched to a 2010 photograph of the Row, Belgian block, granite paving and kerbs, weathered pier planks, corrugated iron, slate, painted and rusted metal, ship deck timber, asphalt, concrete, dormant lawn.
- River normal map: the three.js water normals photograph texture (MIT).
- Four Wikimedia Commons photographs as ground truth (phase 02) and for the side by side (phase 05).

## Procedural
- Geometry is modelled, not scanned: lofted hulls, rigging, the Row's walls, flat Federal lintels, 6 over 6 sashes, slate roofs with hatches and ridge chimneys, the mansard with dormers and iron balconies at the South Street end, Pier 17, the Tin Building, the FDR viaduct, lamp post shafts.
- Windows are not black: each pane shows a room behind the glass (floor, ceiling lamp, back wall, shelves, some blinds), drawn in the glass shader by interior mapping, lit by day and lamp at night. The rooms are invented.
- Ambient occlusion: ground truth ambient occlusion (GTAO) in screen space; ?ao=0 turns it off.
- Background towers: OSM footprints and heights; their windows are drawn in a shader on photo scanned brick, granite or concrete, lit by a fixed rule of hour and building use.
- Sign lettering is set in type, not photographed; colours are chosen, not sampled from the real signs.
- Sky, clouds, sun and moon positions (NOAA sun for 40.706 N on the chosen date), haze, reflections, traffic and pedestrians (eight scanned and rigged figures, counts by hour).

## Unverified or in conflict
- River level: 2.2 m below the street is an estimate.
- Storefront positions along each block are estimated from street numbers and OSM lot numbers. 16 Fulton has no OSM lot: Mure + Grand placed on the next Fulton frontage.
- Lawn Club at 1 Fulton: OSM maps the block as 11 Fulton; placed on the South Street front.
- The Fulton (NE) and Carne Mare (SW) on Pier 17: which end of each face is unverified. Gitano NYC, Mister Dips, Riverdeck Bar: in Pier 17, positions unknown, not placed.
- Balloon Museum and Watermark sign designs and positions; Ambrose funnel colour; W.O. Decker and Pioneer colours and berths.
- Pioneer and W.O. Decker season end: 31 October assumed; the handoff gives only the 29 May 2026 opening.
- Conflicts flagged, not resolved: Pier 17 floor area; Wavertree length (325 ft sparred, 263 ft deck; OSM hull outline 85 m); Schermerhorn Row height (handoff 50 to 60 ft, OSM 17.5 to 19.8 m); street widths except South Street; Pier 15 length (400 to 500 ft; OSM about 172 m); Balloon Museum opening date (15 Jul or 7 Aug 2026); Titanic lighthouse restoration; Pier 17 ice rink.
- Pier 16 area: the OSM deck between the two hulls measures 40,435 sq ft against the handoff's 146,025 sq ft; the larger figure cannot fit between Wavertree and Ambrose as mapped, so the chip shows the handoff figure and the deck follows OSM.
- Reference photographs date from 2008 to 2011: they show the old Pier 17 mall, the Tin Building on its old site and the Peking, which the 2026 scene correctly omits.

## Left out
- Stores and signs not in section 5, and any sign whose address is not verified (Local Color NYC, HIIT The Deck Boxing).
- Shown nowhere as open: Peking, Malibu Farm, Momoya, Bar Wayo, Nike, ESPN, Pasanella, Meow Wolf, Flanker, Hidden Boot, Pier 17 Event Space, ice rink, winter tent, a tower at 250 Water St.
- No splat: none was captured. Phase 02 shows photographs instead, and says so.
- Pioneer and W.O. Decker hidden on 11 December (off season); the Summer fleet button shows them, labelled seasonal.
- No prices, menus or opening hours.

## Art layer by MLow
- The MLow layer is an art layer by MLow over the surveyed scene. None of it is on the site: it is not a store, a sign, an installation or a claim about December 2026. The MLow layer button, or ?eggs=0, removes all of it.
- The threshold: where Fulton Street passes under the FDR to the river, a contour field in MLow's palette paints the viaduct's underside, the nearest columns and the setts, with paint drips down the column casings beside the passage. It glows after dark.
- One Open Eye Flower (MLow's motif sheet) on an iron stem on the Fulton Market Building corner turns to watch the visitor and blinks when clicked. It is the only flower in the scene (the two small witnesses were removed after the second audit).
- Wheatpaste on plywood hoarding at the 250 Water Street lot: the stacked skyline N3W YORKERS logo, four NEW YORKERS pieces and six THE MARKS prints. More pieces at the Tin Building, on Pier 16 and beside Ambrose and the lighthouse, each with its census number and story when clicked.
- A post clock whose two faces read 4:20, Pizza Rat with a slice on Fulton Street, NEW YORKERS stickers on lamp posts, rubber boots and a fisherman's hat at the fish market corner.
- Sixteen eggs; the count found is kept in this browser only. Each card shows the piece and a hint for the next one.
- Two Firefly murals (Nano Banana 2, from MLow's Impermanent Vision references): a waterfront with an eye moon under the wheatpaste on the 250 Water Street hoarding, and a tall gangway and doorway on the blank party wall over the lot, with two work lamps at night. The MLOW WALL view frames them.
- Firefly wallpapers in the rooms behind the windows: a 2x2 sheet (damask, ships, pressed tin, leaf trellis) sampled by the interior shader on about half the homes and a fifth of the shops.

## Live and minted

- On n3wyorkers.com/seaport from 2026-12-12 (site build 20261212-051748). `python3 tools/build_site.py v4` writes site/ for the site's gallery build.
- Drafted as Museum of N3w Yorkers token 211 (see that kit's MINT.md); not sent.
