# SEARCH AND EXPLORE (2026-12-13)

The site's discoverability layer, built after a three way audit (Claude, Gemini Neon, ChatGPT GPT-6.3 Astra) that
agreed on the same top three: a site wide search, one page that shows everything, and a MORE menu grouped into lines.

## What it is
- **Search, on every page that uses site.js**: the SEARCH button at the end of the nav (icon only under 1640px, beside
  MENU on phones), `/` or Cmd/Ctrl K. `assets/search.js` loads on first use only. One box over 64 places to go, 183
  rooms, 7,542 New Yorkers, 1,139 honorees, 20 stories and 21 films, grouped, best group first. "37", "No. 0037" and
  "#37" pin the piece with that number. Arrows and Enter work; Escape closes and hands focus back.
- **/explore** (`explore.html`): every stop grouped by line with a card each, every museum room by area, the stories,
  the films, and the same search inline. `?q=` fills it, and the home page's WebSite JSON-LD has a SearchAction
  pointing there.
- **The MORE board** is grouped into WALK IN, PLAY, THE ART, MAKE, COLLECT, READ AND WATCH in four columns, with a
  search field at the top and SEE EVERY STOP ON ONE PAGE at the bottom.
- **census.html** has its own bar, so it got a SEARCH chip and a Cmd/Ctrl K loader of its own. map, keystone and
  museum still have no site search (their own apps and keys). Doing those is open.

## Where it lives
- `const GROUPS=` in `assets/site.js` is the one list of which stop is on which line. `_build/build_search.py` reads
  it, so the nav, /explore and search cannot disagree. A new page goes in NAV as before and in one GROUPS line;
  forget the group and it still shows, under MORE, and the builder prints its name.
- `_build/build_search.py` writes `api/search.json` (about 130 KB gzipped), `api/search-pieces.json` (about 230 KB
  gzipped, loaded second) and `explore.html`. It runs in build_all.sh before build_seo.py. Page names come from each
  page's own title (the NAME dict overrides the odd ones), blurbs from its meta description.
- Clicks are counted as `hit("search", <href taken>)`. What was typed is never sent: a query can hold a name.
  `search` was added to KINDS in functions/api/hit.js, so the hit endpoint must deploy with it.

## Fixed on the way (audit findings that checked out)
- /faq and /media had two canonicals, and /media its CollectionPage JSON-LD twice: build_seo.py added its block on
  top of what page_shell already wrote. It now adds only what the page lacks.
- Escape on the MORE board dropped focus on the page; it now returns to MORE.

## Audit findings left for MLow (checked, not changed)
- Era VII and Era XIII are both named "The Deep City" in api/eras.json. Lore, so his call.
- llms.txt says THE MARKS "are minting now"; the mint bar says "ALL 150 OUT". Which is true is his call.
- Home THIS WEEK slots (thisweek.json) were reported as showing Nov 9 to 15 and 75 MARKS. Not checked here.
- ChatGPT's "343 missing piece pages" is Era I, which is noindex on purpose (never sold).

## Not verified
- Real phones (only headless at 390 px), Safari, and the live site: nothing here is deployed.
- map, keystone and museum pages: no search there yet.
