// LIVE FROM THE SEWERS: the rooms, in walking order, from the manhole on First Avenue to the throne under it. Each is
// 20 m along x and 16 m deep; the north side opens onto its plate (FLORA, Nano Banana Pro). You are rat scale down
// here: every human thing is colossal. `film` is the place and the year. `lvl` is the stop on the sewer line.
// lights: [x, y, z, colour, intensity, distance].
export const W = 20, D = 16, H_IN = 6;
export const PORTAL = { dist: 8, w: 12, h: 4.4 };

export const ROOMS = [
  { id: 'arrivals', lvl: 'A', music: 'drip', name: 'Arrivals', film: 'Under the manhole, First Avenue, today', kicker: 'You fell in. Everybody falls in. Customs is to the left and it confiscates anything useful.', plate: 'arrivals', far: 34, tear: 2.2,
    floor: 'cobble', floorTint: 0x8a8070, wall: 'brick', ceil: 'brick', wallTint: 0x8a7060, sound: 'apartment', fog: 0x0e0c0a, fogD: 0.012, sky: 0x080706, frame: 'black', post: { grain: 0.06, vig: 0.3 },
    // round 2 audit: the sepia cast goes. The key is cool daylight down the manhole; the two lanterns stay warm, smaller, as accents
    hemi: [0xdfe6f0, 0x141312, 0.34], env: 0.3, well: [10, 4, 2.0],
    lights: [[10, 5.6, 2, 0xe2eaff, 26, 18], [3, 3.2, -2, 0xffb060, 7, 10], [17, 3.2, -2, 0xffb060, 7, 10]] },
  { id: 'slice', lvl: '1', music: 'saint', name: 'The Slice', film: 'First Avenue L, September 2015', kicker: 'He carried a slice down these stairs once. Now it is a religion. Push the slice. The stairs disagree.', plate: 'slice', far: 30, tear: 2.4,
    floor: 'terrazzo', floorTint: 0xb8b4a8, wall: 'plaster', ceil: 'plaster', wallTint: 0xd8d4c8, sound: 'lobby', fog: 0x141410, fogD: 0.008, sky: 0x0c0c0a, frame: 'gilt',
    hemi: [0xf0fff0, 0x202418, 0.5], env: 0.4,
    lights: [[5, 5.6, -2, 0xeafff0, 20, 18], [15, 5.6, -2, 0xeafff0, 20, 18], [10, 2.4, 3, 0xffb050, 12, 12]] },
  { id: 'flushed', lvl: '2', music: 'aqua', name: 'Flushed', film: 'The Upstate Farm, every year since the goldfish', kicker: 'Your parents said upstate. Technically, this is north of something. Pull the chain.', plate: 'flushed', far: 40, tear: 2.0,
    floor: 'concrete', floorTint: 0x6a7a80, wall: 'concrete', ceil: 'concrete', wallTint: 0x60787c, sound: 'apartment', fog: 0x061418, fogD: 0.012, sky: 0x041014, frame: 'steel',
    hemi: [0x80f0ff, 0x082024, 0.4], env: 0.35,
    lights: [[5, 5.4, -3, 0x40e0ff, 22, 18], [15, 5.4, -3, 0x40e0ff, 22, 18], [10, 3, 4, 0xfff0d0, 8, 12]] },
  { id: 'gator', lvl: '3', music: 'lounge', name: 'The Gator Room', film: 'East 123rd Street, February 1935', kicker: 'One alligator, pulled out of the snow in 1935. Ninety years of appearances since. Pull the clipping.', plate: 'gator', far: 30, tear: 2.2,
    floor: 'cobble', floorTint: 0x6a5a4a, wall: 'brick', ceil: 'brick', wallTint: 0x7a5040, sound: 'apartment', fog: 0x120a08, fogD: 0.012, sky: 0x080504, frame: 'gilt', post: { grain: 0.05, vig: 0.35 },
    hemi: [0xffd0a0, 0x1a1008, 0.26], env: 0.25, envk: 7,   // the lounge is the darkest room: at the gallery's 3.5 its probe left the bottle cap tables black
    lights: [[6, 4.4, -3, 0xffa860, 18, 14], [14, 4.4, -3, 0xffa860, 18, 14], [10, 2.6, 4, 0x40ff80, 6, 10]] },
  { id: 'fatberg', lvl: '4', music: 'choir', name: 'The Fatberg', film: 'A cathedral of everything poured down the drain', kicker: 'Built entirely from donations nobody remembers making. Light a votive. It does not stay small.', plate: 'fatberg', far: 32, tear: 2.0,
    floor: 'marble', floorTint: 0xc8a878, wall: 'plaster', ceil: 'plaster', wallTint: 0xd8b888, sound: 'walking', fog: 0x1a1006, fogD: 0.009, sky: 0x100a04, frame: 'gilt', post: { bloom: 0.25, vig: 0.3 },
    hemi: [0xffd890, 0x2a1808, 0.42], env: 0.3,
    lights: [[5, 5.2, -2, 0xffc060, 22, 18], [15, 5.2, -2, 0xffc060, 22, 18], [10, 2.4, -4, 0xffe0a0, 16, 12]] },
  { id: 'exchange', lvl: '5', music: 'ticker', name: 'The Crumb Exchange', film: 'Under a bakery on Grand Street, 4:59 am', kicker: 'Breakfast futures, traded before sanitation opens. Bullish on everything bagels. Except everything.', plate: 'exchange', far: 34, tear: 2.0,
    floor: 'planks', floorTint: 0x9a8060, wall: 'concrete', ceil: 'concrete', wallTint: 0x9a8a78, sound: 'lobby', fog: 0x1a140c, fogD: 0.008, sky: 0x0c0a06, frame: 'oak', post: { grain: 0.05 },
    hemi: [0xfff0d8, 0x2a2018, 0.45], env: 0.35,
    lights: [[5, 5.4, -2, 0xffe8c0, 20, 18], [15, 5.4, -2, 0xffe8c0, 20, 18], [10, 3, 4, 0x80ff90, 8, 12]] },
  { id: 'grate', lvl: '6', music: 'lost', name: 'Lost Through the Grate', film: 'Lost property, under Times Square, ongoing', kicker: 'Everything the street drops lands here, tagged and billed for storage. Ring the left ear.', plate: 'grate', far: 36, tear: 2.0,
    floor: 'concrete', floorTint: 0x8a8a8a, wall: 'metal', ceil: 'metal', wallTint: 0x8a8c90, sound: 'lobby', fog: 0x101214, fogD: 0.008, sky: 0x0a0c0e, frame: 'steel',
    hemi: [0xe8f0ff, 0x181a1c, 0.5], env: 0.4, grateSky: true,
    lights: [[10, 5.6, 0, 0xf4f8ff, 26, 20], [4, 4, 4, 0xffffff, 8, 12], [16, 4, 4, 0xffffff, 8, 12]] },
  { id: 'pneumatic', lvl: '7', music: 'parlour', name: 'Beach Pneumatic', film: 'Under Broadway at Warren Street, 1870', kicker: 'A secret subway blown by one fan, one block long, opened in 1870. Service suspended due to atmosphere.', plate: 'pneumatic', far: 34, tear: 2.2,
    floor: 'oldwood', floorTint: 0x8a6a4a, wall: 'velvet', ceil: 'plaster', wallTint: 0x8a2a2a, sound: 'apartment', fog: 0x140a06, fogD: 0.01, sky: 0x0a0604, frame: 'gilt', post: { grain: 0.06, vig: 0.3 },
    hemi: [0xffd8a0, 0x201008, 0.32], env: 0.3,
    lights: [[5, 4.6, -2, 0xffc070, 18, 16], [15, 4.6, -2, 0xffc070, 18, 16], [10, 3, 4, 0xffe0b0, 8, 12]] },
  { id: 'steam', lvl: '8', music: 'spa', name: 'The Steam Baths', film: 'Con Edison steam, 105 miles of it, since 1882', kicker: 'A luxury spa run entirely on utility leaks. Turn the aromatherapy dial. Bagel first, lawsuit last.', plate: 'steam', far: 30, tear: 2.0,
    floor: 'terrazzo2', floorTint: 0xd0c0c0, wall: 'plaster', ceil: 'plaster', wallTint: 0xd8b0b8, sound: 'walking', fog: 0x2a1e24, fogD: 0.02, sky: 0x1a1218, frame: 'gilt', post: { bloom: 0.2 },
    hemi: [0xffd0e0, 0x203038, 0.5], env: 0.35,
    lights: [[5, 4.8, -2, 0xff80b0, 18, 16], [15, 4.8, -2, 0x40e0d0, 18, 16], [10, 3, 4, 0xfff0e0, 10, 12]] },
  { id: 'cityhall', lvl: '9', music: 'council', name: 'City Hall Loop', film: 'City Hall station, opened 1904, closed 1945', kicker: 'The rat council has debated reopening this station since 1945. Vote. The agenda returns to item one.', plate: 'cityhall', far: 34, tear: 2.0,
    floor: 'terrazzo', floorTint: 0xd8d0b8, wall: 'plaster', ceil: 'plaster', wallTint: 0xe0d8c0, sound: 'lobby', fog: 0x18160e, fogD: 0.007, sky: 0x100e08, frame: 'oak',
    hemi: [0xfff8e0, 0x2a2818, 0.55], env: 0.4,
    lights: [[5, 5.6, -2, 0xfff4d8, 20, 18], [15, 5.6, -2, 0xfff4d8, 20, 18], [10, 3, 4, 0xffd890, 10, 12]] },
  { id: 'border', lvl: '10', music: 'bodega', name: 'The Border', film: 'A bodega basement in Bushwick, open 24 hours', kicker: 'The bodega cat runs immigration. It only sees you when you move. You are not banned. You are locally discouraged.', plate: 'border', far: 30, tear: 2.2,
    floor: 'concrete', floorTint: 0x7a7468, wall: 'plaster', ceil: 'concrete', wallTint: 0x9a8a70, sound: 'apartment', fog: 0x100e0a, fogD: 0.01, sky: 0x0a0806, frame: 'black',
    hemi: [0xfff0d0, 0x1a1810, 0.38], env: 0.3,
    lights: [[5, 5.4, -2, 0xf0fff8, 16, 16], [15, 5.4, -2, 0xfff0c0, 16, 16], [10, 2.6, 4, 0xffd090, 8, 12]] },
  { id: 'throne', lvl: 'K', music: 'throne', name: 'The Throne', film: 'The bottom of everything, by the minute', kicker: 'The sewer king rents his throne by the minute. Use the plunger. You go up one problem.', plate: 'throne', far: 32, tear: 2.0,
    floor: 'marble2', floorTint: 0xa0a0a0, wall: 'plaster', ceil: 'plaster', wallTint: 0xe0dcd0, sound: 'walking', fog: 0x141210, fogD: 0.008, sky: 0x0c0a08, frame: 'gilt', post: { bloom: 0.18, vig: 0.3 },
    hemi: [0xfff4e0, 0x2a2418, 0.5], env: 0.45, well: [10, -1, 2.4],
    lights: [[10, 5.6, -1, 0xfff8e8, 26, 18], [4, 3.4, 3, 0xffc060, 10, 12], [16, 3.4, 3, 0xffc060, 10, 12]] },
];
