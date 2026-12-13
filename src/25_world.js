/* world.js: chapter one, SOUTH STREET SEAPORT, as data. People, jobs, places and things.
   Positions are intentions: the game seats every one of them on the nearest standable ground of the baked grid. */
window.NYO = window.NYO || {};
NYO.WORLD = {
  id: 'seaport', name: 'SOUTH STREET SEAPORT', chapter: '01',
  spawn: [-19.3, 49, 0],

  /* rigs that have a walk cycle, so they can be worn */
  playable: ['cabbie', 'actress', 'annieh', 'discoking', 'editor', 'gown', 'loretta', 'maitre', 'oscar', 'tough', 'wiseguy', 'workgirl'],
  names: { cabbie: 'The Cabbie', actress: 'The Actress', annieh: 'Annie', discoking: 'The Disco King', editor: 'The Editor', gown: 'The Gown',
    loretta: 'Loretta', maitre: 'The Maitre D', oscar: 'Oscar', tough: 'The Tough', wiseguy: 'The Wiseguy', workgirl: 'The Working Girl' },

  npcs: [
    { id: 'clerk', rig: 'clerk', name: 'The Clerk', at: [-21, 79], face: 3.14, voice: 3,
      idle: ['Pier 16. Museum pier. Mind the gap between the planks, it is where the nineteenth century leaks out.',
             'The Wavertree is 263 feet on deck. I have counted. Twice.'] },
    { id: 'felix', rig: 'felix', name: 'Felix', at: [-7, 112], face: 1.57, voice: 7,
      idle: ['The Ambrose was a lighthouse that went to sea. Now she just sits there being red.',
             'I stamp things. It is honest work.'] },
    { id: 'folksinger', rig: 'folksinger', name: 'The Folksinger', at: [-21, 178], face: 3.14, voice: 5,
      idle: ['Every song about this river is about leaving. I only know the ones about staying.',
             'End of the pier. Best acoustics in the city, and the gulls sing harmony.'] },
    { id: 'robber', rig: 'robber', name: 'The Robber', at: [-62, 8], face: 0, voice: 1,
      idle: ['Nothing to see under the FDR. That is why I like it.', 'You did not see me. I was never here. Neither were you.'] },
    { id: 'maitre', rig: 'maitre', name: 'The Maitre D', at: [61, 31], face: 3.6, voice: 4,
      idle: ['The Tin Building was moved thirty two feet and raised six. You would not know it. That is service.',
             'We open when the fish says we open.'] },
    { id: 'editor', rig: 'editor', name: 'The Editor', at: [18.5, -36.4], face: 1.57, voice: 6,
      idle: ['A city is a first draft that nobody is allowed to finish.', 'I am outside a bookshop on a deadline. Draw your own conclusions.'] },
    { id: 'loretta', rig: 'loretta', name: 'Loretta', at: [-9.5, -20.6], face: 4.71, voice: 8,
      idle: ['Fulton Stall Market. Everything here was in the ground or the water yesterday.', 'You look like you walk a lot. Good. Keep doing that.'] },
    { id: 'kid', rig: 'tough', name: 'The Kid from the Banks', at: [-12.5, 5], face: 1.57, voice: 9,
      idle: ['Do a kickflip.', 'The Brooklyn Banks were better. Everything was better before. I am fourteen.',
             'Grind the ledge. It is right there. It wants you to.', 'My mom thinks I am at chess club.'] },
    { id: 'wiseguy', rig: 'wiseguy', name: 'The Wiseguy', at: [56, 96], face: 4.2, voice: 2,
      idle: ['A fella could find things around here if he looked up once in a while. Art. On the walls. Sixteen pieces, I hear.',
             'There is a rat with a slice somewhere near the row. Show some respect if you see him.',
             'Under the highway the paint comes up out of the ground. Go look. I will wait.'] }
  ],

  /* ten giant sculptures of MLow's NEW YORKERS, the models made for the Stock Exchange plaza proposal. at is an
     intention: each one is stood on the nearest clear ground. n is the piece it was built from */
  sculptures: [
    { id: 'rat', f: 'sc_pizza_rat', t: 'Pizza Rat', n: 548, at: [8, 58], h: 5 },
    { id: 'cat', f: 'sc_bodega_cat', t: 'Bodega Cat', n: 550, at: [24, 80], h: 5.5 },
    { id: 'slice', f: 'sc_ny_slice', t: 'The New York Slice', n: 555, at: [-30, -22], h: 5.5 },
    { id: 'flaco', f: 'sc_flaco', t: 'Flaco the Owl', n: 617, at: [114, 56], h: 5.5 },
    { id: 'king', f: 'sc_rat_king', t: 'The Rat King', n: 767, at: [-62, 26], h: 5.5 },
    { id: 'flower', f: 'sc_eye_flower', t: 'The First Eye Flower', n: 1467, at: [40, -70], h: 6.5 },
    { id: 'queen', f: 'sc_pigeon_queen', t: 'The Pigeon Queen', n: 1485, at: [128, 82], h: 5.5 },
    { id: 'spirit', f: 'sc_subway_spirit', t: 'The Subway Spirit', n: 3, at: [-104, 36], h: 6.5 },
    { id: 'squab', f: 'sc_squab', t: 'The Squab\'s Coronation', n: 2269, at: [70, -110], h: 5 },
    { id: 'fire', f: 'sc_firefighter', t: 'The Heroic Firefighter', n: 2, at: [-20, 140], h: 6 }
  ],

  /* THE FDR BANKS: a skate spot under the highway, on the one long flat strip the bake found there.
     x and z are the low corner. Everything is in metres from it: kickers rise along +x, rails and the ledge run along x */
  park: { x: -10, z: 0, w: 34, d: 10,
    kickers: [ { x: 4, z: 3, l: 3, w: 4, h: 0.9 }, { x: 28, z: 2, l: 2.6, w: 4, h: 0.8 } ],
    rails: [ { x: 13, z: 2.5, l: 7, y1: 0.45, y2: 0.45, name: 'FIFTY FIFTY' }, { x: 20, z: 7.6, l: 6, y1: 0.8, y2: 0.3, name: 'DOWN RAIL' } ],
    ledges: [ { x: 12, z: 6.4, l: 6, w: 0.7, h: 0.45, name: 'LEDGE GRIND' } ],
    gaps: [ { from: [6.6, 5, 1.6], to: [11, 5, 3.4], name: 'THE FDR GAP', bonus: 500 } ] },

  /* people who drift around a home spot */
  wanderers: [
    { rig: 'annieh', at: [-20, 62], r: 16 }, { rig: 'actress', at: [-19, 120], r: 18 }, { rig: 'discoking', at: [-20, 150], r: 16 },
    { rig: 'gown', at: [26, -60], r: 18 }, { rig: 'workgirl', at: [30, -18], r: 16 }, { rig: 'tough', at: [70, 12], r: 14 },
    { rig: 'oscar', at: [40, 70], r: 16 }
  ],
  small: ['Nice night for it.', 'You lost? Everybody is. Keep walking.', 'I am walking here.', 'The river smells like history today.',
    'You see the flower yet? Under the highway.', 'Tourists stop in the middle. Locals stop at the edge.', 'Hey. Hey. How you doing.',
    'I pay three thousand a month to live near this bench.', 'That one has a jetpack. Nobody looked up. Classic.',
    'If you can fly, why are you still here? Is it the rent? It is the rent.', 'I saw a guy fall in the river. He seemed fine with it.',
    'Do not make eye contact with the gull.', 'I have been waiting for a table since the Dutch were here.',
    'You are walking too slow and also too fast.', 'Somebody is on the roof again. Good for them.'],

  /* stamps for the City Pass: walk up to the place and it is yours */
  places: [
    { id: 'pier16', name: 'Pier 16', sub: 'museum pier', at: [-21, 120], r: 30 },
    { id: 'wavertree', name: 'Wavertree', sub: 'iron hulled, 1885', at: [-26, 88], r: 9 },
    { id: 'ambrose', name: 'Ambrose', sub: 'lightship LV 87', at: [-6, 115], r: 9 },
    { id: 'row', name: 'Schermerhorn Row', sub: 'counting houses, 1811', at: [18, -52], r: 12 },
    { id: 'market', name: 'Fulton Market Building', sub: '11 Fulton Street', at: [52, -35], r: 14 },
    { id: 'tin', name: 'Tin Building', sub: 'moved and raised', at: [62, 34], r: 12 },
    { id: 'pier17', name: 'Pier 17', sub: 'four storeys over the river', at: [60, 100], r: 16 },
    { id: 'lighthouse', name: 'Titanic Memorial Lighthouse', sub: 'time ball, 1913', at: [56.5, -134], r: 12 },
    { id: 'fdr', name: 'Under the FDR', sub: 'the elevated', at: [-40, 11], r: 9 },
    { id: 'water250', name: '250 Water Street', sub: 'the wheatpaste wall', at: [180, -140], r: 22 },
    { id: 'pier15', name: 'Pier 15', sub: 'two level pier', at: [-100, 60], r: 18 }
  ],

  /* fish crates for the Maitre D, around the old market ground */
  crates: [[44, 22], [84, 20], [30, 6], [96, 58], [52, 62], [12, 24], [74, -8]],

  quests: [
    { id: 'ticket', title: 'THE LAST TICKET', giver: 'clerk', xp: 60, steps: [
      { talk: 'clerk', goal: 'Talk to the Clerk on Pier 16', say: [
        'There you are. One seat left for the sunset show at the end of the pier, and the ticket is not stamped.',
        'Felix stamps. Felix is by the lightship, the red one. Take this to him and do not fold it.'] },
      { talk: 'felix', goal: 'Get the ticket stamped by Felix at the Ambrose', say: [
        'A ticket. Unfolded. Somebody raised you right.',
        'There. Stamped. Good for one song. The singer is at the very end of the pier, where the planks stop.'] },
      { talk: 'folksinger', goal: 'Bring the ticket to the Folksinger at the end of the pier', say: [
        'You made it. Sit anywhere, it is all front row.',
        'I would start, but somebody lifted my tip jar. A singer without a jar is just a person with a loud opinion.'] }
    ] },
    { id: 'tips', title: 'THE MISSING TIPS', giver: 'folksinger', needs: 'ticket', xp: 90, steps: [
      { talk: 'folksinger', goal: 'Ask the Folksinger about the tip jar', say: [
        'Brass jar, dented, says TIPS on it in nail polish.',
        'I saw a man in a mask walk off toward the highway. Under the FDR, where it is always evening.'] },
      { talk: 'robber', goal: 'Find the Robber under the FDR', say: [
        'What jar. This jar? I found this jar.',
        'Fine. Take it. It is mostly pennies anyway. Have the Clerk count it so nobody says I skimmed.'] },
      { talk: 'clerk', goal: 'Have the Clerk count the change', say: [
        'One hundred and four pennies, a subway token and a button. Every cent is here.',
        'Run it back before the last verse.'] },
      { talk: 'folksinger', goal: 'Return the jar to the Folksinger', say: [
        'Just in time for the encore. This one is about a pier, a jar and a stranger who walked the whole thing twice.',
        'Thank you for looking out for me.'] }
    ] },
    { id: 'fish', title: 'FISH BEFORE DAWN', giver: 'maitre', xp: 120, steps: [
      { talk: 'maitre', goal: 'Talk to the Maitre D at the Tin Building', say: [
        'A disaster. The morning delivery was set down all over the old market ground and my porter has gone to sea.',
        'Six crates, each marked FULTON. Bring them to me and you will never wait for a table again.'] },
      { collect: 'crate', n: 6, goal: 'Gather fish crates around the old market' },
      { talk: 'maitre', goal: 'Bring the crates to the Maitre D', say: [
        'Six. Counted and cold. You have saved lunch for four hundred people who will never know your name.',
        'That is the business. Welcome to it.'] }
    ] },
    { id: 'deadline', title: 'THE DEADLINE', giver: 'editor', xp: 120, steps: [
      { talk: 'editor', goal: 'Talk to the Editor outside the bookshop', say: [
        'I have four hundred words on the Seaport due and I have not left this doorway since lunch.',
        'Be my legs. Go and stand at the lighthouse, at the bow of the Wavertree, and under the flower that watches Fulton Street. Then tell me what it was like.'] },
      { visit: [ { id: 'v1', name: 'the Titanic Memorial Lighthouse', at: [56.5, -134], r: 9 },
                 { id: 'v2', name: 'the Wavertree', at: [-26, 62], r: 8 },
                 { id: 'v3', name: 'the Open Eye Flower', at: [30.4, -12.6], r: 7 } ], goal: 'Stand at the three places for the Editor' },
      { talk: 'editor', goal: 'Report back to the Editor', say: [
        'A time ball for a lost ship, an iron hull that outlived its ocean, and a flower with an eye in it. Yes. That is the piece.',
        'You get no byline. You get my thanks, which is rarer.'] }
    ] },
    { id: 'change', title: 'EXACT CHANGE', giver: 'loretta', xp: 100, steps: [
      { talk: 'loretta', goal: 'Talk to Loretta at the Fulton Stall Market', say: [
        'The till is empty and everybody pays with a twenty. I need change.',
        'There are old subway tokens all over this neighborhood, in the cracks. Come back when you are carrying ten.'] },
      { tokens: 10, goal: 'Carry ten subway tokens' },
      { talk: 'loretta', goal: 'Show Loretta the tokens', say: [
        'Ten. Look at that brass. Keep them, they are worth more in your pocket than in my till.',
        'I only wanted to see if anybody still looks down.'] }
    ] },
    /* jobs that need the fast shoes, the jetpack and the flying. secs is a clock: run out and the step before it comes back */
    { id: 'slice', title: 'THE SLICE IS GETTING COLD', giver: 'loretta', xp: 110, steps: [
      { talk: 'loretta', goal: 'Talk to Loretta about a delivery', say: [
        'One plain slice, extra hot, for the singer at the end of Pier 16. She tips in songs.',
        'It is good for forty five seconds. After that it is a wet napkin with opinions. Go. GO.'] },
      { talk: 'folksinger', secs: 45, fail: 'THE SLICE DIED. LORETTA IS MAKING ANOTHER.', goal: 'Get the slice to the Folksinger before it goes cold', say: [
        'Still hot. Still folded. You crossed the whole Seaport with a slice and did not take one bite.',
        'That is not delivery. That is character.'] }
    ] },
    { id: 'alibi', title: 'FOUR PLACES AT ONCE', giver: 'robber', xp: 130, steps: [
      { talk: 'robber', goal: 'Talk to the Robber under the FDR', say: [
        'I need to have been in four places at once tonight. Do not ask why.',
        'You look like me from far away. Everybody does. Go be seen at the pier, the Tin Building, the Row and the lighthouse. Ninety seconds. Witnesses are impatient people.'] },
      { secs: 90, fail: 'THE WITNESSES WENT HOME. THE ROBBER NEEDS A NEW NIGHT.', goal: 'Be seen at all four places before the clock runs out',
        visit: [ { id: 'a1', name: 'Pier 16', at: [-21, 100], r: 10 }, { id: 'a2', name: 'the Tin Building', at: [62, 34], r: 11 },
                 { id: 'a3', name: 'Schermerhorn Row', at: [18, -52], r: 11 }, { id: 'a4', name: 'the lighthouse', at: [56.5, -134], r: 11 } ] },
      { talk: 'robber', goal: 'Tell the Robber it is done', say: [
        'Four places, ninety seconds. That is a better alibi than the truth.',
        'If anybody asks, I was at all of them. And you were never anywhere.'] }
    ] },
    { id: 'roofs', title: 'APARTMENT HUNTING', giver: 'felix', xp: 120, steps: [
      { talk: 'felix', goal: 'Talk to Felix by the Ambrose', say: [
        'I am looking for a place. Everything at street level is four thousand a month and has the bathtub in the kitchen.',
        'Nobody is renting the roofs yet. Go stand on three of them and tell me if any has a door. Jump, then hold it. You will figure it out.'] },
      { roofs: 3, goal: 'Stand on three different rooftops' },
      { talk: 'felix', goal: 'Tell Felix about the roofs', say: [
        'No doors, no closets, pigeons included. Great light though.',
        'I will take all three. Do not tell the landlords there is an upstairs.'] }
    ] },
    { id: 'gull', title: 'A SEAGULL STOLE MY HOT DOG', giver: 'wiseguy', xp: 140, steps: [
      { talk: 'wiseguy', goal: 'Talk to the Wiseguy at Pier 17', say: [
        'I had a hot dog. One. Onions, kraut, the works. I looked at the river for one second.',
        'That bird up there has my lunch. He is doing laps to make a point. Go up and get it back. Press F. A fella can fly around here, it is that kind of neighborhood.'] },
      { catch: 'gull', goal: 'Fly up and catch the seagull over Pier 17' },
      { talk: 'wiseguy', goal: 'Bring the hot dog back to the Wiseguy', say: [
        'You got it back. Look at that. It has been in a bird.',
        'I am not going to eat it. It was never about the hot dog. It was about respect.'] }
    ] },
    { id: 'banks', title: 'DO A KICKFLIP', giver: 'kid', xp: 130, steps: [
      { talk: 'kid', goal: 'Talk to the Kid at the FDR Banks', say: [
        'You walk everywhere? In this economy?',
        'Press B. That is a board. Come back with two thousand points or do not come back. Kidding. Come back either way. But get the points.'] },
      { skate: 2000, goal: 'Score two thousand on the board' },
      { talk: 'kid', goal: 'Show the Kid your score', say: [
        'Two thousand. I have seen pigeons do less.',
        'Keep the board. It was never mine. I found it under the highway, like everything good.'] }
    ] },
    { id: 'review', title: 'IS IT ART', giver: 'editor', needs: 'deadline', xp: 150, steps: [
      { talk: 'editor', goal: 'Talk to the Editor about the sculptures', say: [
        'Overnight, ten enormous sculptures appeared around the Seaport. A rat with a slice. A cat. An owl. Nobody saw a truck.',
        'I need a review by morning and I refuse to walk. Go and look at all ten. Then tell me if it is art.'] },
      { sculpt: 10, goal: 'Look at all ten sculptures' },
      { talk: 'editor', goal: 'Give the Editor your verdict', say: [
        'Ten out of ten. So it is art. Good. That saves me an argument.',
        'I will call it monumental. It is the word we use when something is large and we are a little afraid of it.'] }
    ] },
    { id: 'dot', title: 'A VERY BRAVE DOT', giver: 'clerk', needs: 'ticket', xp: 100, steps: [
      { talk: 'clerk', goal: 'Talk to the Clerk about the records', say: [
        'The museum wants the height of the neighborhood for the records. All I have is a tape measure and a fear of ladders.',
        'Go up one hundred metres and come back down. If you see my house, wave. It is the one with the light on.'] },
      { high: 100, goal: 'Get one hundred metres above the Seaport' },
      { talk: 'clerk', goal: 'Report the height to the Clerk', say: [
        'One hundred metres. I will write down TALL. Did you wave?',
        'I could not see you. You were a dot. A very brave dot.'] }
    ] }
  ],

  /* the seagull over Pier 17: centre, radius and height of its lap */
  gull: { at: [60, 100], r: 32, y: 34 },

  ranks: [[0, 'TOURIST'], [100, 'COMMUTER'], [250, 'REGULAR'], [450, 'LOCAL'], [700, 'FIXTURE'], [1000, 'N3W YORKER']]
};
