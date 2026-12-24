/* PROPS MADE WHOLE, round 10 (2026-12-23). Every room had its own thinned copy of these, and every copy was torn along its
   texture seams. blender/build_props_r10.py made each one again from the whole model; a room keeps asking for its old name
   and is given the mended one. Same size and same way round, but for two: the hydrant is now one and not a pair, and the
   street bench no longer has loose brackets hanging in the air beside it. */
const WHOLE = /(?:^|\/)(?:ph_)?(boulder_01|coast_rocks_01|coast_rocks_02|fire_hydrant|flood_lights|hand_truck|metal_trash_can|modular_fire_escape|modular_street_seating|outdoor_table_chair_set_01|planter_box_01|plastic_crate_01|plastic_monobloc_chair_01|street_lamp_01|utility_box_01|wicker_basket_01|wooden_barrels_01|wooden_crate_01)$/;
const SAME: Record<string, string> = { 'bushwick/monobloc_chair': 'plastic_monobloc_chair_01' };
export const whole = (name: string) => { if (name.startsWith('r10/')) return name; const n = SAME[name] ?? WHOLE.exec(name)?.[1]; return n ? 'r10/' + n : name; };
