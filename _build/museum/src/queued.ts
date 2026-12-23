/* Plates that rooms already ask for but that have not been made yet (FIREFLY_QUEUE.md). Asking the server for each one on
   every visit cost a failed request and a red line in the console, so the loader answers for them here: the painted stand in
   stays up. When a plate lands in assets, delete its line. */
import * as T from 'three';
const QUEUED = new Set([
  'assets/museum/props/snug/cp_gaslamp.glb',
  'assets/museum/tex/carnegie/ff_poster_1.webp',
  'assets/museum/tex/carnegie/ff_poster_2.webp',
  'assets/museum/tex/customhouse/ff_ch_harbour_a.webp',
  'assets/museum/tex/customhouse/ff_ch_harbour_b.webp',
  'assets/museum/tex/garden/ff_banner_1.webp',
  'assets/museum/tex/garden/ff_banner_2.webp',
  'assets/museum/tex/garden/ff_banner_3.webp',
  'assets/museum/tex/garden/ff_banner_4.webp',
  'assets/museum/tex/garden/ff_banner_5.webp',
  'assets/museum/tex/garden/ff_banner_6.webp',
  'assets/museum/tex/garden/ff_banner_7.webp',
  'assets/museum/tex/garden/ff_banner_8.webp',
  'assets/museum/tex/greenwood/ff_moffitt_1.webp',
  'assets/museum/tex/greenwood/ff_moffitt_2.webp',
  'assets/museum/tex/greenwood/ff_moffitt_3.webp',
  'assets/museum/tex/greenwood/ff_moffitt_4.webp',
  'assets/museum/tex/mlowintl/ff_mli_welcome_mural.webp',
  'assets/museum/tex/moma/ff_gallery_1.webp',
  'assets/museum/tex/moma/ff_gallery_2.webp',
  'assets/museum/tex/moma/ff_gallery_3.webp',
  'assets/museum/tex/oceanlife/ff_diorama_deep.webp',
  'assets/museum/tex/oceanlife/ff_diorama_ice.webp',
  'assets/museum/tex/oceanlife/ff_diorama_kelp.webp',
  'assets/museum/tex/oceanlife/ff_diorama_reef.webp',
  'assets/museum/tex/rosecenter/ff_planet_earth.webp',
  'assets/museum/tex/rosecenter/ff_planet_jupiter.webp',
  'assets/museum/tex/rosecenter/ff_planet_mars.webp',
  'assets/museum/tex/rosecenter/ff_planet_mercury.webp',
  'assets/museum/tex/rosecenter/ff_planet_saturn.webp',
  'assets/museum/tex/rosecenter/ff_planet_venus.webp',
  'assets/museum/tex/unassembly/ff_un_mural_left.webp',
  'assets/museum/tex/unassembly/ff_un_mural_right.webp',
  'assets/museum/tex/woolworth/ff_commerce.webp',
  'assets/museum/tex/woolworth/ff_labor.webp',
]);
const load = T.TextureLoader.prototype.load;
T.TextureLoader.prototype.load = function (this: T.TextureLoader, url: string, ok?: (t: T.Texture<HTMLImageElement>) => void, prog?: (e: ProgressEvent) => void, bad?: (e: unknown) => void) {
  if (!url || QUEUED.has(url)) { const t = new T.Texture() as T.Texture<HTMLImageElement>; queueMicrotask(() => bad?.(new Error('queued'))); return t; }
  return load.call(this, url, ok, prog, bad);
};
