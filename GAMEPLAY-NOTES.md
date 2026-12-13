# Reusable guidance for NEW YORKERS game and site work

## Asset reuse

Read the canonical room catalog rather than hardcoding a room count. Use room.id as the stable key. The museum reads #room= and writes its own hash. For cross-room loads change the query too, so the document is recreated. Read the first page of the original hang only. Match the artwork strip image source to the open detail card. Deduplicate small walls. Honoraries uses a different card and has no census number.

Inspect each GLB animation list and its facing. The current museum set has 12 walkers with idle and walk clips and four idle hosts. Use SkeletonUtils.clone for independent skeletons, normalize from the bounding box, and give each actor a mixer. Cache load promises, guard costume races, and remove departed peers. The Tough rig needs a quarter turn. Sprint currently accelerates the walk cycle. Avoid promising a separate running animation.

## Playability and packaging

Keep Seaport controls and the game camera from competing. Place the target before the existing controls update. An objective-facing button helps at the two reversals. Keep mission interactions gated by distance. Test the actual deck, including camera limits. Use the existing phone GPU guard, texture tier and reduced effects. Check light presets on character faces before judging a room.

Deliver an immediately openable build alongside source. Early charset declarations matter when embedding large assets. A file opened directly needs embedded models and textures, disabled network polling and a save fallback. Keep the full gallery engine on the canonical site for shared assets. Avoid copying gigabytes of media into GitHub. Distinguish screenshots from source renders, logic tests from browser tests and local presence from public multiplayer.
