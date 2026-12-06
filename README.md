# BROOKLYN BRIDGE

A three.js rebuild of the Brooklyn Bridge at real size over the East River, by MLow. Live at https://n3wyorkers.com/bridge

Built with coding agents and checked against photographs: the granite towers and their pointed arches, four main cables, the suspenders and diagonal stays, the timber promenade, DUMBO on the street grid with Jane's Carousel and Empire Stores. The sun follows the real date and time in New York, with seasons and weather. Cars run by the hour and eight rigged New Yorkers walk the promenade.

## Layout

- `index.html` and `js/`: the page. Modules under the `BB` namespace: core, materials, lighting, geometry, places, traffic, walkers, sky, cameras, app.
- `site/`: the copy the site ships, built by `python3 tools/build_site.py`.
- `shoot.mjs <label> <presets> <cams>`: headless renders into `shots/`. Needs playwright-core (set `PLAYWRIGHT_CORE` to its path if it is not installed here).
- `verify/`: measurement and phase checks.
- `critique/`: outside critiques of the renders and code.
- `tools/rig/`: the Blender rig pass for the walkers; `tools/pack_walkers.py` packs them into `js/walkers.data.js`.
- `refs/`: reference photographs, sources in `refs/SOURCES.md`.
