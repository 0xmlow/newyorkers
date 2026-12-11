# Gemini (Carbon) audit, 11 Dec 2026

Model: Gemini Carbon. Account: Silan Ventures workspace. Chat: "NYSE Scene Graphics Audit".
Inputs: all scene code as one text file, plus three contact sheets of real renders (desktop and mobile in Day, Dusk and Night from the three locked cameras, and nine close-ups).
Every claim was checked against the code before anything changed. The verdict on each is below.

## Applied

| Finding | Verdict | Change |
|---|---|---|
| Night flag and pediment blown to white, bloom halos | Real | Floods 110/160 to 60/90; bloom threshold 0.92 to 1.0, strength 0.42 to 0.26 at Night and 0.25 to 0.16 at Dusk; bloom sized to the viewport, not 512 square (sky.js, street.js) |
| Composer loses MSAA (jagged flutes and mullions) | Real | Composer target now has 4 samples on desktop (sky.js) |
| Dusk sky and stone washed out | Real | Dusk exposure 1.25 to 1.0, sky 0.9 to 0.6, env 1.0 to 0.7, cooler hemisphere, lower fog (sky.js) |
| Night fog too grey, too much fill | Real | Night fog colour darker, density 0.0030 to 0.0022, hemi 0.55 to 0.4, env 0.45 to 0.35 |
| Room behind the giant window never lit, and hidden by opaque glass | Real (dead code) | Big window glass is transparent (0.74 by day, 0.5 at night); roomBack and the room lamps are driven by the light preset (exchange.js) |
| Ground floor shopfronts are flat slabs | Real | Bronze mullions, transom, piers and a recessed shadow in the facade shader; lit shops dimmer and varied at night (neighbours.js) |
| 55 Wall Quincy columns read as dark rubble | Real | Smooth light concrete scan for the columns, sign texture clamped, sign lit at dusk and night (landmarks.js) |
| Tree floats on the paving | Real | Soft contact shade under the tree (street.js) |
| Tourist loop radius always used spot 0 | Real bug | Each tourist uses its own spot's radius; the Federal Hall loop moved onto the plaza 5.5 m out from the bottom step (people.js) |
| Opening bell operator precedence | Real bug | `(OPEN or EARLY CLOSE) and lastCode is PRE OPEN` (market.js) |
| Texture clones duplicated per material, ARM loaded twice | Real | One shared clone per file and tile (core.js) |
| Mobile status card wraps badly | Real | Mobile card is one flex row: status, time, next bell (index.html) |
| Scrollbars on mobile bars, home indicator overlaps the tape | Real | Scrollbars hidden; tape pads for the safe area (index.html) |
| Coral interior tag is loud and collides on mobile | Real | Dark glass badge with a coral border; moved to the top on mobile (index.html) |

## Checked and declined

| Finding | Why declined |
|---|---|
| Pediment figures clipped out by world space planes | Wrong. The temple group sits at the origin with no rotation, so local and world are the same and the planes are correct. A probe showed the figures present. They looked blank because I had painted them flat white over a white tympanum. Fixed by keeping the scan's shading, desaturated toward white lead. |
| EffectComposer defaults to 8 bit, clamping HDR | Wrong for r186. The bundled composer builds its target with HalfFloatType. Its MSAA point was right and is applied. |
| `?shot=1` should hide the HUD | Intentional. The brief asks to see the HUD, ticker and labels in the screenshots. |
| Replace the ashlar scan with concrete plus procedural joints | Not done in this pass. The white sandstone scan stays; this is listed as an open item. |
| Keep the temple visible in cutaway and floor modes | Not done. The cutaway is built to show the room. A clip plane version is an open item. |
| Retexture the trading posts with ticker canvases | Would need real per post data that the feed does not give. Not done. |
| Switch to AgX tone mapping | Not done. It changes the whole grade, and the presets were tuned under ACES. Worth a separate A/B. |
| Raycast labels every 6th frame, instance lamps | Real but small; left as open performance items. |
| Shadow blobs under every pedestrian | Open item. |
| Carbon's per preset table (sun 4.2 at Day, a fake dusk sun at 14 degrees) | Partly used (Dusk and Night numbers). No fake dusk sun was added: on 11 Dec at 16:40 the sun is below the horizon. |

