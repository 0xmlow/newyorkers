# THE LOST AND FOUND

A walkable museum of the New York that is not there any more, by MLow with NEW YORKERS.
Ten chambers, none of them a room. Built 2026-12-04 in one sitting, mapped first by GPT-6 Astra on FLORA.

On n3wyorkers.com at /lost since 2026-12-04, registered through build_galleries.py (slug lost) in NEW YORKERS SITE. It also runs from `site/` in this folder.

## Run it

```
python3 _build/build.py          # images, models, census art, bundle, page. Writes site/
python3 _build/build.py --js     # bundle and page only
_build/check.sh                  # 20 headless photographs into work/check, sheet at work/check_sheet.jpg
cd site && python3 -m http.server 4271
```

Keys: WASD walk, mouse look, click or E to use, N next chamber, H back to the Token. Phone: left thumb walks, right thumb looks, tap to use.
URL hooks for captures: `?noplate`, `?shot=1`, `?room=penn`, `?at=a,b,c`, `?look=yaw,pitch`.

## The ten chambers

| # | id | What it is | The shape | The trick |
|---|---|---|---|---|
| 1 | token | The Token, 1953 to 2003 | A brass rotunda with nine doors and a coin turning over your head | Stand on the footprints and the blue scraps in the dome line up into the Y |
| 2 | automat | The Automat, 1912 to 1991 | A cylinder of little glass doors, 56 m tall, a marble ramp winding up it, a leaning stack of sixty pies | Press any door: the whole wall turns and a slice flies to you. Climb the ramp for the way on |
| 3 | penn | Penn Station, Unrolled, 1910 to 1963 | The concourse rolled into a tube. You walk all the way round the inside | Your footprints stay. The clock at the middle keeps the real time |
| 4 | club | The Bathroom at the Club, 1973 to 2006 | A flyer lined pipe with toilets and basins on every side | Flush one and a wave lifts 320 flyers down the pipe. You leave through the amp |
| 5 | checker | The Last Checker, 1922 to 1999 | A traffic island inside a sphere of road. Cabs drive overhead | Click empty air to hail. Every cab stops. The nearest goes off duty |
| 6 | payphone | The Payphone Forest, 1905 to 2022 | A field of payphones with no edge. The doors follow you | One is ringing. Find it and answer. It rings somewhere else |
| 7 | elephant | Inside the Elephant, 1885 to 1896 | The belly of the Coney Island elephant hotel. It breathes | From the footprints the bulbs are an elephant. The eyes look out on Luna Park |
| 8 | mail | Please Do Not Fold the City, 1897 to 1953 | A pneumatic mail carrier you stand in | Pull the handle. You do not move. Everything else does |
| 9 | sandwich | The Sandwich, 1937 to 2016 | Rye floor, rye lid, pastrami walls, pickles for columns | Stand on the plate and the lid comes down to 2.1 m. The pickles take the weight |
| 10 | departures | The Departures Board, 1904 to 1945 | City Hall station as a closed loop. The 6 goes round and does not stop | Return your token at the Lost and Found desk and the whole board flips |

There is an eleventh chamber that is not on the map or in the menu: Your Old Apartment. The last row of the departures board says NOW BOARDING. PRESS ME. Press the board. A walk up the size of a shoebox on a plinth, your furniture and 170 moving boxes in orbit, and a rent sign that climbs faster the closer you stand. No eggs in it.

Three eggs in each, thirty in all. The board in the last chamber keeps your count. Find all thirty and the 6 stops for the first time since 1945.

## How it is made

- `_build/src/main.js`: a small three.js r185 engine. One chamber is in the scene at a time, all at the origin, and a door is a fade cut. Two ways to walk: `flat` (each chamber gives a `walk(x, z, y)` that returns the floor height or null) and `tube` (gravity points out of a cylinder). The kit `K` loads textures, PBR sets, GLBs, signs, vistas and census art.
- `_build/src/chambers.js`: the ten chambers, one `def({...})` each. `build` makes it, `tick` runs it.
- `_build/build.py`: makes generated walls seamless, copies CC0 and owned models, cuts the census art, bundles with esbuild from the site's museum `node_modules`. It refuses to build if a dash or an arrow gets into the page or the chambers.
- `_build/cast_pass.py`: headless Blender, Tripo models down to about 500 KB each.

## What FLORA made, and what it cost

Workspace Creative Partner, project "THE LOST AND FOUND 2026-12-04". About $4.96 in all.

| What | Model | Cost |
|---|---|---|
| The map and the brief (`work/note_astra.txt`) | GPT-6 Astra | $0.35 |
| 23 walls and vistas | GPT Image 2.5 Sunburst | $2.60 |
| 4 concept images for the hero props | GPT Image 2.5 Sunburst | $0.22 |
| Two ranked critiques of the contact sheet | GPT-6 Astra, vision | $0.35 |
| Dolphin urn, elephant hotel, sandwich, phone booth | Tripo H3.1 | $1.44 |

Everything else is CC0 (Poly Haven) or already MLow's: the Checker, the subway car, the lamp post, the cast, the cat.

## What was checked, and what was not

Checked headless: all ten chambers build and photograph with no console errors. Fired in simulation: the sandwich lid and the pickle squash, the mail dispatch, the automat pie, the flush wave, the payphone answer, the token slot, the board into the secret apartment and its door back out, the thirty egg finale, both footprint pictures, the cab hail, the walk all the way round Penn Station, the climb up the automat ramp.

Not checked: a person walking it with a mouse. The room tones (three quiet oscillators per chamber, added late). A phone. Sound (every beep is untested by ear). Whether the two footprint pictures read as a Y and an elephant to a person, as opposed to passing their test.
Scene weight, counted in the page (thousand triangles, meshes): token 55, 72. automat 406, 34. penn 818, 118. club 18, 76. checker 848, 147. payphone 801, 37 (it was 9,213 before far phones became boxes). elephant 202, 50. mail 95, 35. sandwich 171, 66. departures about 400, 79. Frame rate: 60 a second with a 17 ms p95 in every chamber, headless Chrome on Metal at 1600 by 900 on this Mac (shot.py with an --eval timer). Not measured on a phone or an older laptop.
Astra asked for one thing that was not done: a pie with a wedge missing.

## Not done

- It is not registered on n3wyorkers.com. To add it: a `build_galleries.py` entry (copy the `only` one), the nav lists in `assets/site.js`, `build_deploy.py`, `build_seo.py`, the `.gitignore` pair, a title plate and a share card. `shots/` here has twenty stills and a poster to start from.
- No hype film, no posts.
