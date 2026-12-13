# What was learned building N3W YORKERS ONLINE

## Collision from the scene itself

A procedural scene of nine million triangles has no collision mesh, and hand placing boxes rots the day the scene
changes. Render it instead. Three top down orthographic passes with an override material, read back once each:

1. Height: MeshDepthMaterial with RGBA packing, camera at 2.2 m looking down. Ground, kerbs, decks and water in metres.
2. Occupancy: the slab from 0.55 m to 1.7 m, drawn five times into one target without clearing colour, once straight
   down and four times with the projection sheared 0.3 m across the slab. A vertical wall has no footprint from
   above; the shear gives it one. Add the shear to projectionMatrix elements 8 and 9 after updateProjectionMatrix.
3. The same slab one storey up, to tell a building from a bench for the camera.

Hide everything that is not built world first: the sky dome left a 100 m ring, and people and cars would bake where
they stood. Then flood fill from the spawn at half resolution with the body's radius. Seat every person and pickup
on a reached cell. The reach map is also the minimap, and it shows leaks at a glance.

## Camera

Third person over OrbitControls: disable it, clear its distance and polar limits, set its target each frame and
place the camera yourself. For the boom, march from the player toward the camera and stop at the first run of
unreachable ground at least 1.4 m long that contains a tall cell. That pulls in for walls and ignores lamp posts,
barrels and railings, which a plain ray against occupancy does not.

## Rigs

The museum rigs are 12 walkers (idle and walk) and 4 idle only hosts. Clone with SkeletonUtils, scale from the
bounding box, one mixer each, turn off frustum culling on the skinned meshes. The Tough rig needs a quarter turn.
There is no run clip: running is the walk at up to 2.1 times speed. Blend idle and walk by weight, do not switch.

## Testing in the app's browser pane

A hidden pane or a background tab throttles requestAnimationFrame: the game crawls and frame rates lie. Front the
tab before judging speed. The preview launcher cannot read the Desktop, so start the server from the shell and
attach the preview to its URL. Expose a small `NYO.state()`, `NYO.teleport()` and `NYO.act()` so a script can play
a job end to end while you watch.

## Brand

The Seaport page already loads MLow's Skyline face, Archivo and JetBrains Mono, with its own ink, cloud, coral and
cyan. Use those. No mustard, no Arial, no system font: he has rejected all three.

## Shipping

The site edition shares the site's assets by absolute path and is under 200 KB. A base tag keeps the scene's
relative paths working from /online/. Keep the base tag first and everything else at the end of the head so the
charset stays in the first kilobyte. Logic tests are not browser tests; say which one you ran.

## Height: one more render made the world vertical (2026-12-13)

The grid knew the ground and a body height slab, so jumping was decoration. A fourth top down render from 160 m
stores the highest surface per cell. Three functions use it: `pass` (can a body with feet at y be here), `floor`
(what it would land on) and `ceil` (how high before the head hits). The rule: a column is solid from the ground to
its top, unless the ground under it is somewhere a person can walk to or open water. That one exception is what lets
you walk under the highway and still land on top of it, without knowing how thick anything is.

Traps met: building interiors have no geometry in the body slab, so "nothing in the slab" does not mean "open air";
the reach grid is the test for that. Setback towers have walls that never touch the ground slab, so the same test
stops you walking from a low roof into a tall one. A camera above the roofs must skip the boom or it snaps in.
A presence server that bounds height will 400 the moment anyone flies.

Jobs got better when they asked for the movement instead of ignoring it: a clock, a height, a roof, a moving
target. A clock needs fast travel switched off while it runs, or the map wins every time.
