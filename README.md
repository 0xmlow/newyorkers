# Site search and /explore for n3wyorkers.com

One search over every gallery, game, tool, museum room, New Yorker, honoree, story and film on
[n3wyorkers.com](https://n3wyorkers.com), opened from the nav, with `/` or Cmd K, and the
[/explore](https://n3wyorkers.com/explore) page that lists every stop by line.

- `assets/search.js`: the search palette and the inline search on /explore
- `assets/search-boot.js`: opens the search on pages with their own bar (census, atlas, Keystone, museum)
- `_build/topics.py`: the 25 subjects every piece, room and page is tagged with, for /topics/<subject>
- `assets/site.js`: the nav, the GROUPS lines, the grouped MORE board and the search loader
- `assets/site.css`: the nav search button and the MORE board styles
- `_build/build_search.py`: writes the search index (api/search.json, api/search-pieces.json) and explore.html
- `HANDOFF_SEARCH_2026-12-13.md`: how it works and what is still open

By MLow.
