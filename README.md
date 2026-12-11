# South Street Seaport, 11 December 2026

A walkable three.js model of the Seaport as it stands on 11 December 2026: Schermerhorn Row, Fulton Street, the Fulton Market Building, the Tin Building, Pier 15, 16 and 17, the FDR Drive, the 250 Water Street lot and the museum fleet. Plain files, no build step.

## Run it

It must be served over http (the browser will not load the textures and models from a file:// page).

```bash
cd "/Users/degens/Desktop/NEW YORKERS BY MLOW/SOUTH STREET SEAPORT 2026-12-11"
```

```bash
python3 -m http.server 8317 --bind 127.0.0.1
```

Then open http://127.0.0.1:8317/ . In Claude Code the same server is the `seaport` entry in .claude/launch.json.

## Controls

Drag to look, right drag or two fingers to pan, scroll to zoom. Day, Dusk, Night and the date and hour sliders set the real sun and moon for that time. Fulton St, Pier 16 and Aerial jump the camera; Walk Pier 16 walks the pier. Stores lists every verified tenant; Build notes says what is photographed, what is modelled, what is unverified and what is left out.

MLow layer toggles the art layer (see below). Click the things that glint to find the thirteen eggs.

## URL options

| Query | Effect |
|---|---|
| `preset=day\|dusk\|night` | lighting preset |
| `cam=fulton\|pier16\|aerial` | starting camera |
| `cp=x,y,z&ct=x,y,z&fov=n` | custom camera position, target and field of view (scene metres) |
| `eggs=0` | start with the MLow layer off |
| `labels=0` | hide the dimension labels |
| `ao=0` | turn off ambient occlusion (faster on old phones) |
| `panel=notes\|stores` | open a panel on load |

## Files

| Path | What |
|---|---|
| index.html | page, HUD and script order |
| js/core.js, tex.js | renderer, batching, photoscanned PBR materials |
| js/city.js | OSM streets, background city, FDR viaduct, 250 Water St |
| js/row.js | Schermerhorn Row, the Fulton Market Building, storefronts, interior mapped windows |
| js/piers.js | Pier 15, 16, 17, the Tin Building, lighthouse, lamp posts, benches, trees |
| js/ships.js | Wavertree, Ambrose, Pioneer, W.O. Decker |
| js/life.js | traffic and pedestrians by hour |
| js/props.js | photoscanned glTF street and pier furniture |
| js/mlow.js, eggs.data.js | the MLow layer and its eggs |
| js/lighting.js | sun, moon, sky, post processing (GTAO, bloom, SMAA) |
| js/notes.js, app.js | build notes, stores, phases, camera and HUD |
| tools/ | get_textures.py, get_models.py, build_eggs.py, three.entry.js (bundle source) |
| shoot.mjs | Playwright renders to shots/<label>/ (needs the server running) |

## The MLow layer

An art layer by MLow, laid over the survey and never part of the site record: the threshold under the FDR at the foot of Fulton Street painted in a contour field, drips beside it, one Open Eye Flower that watches the visitor, wheatpaste of NEW YORKERS pieces, the N3W YORKERS logo and THE MARKS on the 250 Water Street hoarding, a clock at 4:20, Pizza Rat. SOURCES.md lists every source.
