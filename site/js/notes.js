/* notes.js: the words. Store directory (handoff section 5 only), dimension chips (section 4), solved parameters,
   reference photographs, and the build notes card: what is real photo, procedural, unverified, left out.
   Nothing here is invented: every store, address, date and figure is the handoff's or is computed from the scene. */
(function(){
  "use strict";
  var BB = window.BB, FT = BB.FT;
  var N = BB.NOTES = {};

  /* ---------- handoff section 5: open in December 2026 ---------- */
  N.stores = [
    ['Row and Fulton', [
      ['McNally Jackson', '4 Fulton St'], ['Funny Face', '6 Fulton St'], ['South Street Seaport Museum', '12 Fulton St'], ['Mure + Grand', '16 Fulton St'],
      ['Fulton Stall Market', '91 South St'], ['Bowne & Co.', '211 Water St'], ['Maritime City', '213 Water St'], ['Cork', '193 Front St'],
      ["Sadie's", '19 Fulton St'], ["Sadie's Bakery", '203 Front St'], ['Gallery of Scent', '192 Front St'], ["Kee's", '222 Front St'],
      ['The Little Shop', '252 Front St'], ['Cowgirl Seahorse', '259 Front St'], ['Il Brigante', '214 Front St'], ['Van Leeuwen', '224 Front St']]],
    ['Fulton Market Building', [['Lawn Club', '1 Fulton St'], ['The Cinemas', '11 Fulton St'], ['The Tuck Room', '11 Fulton St, 3rd floor'], ['Alexander Wang', '11 Fulton St (headquarters, not a shop)']]],
    ['Pier 17', [['The Fulton', 'NE corner'], ['Carne Mare', 'SW corner'], ['Gitano NYC', 'Pier 17'], ['Mister Dips', 'Pier 17'], ['Riverdeck Bar', 'Pier 17'], ['Rooftop', 'seasonal, May to October']]],
    ['Tin Building', [['Balloon Museum', '96 South St']]],
    ['Elsewhere', [['Industry Kitchen', '70 South St'], ['Fresh Salt', '146 Beekman St'], ['Paris Cafe', '119 Peck Slip'], ['SUteiShi', '24 Peck Slip'],
      ['Kinship', '106 South St'], ['Watermark', 'Pier 15, 78 South St'], ['Old Mates', '170 John St'], ['Mark Joseph', '261 Water St (flagged)']]],
    ['Address unverified: no storefront placed', [['Local Color NYC', ''], ['HIIT The Deck Boxing', '']]]
  ];
  N.notOpen = ['Peking', 'Malibu Farm', 'Momoya', 'Bar Wayo', 'Nike', 'ESPN', 'Pasanella', 'Meow Wolf', 'Flanker', 'Hidden Boot', 'Pier 17 Event Space', 'ice rink', 'winter tent', 'a tower at 250 Water St'];

  /* ---------- dimension chips (section 4) ---------- */
  N.chips = [
    ['Pier 16', '640 × 145 ft · 146,025 sq ft'],
    ['Pier 17', '4 storeys · roof 62′4″ · max 77′1″ · 79′4″ mech'],
    ['Wavertree', '325 ft sparred · 263 ft deck · 40.2 ft beam · rig 167 ft'],
    ['Ambrose', '135′5″ · beam 29 ft · rig 67 ft'],
    ['Lighthouse', '60 ft'],
    ['Tin Building', '58 to 60k sq ft · moved 32 ft'],
    ['250 Water St', 'parking lot and vacant lot']
  ];

  /* ---------- reference photographs (Wikimedia Commons; licences from the Commons API, 11 Dec 2026) ---------- */
  N.refs = {
    row:   { src: 'refs/Schermerhorne_Row_sunny_morn_north_jeh.jpg', who: 'Jim.henderson', lic: 'CC0', when: '14 Aug 2010', what: 'Schermerhorn Row, Fulton Street', cam: 'rowref' },
    piers: { src: 'refs/Piers_15_16_17_NYC.jpg', who: 'Smallbones', lic: 'CC0', when: '3 Jun 2011', what: 'Piers 15, 16, 17 from Brooklyn', cam: 'piersref' },
    wav:   { src: 'refs/Wavertree_VZ_jeh.JPG', who: 'Jim.henderson', lic: 'CC0', when: '6 Mar 2010', what: 'Wavertree from the river side', cam: 'wavref' },
    boat:  { src: 'refs/South_Street_Seaport_Boat.JPG', who: 'Andy C', lic: 'CC BY-SA 3.0', when: '23 Oct 2008', what: 'Wavertree, starboard bow', cam: 'boatref' }
  };

  /* ---------- the build notes card ---------- */
  N.build = function(){
    var p16 = BB.pier16AreaM2 || 0, sq = Math.round(p16 / (FT * FT));
    var lots = (BB.rowLots || []).map(function(l){ return l.h; }), hmin = Math.min.apply(null, lots), hmax = Math.max.apply(null, lots);
    return {
      photo: [
        'Every hero surface: 21 photoscanned PBR sets from Poly Haven (CC0), 2k on the Row, Belgian block and paving: albedo, normal and AO/roughness/metal maps, each tiled at its scanned real size (SOURCES.md).',
        'Street and pier furniture: 21 photoscanned glTF models from Poly Haven (CC0): Seaport style lantern heads, cast iron park benches, oak barrel planters, hydrants, ribbed litter cans, life rings, barrels and crates on Pier 16, utility cabinets under the FDR (assets/models/PROVENANCE.json).',
        'Salmon brick matched to a 2010 photograph of the Row, Belgian block, granite paving and kerbs, weathered pier planks, corrugated iron, slate, painted and rusted metal, ship deck timber, asphalt, concrete, dormant lawn.',
        'River normal map: the three.js water normals photograph texture (MIT).',
        'Four Wikimedia Commons photographs as ground truth (phase 02) and for the side by side (phase 05).'
      ],
      procedural: [
        'Geometry is modelled, not scanned: lofted hulls, rigging, the Row\'s walls, flat Federal lintels, 6 over 6 sashes, slate roofs with hatches and ridge chimneys, the mansard with dormers and iron balconies at the South Street end, Pier 17, the Tin Building, the FDR viaduct, lamp post shafts.',
        'Windows are not black: each pane shows a room behind the glass (floor, ceiling lamp, back wall, shelves, some blinds), drawn in the glass shader by interior mapping, lit by day and lamp at night. The rooms are invented.',
        'Ambient occlusion: ground truth ambient occlusion (GTAO) in screen space; ?ao=0 turns it off.',
        'Background towers: OSM footprints and heights; their windows are drawn in a shader on photo scanned brick, granite or concrete, lit by a fixed rule of hour and building use.',
        'Sign lettering is set in type, not photographed; colours are chosen, not sampled from the real signs.',
        'Sky, clouds, sun and moon positions (NOAA sun for 40.706 N on the chosen date), haze, reflections, traffic and pedestrians (eight scanned and rigged figures, counts by hour).'
      ],
      unverified: [
        'River level: 2.2 m below the street is an estimate.',
        'Storefront positions along each block are estimated from street numbers and OSM lot numbers. 16 Fulton has no OSM lot: Mure + Grand placed on the next Fulton frontage.',
        'Lawn Club at 1 Fulton: OSM maps the block as 11 Fulton; placed on the South Street front.',
        'The Fulton (NE) and Carne Mare (SW) on Pier 17: which end of each face is unverified. Gitano NYC, Mister Dips, Riverdeck Bar: in Pier 17, positions unknown, not placed.',
        'Balloon Museum and Watermark sign designs and positions; Ambrose funnel colour; W.O. Decker and Pioneer colours and berths.',
        'Pioneer and W.O. Decker season end: 31 October assumed; the handoff gives only the 29 May 2026 opening.',
        'Conflicts flagged, not resolved: Pier 17 floor area; Wavertree length (325 ft sparred, 263 ft deck; OSM hull outline 85 m); Schermerhorn Row height (handoff 50 to 60 ft, OSM ' + hmin.toFixed(1) + ' to ' + hmax.toFixed(1) + ' m); street widths except South Street; Pier 15 length (400 to 500 ft; OSM about 172 m); Balloon Museum opening date (15 Jul or 7 Aug 2026); Titanic lighthouse restoration; Pier 17 ice rink.',
        'Pier 16 area: the OSM deck between the two hulls measures ' + sq.toLocaleString('en-US') + ' sq ft against the handoff\'s 146,025 sq ft; the larger figure cannot fit between Wavertree and Ambrose as mapped, so the chip shows the handoff figure and the deck follows OSM.',
        'Reference photographs date from 2008 to 2011: they show the old Pier 17 mall, the Tin Building on its old site and the Peking, which the 2026 scene correctly omits.'
      ],
      left: [
        'Stores and signs not in section 5, and any sign whose address is not verified (Local Color NYC, HIIT The Deck Boxing).',
        'Shown nowhere as open: ' + N.notOpen.join(', ') + '.',
        'No splat: none was captured. Phase 02 shows photographs instead, and says so.',
        'Pioneer and W.O. Decker hidden on 11 December (off season); the Summer fleet button shows them, labelled seasonal.',
        'No prices, menus or opening hours.'
      ],
      art: [
        'The MLow layer is an art layer by MLow over the surveyed scene. None of it is on the site: it is not a store, a sign, an installation or a claim about December 2026. The MLow layer button, or ?eggs=0, removes all of it.',
        'The threshold: where Fulton Street passes under the FDR to the river, a contour field in MLow\'s palette paints the viaduct\'s underside, the nearest columns and the setts, with paint drips down the column casings beside the passage. It glows after dark.',
        'One Open Eye Flower (MLow\'s motif sheet) on an iron stem on the Fulton Market Building corner turns to watch the visitor and blinks when clicked. Two small witnesses: a Tin Building window and Wavertree\'s maintop.',
        'Wheatpaste on plywood hoarding at the 250 Water Street lot: the stacked skyline N3W YORKERS logo, four NEW YORKERS pieces and six THE MARKS prints. More pieces at the Tin Building, on Pier 16 and beside Ambrose and the lighthouse, each with its census number and story when clicked.',
        'A post clock whose two faces read 4:20, Pizza Rat with a slice on Fulton Street, NEW YORKERS stickers on lamp posts, rubber boots and a fisherman\'s hat at the fish market corner.',
        'Thirteen eggs; the count found is kept in this browser only.'
      ]
    };
  };
})();
