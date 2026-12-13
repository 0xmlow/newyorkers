# N3W YORKERS ONLINE | handoff

Read the sibling `NEW YORKERS SITE/AGENTS.md` before touching the website. The artist is MLow. No em dashes, en
dashes or arrows in anything a person reads (test.cjs enforces it here). A commit per idea, reasons in the message.

## State on 2026-12-13

Codex built a first prototype on 2026-12-12 without being able to run it: one strip of Pier 16, no collision, a
six press fetch job. It did load once served, but the server sent every `assets/` request to the site root, so the
Seaport's props, murals and eggs all 404ed. That is fixed, and the game layer was rewritten the same night:

- `src/10_bake.js` bakes collision from the scene on the GPU at load (about 0.4 s on an M series Mac). Nothing is
  hand placed. See GAMEPLAY-NOTES.md for how and why.
- Chapter 01 covers the whole Seaport. Five jobs, eight people, seven wanderers, 72 tokens, 16 eggs, 11 stamps.
- The site edition is `dist/site/online/`, copied into the site by `NEW YORKERS SITE/_build/build_online.py`.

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
5. Rooftops and stairs: the walk grid is one storey. Height bands would allow Pier 17's roof.
6. Public presence: a Cloudflare Durable Object room. The client already speaks it (`window.NYO_WS`, see
   `netOpen` in `src/30_game.js`): send `{p:[x,y,z,yaw],c:costume}`, receive `{all:{id:[x,y,z,yaw,costume]}}` and
   `{gone:id}`. Do not put the Python relay on the internet.
7. A second neighborhood, to the same standard, joined by a subway ride. Not before the first one is right.

## Site and GitHub

The site copy is generated: run `python3 build_online.py` in `NEW YORKERS SITE/_build`, never edit `online/` by
hand. `online/level.html` is the museum page plus the hunt panel, so rebuild after museum.html changes.
On GitHub the game is the branch `n3w-yorkers-online` of 0xmlow/newyorkers, like every other project there.
Deploying the site is MLow's word, every time, through `_build/deploy.sh`.
