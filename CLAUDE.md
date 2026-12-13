# N3W YORKERS ONLINE | Claude Code handoff

Start with a visible review. Open the portable Play folder in the delivery, then load the full version from this repo with Play.command on macOS. If you have only the source, put it next to NEW YORKERS SITE and run python3 -B build.py. Python 3.9+ and Node 24 were used. No npm install is needed.

Read the sibling NEW YORKERS SITE/AGENTS.md before changing anything in that project. The artist is MLow. Never deploy. Leave existing uncommitted site work alone. Source changes belong in the game repository. Do not edit GO LIVE PACKAGE, an old snapshot or a downstream clone. Use a commit per idea and update this handoff.

## First review

1. Open Play/Pier-16.html in a WebGL 2 desktop browser. Confirm a cabbie stands on the deck, water and ships are visible, and no missing textures appear. Test daylight, sunset, night and hiding controls. Record the actual screen with the character present. The supplied dusk still predates the game.
2. Press F then W and Shift. Talk with E near the gold ring. Meet Clerk, Felix and Folksinger. Turn back for Robber, Clerk and Folksinger. Check the 3 metre boundary, replay, changing costumes and a reload mid route. Check orientation of Tough, feet against the planks, overlaps, railing clipping and any repeated walking in place. Touch uses Run, L, R, Talk, Jump and Face goal.
3. Check the full local version at http://127.0.0.1:8765/ in two tabs, with different costumes. Each tab should see the other. After closing one, allow three seconds. Only position, yaw and costume sync. The Python relay is loopback only. Keep it off the public site.
4. Visit City Pass, walk through Seaport, Katz, a small room and Honoraries. Match the HUD thumbnails by opening artwork cards. Verify stamps survive reload and Next loads another scene. Check narrow displays, museum panel overlap and back navigation. The room engine stays first person. The 183 catalog entries share one hunt mechanic.
5. Check City Quiz in the portable pair and at /online/quiz. Play ten rounds and check score and replay. This round uses original room renders and does not require WebGL.

## Next work in order

Fix visual or loading defects found in those checks first. Capture a short playable walkthrough on real hardware. Measure memory and frame rate on a phone before adding crowd density. Correct deck collision and camera clipping from measured bounds. Add distinct goals to the waterfront route, then consider rigged avatars in museum rooms using the museum's own collision and navigation data. Do not claim a continuous multiplayer city.

## Site integration

Use the delivery's site/online folder, or regenerate dist/site/online. Copy only online into the canonical website source in a dedicated branch after checking for an existing path. Include online in the existing package builder's directory list. Add a link to /online/ in the source Arcade or navigation builder. The suggested anchor is below.

    <a href="/online/">Play N3W YORKERS ONLINE</a>

Serve /online/ from online/index.html and /online/levels, /online/level and /online/quiz from the matching HTML files. Preserve query and fragment navigation. The static pages reference the same origin's /assets/seaport/, /assets/museum/, /assets/atlas/, /assets/t/, /assets/rooms.js and the dependencies of museum.html. The level wrapper uses a root base URL and the pier uses /assets/seaport/. Keep both. Check that the site build retains the 16 rig files. No public /sync service is needed. The portable HTML files are large and should stay out of the site.

Run python3 preflight.py from the site's _build directory. Resolve any problems before packaging. Use the existing locked build_deploy.py packaging process, then verify all four routes and asset requests on a staging copy. Do not upload. To roll back, revert the dedicated integration commit and rebuild. No website source was edited for this delivery.

## GitHub

The source directory can go into a new private repository. For history, clone the adjacent game.bundle using git clone game.bundle "N3W YORKERS ONLINE". The bundle contains only the game repo. Inspect git log and author details before publishing. No remote is configured. Do not replace the site repo or push to its default branch. A standalone GitHub Pages deployment of site/online would lack the site's art assets. Keep the media and font rights review separate from the source handoff.

## Verification

Run python3 -B build.py, node test.cjs, node test-levels.cjs and node test-build.cjs. The first game test parses real GLBs with stub image decoding. The level test simulates DOM events. The build test parses scripts, checks embedded assets and plays a simulated quiz. They do not test rendering. The originating environment blocked port binding and browser access to local files. Browser QA, performance, actual relay sessions, site preflight and deployment remain open.
