# Sources

Everything the scene is built from. Nothing else was used.

## Photographed PBR textures (tex/)

Poly Haven, CC0. Each set: albedo (`_diff`), OpenGL normal (`_nor`), AO, roughness and metal packed (`_arm`), 1k JPG. Tiled at the real size of the scan.

| Set | Real size (m) | Authors | Used for |
|---|---|---|---|
| brick_wall_001 | 3.0 | Rob Tuytel, Dimitrios Savva | Schermerhorn Row, background brick |
| red_brick_03 | 1.0 | Rob Tuytel | Schermerhorn Row, 211 Water St |
| brick_4 | 0.5 | Rob Tuytel | Schermerhorn Row |
| brick_wall_006 | 3.0 | Jan Burghardt | Fulton Market Building, background brick |
| cobblestone_floor_03 | 2.4 | Rob Tuytel | Belgian block pedestrian streets |
| large_grey_tiles | 3.0 | Rob Tuytel | sidewalks, Pier 17 roof deck |
| weathered_planks | 2.0 | Dario Barresi, Dimitrios Savva | Pier 15, 16, 17 decks, kiosk |
| corrugated_iron | 1.12 | Jenelle van Heerden, Dimitrios Savva | Tin Building, Fulton Market Building roof and canopy |
| roof_slates_02 | 3.0 | Rob Tuytel | Row roofs, dormers |
| rusty_painted_metal | 2.2 | Amal Kumar | ship hulls (relief), painted steel |
| old_wood_floor | 3.0 | Guillaume Monsergent | ship decks |
| asphalt_02 | 3.0 | Rob Tuytel | roads, FDR Drive, 250 Water St lot |
| concrete_wall_004 | 2.0 | Dario Barresi, Charlotte Baglioni | FDR viaduct, bulkhead, Pier 17 slabs |
| granite_wall | 1.9 | Dimitrios Savva | kerbs, lintels, sills, 213 Water St |
| leafy_grass | 2.0 | Charlotte Baglioni | Pier 15 lawn (dormant tint) |
| fabric_pattern_05 | 0.5 | Rob Tuytel | furled sails, awnings (normal and ARM only) |
| green_metal_rust | 1.0 | Rob Tuytel | lighthouse lantern |
| rough_wood | 0.5 | Rob Tuytel | piles, spars, benches, bare trees |
| painted_metal_shutter | 2.0 | Dario Barresi, Rico Cilliers, Charlotte Baglioni | shopfront woodwork, sashes, cast iron |

`water_normals.jpg`: from the three.js repository (examples/textures/waternormals.jpg, r160), MIT licence.

## Reference photographs (refs/), Wikimedia Commons

Licences read from the Commons API on 11 December 2026.

| File | Author | Licence | Taken |
|---|---|---|---|
| Schermerhorne_Row_sunny_morn_north_jeh.jpg | Jim.henderson | CC0 | 14 Aug 2010 |
| Piers_15_16_17_NYC.jpg | Smallbones | CC0 | 3 Jun 2011 |
| Wavertree_VZ_jeh.JPG | Jim.henderson | CC0 | 6 Mar 2010 |
| South_Street_Seaport_Boat.JPG | Andy C | CC BY-SA 3.0 | 23 Oct 2008 |

## Map data

OpenStreetMap contributors, ODbL. Overpass extract around 40.70611 N, 74.00333 W, made for this build (`tools/extract_osm.py` turns `tools/osm.json` into `js/osm.data.js`). Buildings, building parts, coastline, piers, roads.

## Engine and people

three.js r186 bundle, MIT. Lighting, sky and the eight rigged pedestrians come from the Brooklyn Bridge build in this folder.

## Facts

Dimensions (section 4), 2026 fleet and site states, and the December 2026 tenants (section 5) come only from `south-street-seaport-claude-handoff.md`.
