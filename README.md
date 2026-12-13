# N3W YORKERS ONLINE

A third person game by MLow, laid over his own South Street Seaport build. Chapter 01 is the whole neighborhood:
Pier 16 and the ships, Fulton Street, Schermerhorn Row, the Tin Building, Pier 17, the lighthouse, under the FDR.

Pick one of twelve New Yorkers. Walk, run and jump with real collision. Eight people have jobs for you, five in
all. There are subway tokens in the cracks, sixteen pieces of MLow's art layer to find with their own stories, and
eleven City Pass stamps for walking up to the landmarks. Progress saves in the browser.

## Play it here

Double click `Play.command` on a Mac (Python 3, nothing to install), or run `python3 -B server.py` and open
http://127.0.0.1:8765/. Keep the sibling `NEW YORKERS SITE` folder in place: the server reads the Seaport scene,
the museum rigs and the room renders from it and copies nothing.

WASD or arrows to walk, drag to look, wheel to zoom, Shift to run, Space to jump, E to talk or look, M for the map,
J for the journal, L for the light, F to face the job, H to hide the HUD. On a phone: left thumb walks (push the
stick all the way to run), right thumb looks, TALK and JUMP buttons.

Two tabs on the same machine see each other (position, facing and costume only, through the local relay).

## What is in the repo

| Path | What |
|---|---|
| `src/10_bake.js` | Collision. Renders the finished scene top down once into a walk grid, flood fills what can be reached |
| `src/20_audio.js` | All sound, synthesized with Web Audio. No audio files |
| `src/25_world.js` | Chapter one as data: people, jobs, places, crates |
| `src/30_game.js` | Player, camera, people, jobs, pickups, HUD, map, journal, touch, presence, frame pacing |
| `src/game.css` | The HUD, in the Seaport page's own type and colours |
| `levels.js`, `levels.css` | City Pass: the 183 museum rooms as stamp hunts (first person, the museum's own engine) |
| `quiz.html` | City Quiz: name the room from its render |
| `server.py` | Local server and the two tab relay. Loopback only |
| `build.py` | Writes `dist/site/online/` for n3wyorkers.com/online/ and `dist/Play/City-Quiz.html` |
| `test.cjs`, `test-levels.cjs` | Logic checks. They do not test rendering or feel |

`python3 -B build.py && node test.cjs && node test-levels.cjs`

See `CLAUDE.md` for the state of the work and what is not verified, `GAMEPLAY-NOTES.md` for what was learned.
