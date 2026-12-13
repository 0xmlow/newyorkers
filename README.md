# N3W YORKERS ONLINE

Run Play.command on Mac with Python 3. Keep the sibling NEW YORKERS SITE folder in place. The server reads its Seaport build, rooms and museum rigs in place. Stop with Control C. Two tabs on this Mac can share the pier. Player positions expire after three seconds. The avatar and ticket progress persist in browser storage.

Follow the gold marker and press E within three metres of each character. Deliver the ticket, then recover the missing tips. Press E after both jobs to replay. Drag to look, use WASD, left Shift and Space. R returns to the start without clearing progress. Gallery links open the existing museum separately. The 12 playable rigs have idle and walk clips. Sprint speeds up the walk. The four idle characters host the missions. Four pedestrians patrol the deck. Each browser tracks its own mission progress. Only player positions, facing and costumes sync between tabs.

Run node test.cjs with Node 24 for the movement smoke test. Image decoding is stubbed. Check camera, deck bounds, character facing, performance and two tabs in Chrome before widening the route. No public server or account system.

## City Pass

Choose City Pass on the pier or open /levels. The first six routes group 39 rooms by theme. The rest follow the museum catalog. Each stop loads the local first-person museum with its own controls. Enter the room, then open the artwork cards matching the first, middle and last thumbnails on the original first page. Smaller walls use fewer targets. In Honoraries open one honorary portrait. Hide folds the task panel. Next loads the next unstamped stop. Replay clears one stamp.

Stamps and partial finds live in browser storage. Pier characters and multiplayer stay on the pier. Run node test-levels.cjs for simulated card events and catalog checks. Browser rendering and actual artwork interactions still need a manual pass.

## Portable and site builds

Run python3 -B build.py. Open dist/Play/Pier-16.html and dist/Play/City-Quiz.html together in a desktop browser. The pier embeds the lighter texture set and omits optional photoscanned props. Its museum link needs internet. The quiz runs offline. Use F to face the objective and H to toggle the HUD. The static site edition is in dist/site/online and uses the existing website assets. See CLAUDE.md for integration and GAMEPLAY-NOTES.md for reusable project guidance. Run node test-build.cjs after building.
