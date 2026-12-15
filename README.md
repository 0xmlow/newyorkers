# See it on your wall (n3wyorkers.com/wall)

Pick a N3W YORKER, a shop size and a finish, and see it at true size on your wall in AR, with the cart
button inside the camera. Or place it in a photo of your own room, measured against something on the wall.

- `_build/build_wall.py` writes `wall.html`: the 3D print (three.js, exported to GLB for model-viewer), the
  WebXR picker over the camera, the room photo (`assets/roomview.js`), the sofa drawing and the QR hand off.
- `_build/api/functions/api/ar/[[path]].js` is a Cloudflare Pages Function that builds a real USDZ for
  iPhone Quick Look: `/api/ar/print.usdz` for prints, `/api/ar/s/<id>-<inches>.usdz` for the sculptures.
- Printed frames: `_build/build_frames.py` brings the NYC, illusion, piece, pop out and moulding frames in from
  the print sizes work; `assets/frames/printed.js` draws them in the page, the function draws them in USDZ.
- `_build/sculptures_usdz/` converts the sculpture GLBs to USDZ (see its README).

The frame images and the site's art are not in this branch. Art by MLow.
