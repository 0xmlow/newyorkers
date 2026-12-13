# N3W YORKERS ONLINE | handoff

Read the sibling `NEW YORKERS SITE/AGENTS.md` before touching the website. The artist is MLow. No em dashes, en
dashes or arrows in anything a person reads (test.cjs enforces it here). A commit per idea, reasons in the message.

## State on 2026-12-13

Codex built a first prototype on 2026-12-12 without being able to run it: one strip of Pier 16, no collision, a
six press fetch job. It did load once served, but the server sent every `assets/` request to the site root, so the
Seaport's props, murals and eggs all 404ed. That is fixed, and the game layer was rewritten the same night:

- `src/10_bake.js` bakes collision from the scene on the GPU at load (about 0.4 s on an M series Mac). Nothing is
  hand placed. See GAMEPLAY-NOTES.md for how and why.
- Chapter 01 covers the whole Seaport. Ten jobs, eight people, seven wanderers, 72 tokens, 16 eggs, 11 stamps.
- The site edition is `dist/site/online/`, copied into the site by `NEW YORKERS SITE/_build/build_online.py`.

## Added later on 2026-12-13, at MLow's ask

- Movement: run 7.4 m/s, hold Space in the air for the jetpack, Q boosts, F flies, four power ups (11 on the street,
  16 on roofs), and the map travels on a click. Every speed is in the `MOVE` table in `src/30_game.js`.
- A fourth bake pass (`top`) records the highest surface, and `G.pass`, `G.floor` and `G.ceil` treat a body at any
  height. Roofs can be stood on. Falling in the river puts you back on the last dry spot.
- Ten jobs now. The five new ones use the movement: a slice on a 45 second clock, four places in 90 seconds, three
  rooftops, a seagull with a hot dog to catch in the air, and a climb to 100 m. Step types: `talk`, `collect`,
  `tokens`, `visit`, `roofs`, `high`, `catch`, and `secs` (a clock, with `fail`) on a talk or visit step.
- Checked in the browser pane by script, with MLow pressing keys in the same tab: each movement mode, a roof landing,
  the dunk, travel, and all five new jobs through their step changes, the slice failing and being retried.
  Not checked: any of it by hand from start to end, touch buttons on a phone, the jet sound by ear, whether the
  clocks are fair for a person without flying.

## Added on 2026-12-13, third pass, at MLow's ask

- Type: only MLow's two faces. N3W Skyline carries reading text, N3W Redacted the larger labels (it has a strike
  through every letter and fails under about 16 px). Neither has a middle dot or a bold. Fonts ship in `fonts/`.
- Skateboard: `src/15_skate.js` is the kernel from the TEN STYLES ONE CITY galleries, copied whole as `NYO.SK`. Its
  world is the baked grid, so every kerb skates. B gets on, Space ollies, Q R X flip. THE FDR BANKS (kickers, rails,
  a ledge, a gap) is data in `W.park`. Step type `skate: points`.
- Sculptures: the ten Stock Exchange plaza models stand around the Seaport (`W.sculptures`), solid, with a card
  each. Step type `sculpt: n`.
- Chapter 02, WALL STREET: `src/26_world_wall.js` on the /nyse scene. `src/05_level.js` dresses that scene's `NY`
  global as the `BB` the game expects, hides the page's own interface and waits for the plaza models before the
  bake. Six jobs, six people. A subway entrance in each chapter rides to the other (`W.portals`). Local: `/wall`.
  Site: `/online/wall`. One save for both chapters; counts are per chapter (`nTok`, `nSc`, `nStamp`).
- Checked in the browser pane by script: the board in both chapters (11 m/s, ollie plus flip scored), all ten
  Seaport models load, a Wall Street sculpture card, walking into a sculpture stops, the map, the subway prompt in
  both chapters, the chapter buttons on the title. Wall Street held about 49 fps only after the pacer dropped the
  pixel ratio to 0.9: it is a heavier scene than the Seaport.
  Not checked: any Wall Street job played to the end, the subway ride itself (the page change), grinds and the gap
  by hand, the bird over the Exchange, a phone, the packaged /online/wall page in a browser.

## Checked in a real browser (the app's browser pane, Chromium on an M series Mac)

Loads with no console errors, local and site edition. Title, character change, walking, running, wall and railing
collision, the camera boom against buildings, every step of THE LAST TICKET and THE MISSING TIPS, the first step of
FISH BEFORE DAWN, stamps, an egg card, the journal, the big map, the minimap. About 69 fps in a narrow pane and
37 to 40 fps at 1280 by 720 at pixel ratio 1.5 before the pacer steps in.

## Not verified. Say so, do not assume

- No real phone has run it. The touch stick and buttons were only seen laid out, never touched.
- Nobody has listened to the sound. It was written blind and smoke tested with a fake AudioContext.
- FISH BEFORE DAWN past its first step, THE DEADLINE and EXACT CHANGE were not played to the end by hand.
- Two tab presence was not retested after the rewrite. No public multiplayer exists.
- No person has played it for difficulty, pacing or whether the jobs are fun.
- Safari and Firefox are untested.

## Next, in order

1. Play every job through by hand, on a laptop and a phone, and fix what feels wrong. Listen to the sound.
2. Cars: traffic does not collide and does not stop for the player.
3. A run cycle. Running is the walk clip played faster, and it shows.
4. Interiors: the Tin Building and Pier 17 have glass bays. Open one and put a job inside.
5. Stairs and interiors with floors: roofs work now, but the grid is still one ground and one top per cell.
6. Public presence: a Cloudflare Durable Object room. The client already speaks it (`window.NYO_WS`, see
   `netOpen` in `src/30_game.js`): send `{p:[x,y,z,yaw],c:costume}`, receive `{all:{id:[x,y,z,yaw,costume]}}` and
   `{gone:id}`. Do not put the Python relay on the internet.
7. Wall Street is in as chapter two but is thinner than the Seaport: no place of its own to skate, no eggs, the
   crowd in the scene does not collide. Bring it to the Seaport's standard before adding a third.

## Site and GitHub

The site copy is generated: run `python3 build_online.py` in `NEW YORKERS SITE/_build`, never edit `online/` by
hand. `online/level.html` is the museum page plus the hunt panel, so rebuild after museum.html changes.
On GitHub the game is the branch `n3w-yorkers-online` of 0xmlow/newyorkers, like every other project there.
Deploying the site is MLow's word, every time, through `_build/deploy.sh`.