# Second audit: the trading floor, 11 Dec 2026

Same model and workspace. Chat: "NYSE 3D Code Audit". Inputs: interior.js, floor.js and quotes.js as one text file, plus
three contact sheets (desktop Day and Dusk, desktop Night, mobile) from the balcony, cutaway, floor and posts cameras.
Every claim was checked against the code first.

## Applied

| Finding | Verdict | Change |
|---|---|---|
| The same stock twice side by side on a post halo | Real bug | Each post deals 16 consecutive feed stocks, so the 12 cells never repeat (floor.js assigned). Gemini's own fix used a stride of 3 over 42 stocks, which repeats after 14; not used |
| Massive branch drops the NYSE Composite | Real bug | ^NYA maps to I:NYA (quotes.js) |
| Massive branch has no chart series | Real bug | Five minute session bars, each ended 15+ minutes ago, regular hours only (quotes.js) |
| Pre-open LAST CLOSE has no date | Real bug | The date is read from the provider's daily bars, last session before today (quotes.js) |
| Wall crawls redraw five big canvases every frame | Real, the main cost | Feed laid once per fetch into a justified row atlas; crawls scroll by texture offset on the GPU, each wall a different row |
| Halos and workstation charts upload 8 textures on the same frame | Real | One post per tick for halos (45 ms) and charts (30 ms); idle charts are not redrawn |
| 240 draw calls for the desk monitors | Real | Instanced: one draw per post for screens, one each for all bezels and all stands |
| Dynamic canvases rebuild mipmaps on every upload, text blurs at angles | Real | No mipmaps, linear filter, max anisotropy (16 desktop, 4 phone) |
| Post crown text stretched, blank on two sides | Real | POST n four times round a 1024 canvas with rules |
| Mode tag unreadable on phones | Real | 13 px minimum, brighter |
| Standing traders re-pose every frame and cast shadows nothing receives | Real | Pose once when they stop; no shadow casting |
| Standing traders sweep like a radar | Real | Discrete glances every 2.5 to 5 s, eased |
| Post halos sway against their fixed backing | Real | Sway removed; the freshly paged cell carries a brief blue rule instead |
| Bell comment says the screens flash, they did not | Real bug | Big board gets an amber frame and OPENING or CLOSING BELL, the podium fascia says the same, for ten seconds |
| Day, Dusk and Night look the same inside | Real | Fill 320/190/110, hemisphere 0.55/0.32/0.18 cool over warm, sun colour per preset |
| Window is a flat paint colour | Real | Graded sky per preset with the six real columns of the Broad Street front standing outside the glass, placed from the facade spec |
| Muddy brown floor | Taste, taken | Cool charcoal marble so the screens read |
| Screens light nothing round them | Real | A soft additive glow decal on the floor round each counter (no extra lights) |
| No light from the skylight | Taken | Faint crossed additive shafts under the laylight, by day only, hidden in the cutaway |
| Cutaway reads as a thin card | Real | Dark section cap on every wall top, cutaway only; cutaway camera moved in (28, 46, 22), fov 38 |
| Posts camera cuts the big board in half | Real | Posts camera moved to (1.8, 7.65, -15.5) looking at the board, fov 54 |
| Portrait phones tunnel the interior cameras | Real | Interior cameras keep their 16:9 width on portrait screens, capped at 100 degrees. Exterior locked cameras unchanged |

## Checked and declined

| Finding | Why declined |
|---|---|
| Add the NYSE signature blue LED washes | Not in the handoff or any source here. Adding a lighting signature the room may not have would be inventing it |
| Massive LAST CLOSE date rolls forward a day | Massive daily bars are stamped at midnight New York time, so the +6 h shift lands mid morning of the same day. Left as is |
| Add central market maker kiosks to fill the nave | The post layout is already marked illustrative; adding furniture with a named role on top of that would be claiming more than is known |
| Uniforms, badges, conversation pairs for traders | Not done this round. Traders remain the street walkers in winter coats, as the notes say |
