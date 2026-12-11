# NEW YORKERS: the New York Stock Exchange

A Three.js scene of 11 Wall Street and the main trading floor, as it stands in December 2026, at n3wyorkers.com/nyse/.

- `nyse/` the page, scene modules (`js/`), PBR scans (`materials/`), models and the build notes.
- `functions/api/nyse/quotes.js` the delayed quote feed the tape and the floor screens read. Every price is at least
  15 minutes old and labelled DELAYED or LAST CLOSE; nothing is interpolated.
- `_build/nyse/` local preview server and the capture scripts.

Read `nyse/BUILD-NOTES.txt` for what is verified, what is illustrative and what is not checked, and
`nyse/AUDIT-GEMINI.md` for the two design and code audits and what was taken from them.
