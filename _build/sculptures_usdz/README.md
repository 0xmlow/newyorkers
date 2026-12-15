# The sculptures as iPhone AR files

`assets/sculptures/usdz/<ID>.usdz` (gitignored, like the GLBs) holds every IN THE ROUND sculpture as a USDZ that
AR Quick Look can open: one metre tall, front to +Z, standing on y = 0, a binary `sculpt.usdc` plus JPEG textures.
`functions/api/ar/[[path]].js` wraps it in a root layer that scales it to the height asked for, so
`/api/ar/s/F001-24.usdz` is F001 at 24 inches. Chrome and Firefox on iPhone need that real URL; they cannot open the
blob: USDZ model-viewer builds in the page.

Rebuild (about 5 minutes for all 466, 548 MB out):

    python3 server.py "<NEW YORKERS SITE>" <scratch>/out          # serves the site and saves what the page posts
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=<scratch>/prof \
        "http://127.0.0.1:4186/conv/index.html?tris=50000"          # add &ids=F001,F002 for a few
    python3 watch.py <scratch>/out "<NEW YORKERS SITE>/assets/sculptures/usdz"   # packs each as it lands

`index.html` loads each GLB with three.js, turns it to its front (data.json `y`), simplifies it to about 50,000
triangles with meshoptimizer (phones do not need more, and three's exporter writes text USD that was 8 to 78 MB a
model), and exports USDZ. `pack.py` (needs `pip3 install --user usd-core`) flattens that to one binary usdc, turns
opaque PNG textures into JPEG, and packages it. KR006 does not simplify far and stays about 13 MB; Pages allows 25.
