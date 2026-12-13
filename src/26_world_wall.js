/* world_wall.js: chapter two, WALL STREET, on the Stock Exchange scene (/nyse). Same shape as chapter one.
   Local -x runs up Broad Street toward Wall Street; the temple front faces +z. The ten sculptures already stand on
   the plaza in the scene, so they are marked placed and only get a card. */
(function(){
  var one = NYO.WORLD;
  NYO.WORLDS = { seaport: one };
  NYO.WORLDS.wall = {
    id: 'wall', name: 'WALL STREET', chapter: '02', done: 'THE STREET KNOWS YOUR NAME', hello: 'Walk the Street',
    spawn: [6, 30, 0], bake: ['ext'], light: 'day', bounds: [-150, 150, -120, 140],
    playable: one.playable, names: one.names, ranks: one.ranks,
    small: ['I am up four percent. I am also crying. Both are true.', 'Buy the dip. This is not advice. Nothing I say is advice.',
      'That rat is nine metres tall and nobody has called anyone.', 'I have a meeting about a meeting.', 'Lunch is a concept.',
      'Somebody skated past me and I felt poor.', 'The bell rang. I flinched. It has been a year.', 'Do not look at the tape. Look at the tape.'],
    npcs: [
      { id: 'vp', rig: 'wiseguy', name: 'The Vice President', at: [-18, 30], face: 0, voice: 2,
        idle: ['I am a Vice President. There are four thousand of us. We are all very important.', 'Do you know who I report to? Neither do I.'] },
      { id: 'analyst', rig: 'workgirl', name: 'The Analyst', at: [14, 30], face: 3.14, voice: 8,
        idle: ['I have not been outside since the third quarter.', 'Everything is a spreadsheet if you are tired enough.'] },
      { id: 'short', rig: 'robber', name: 'The Short Seller', at: [42, 30], face: 3.14, voice: 1,
        idle: ['I am betting against this conversation.', 'It is not pessimism. It is a position.'] },
      { id: 'spec', rig: 'clerk', name: 'The Specialist', at: [-38, 30], face: 1.57, voice: 3,
        idle: ['I have stood at the same post for thirty years. The post has moved twice. I have not.', 'Open outcry. Nobody cries out any more. They just refresh.'] },
      { id: 'intern', rig: 'tough', name: 'The Intern', at: [64, 28], face: 4.71, voice: 9,
        idle: ['They pay me in exposure and one sandwich.', 'I skate to work. It is the only part of the day that is mine.'] },
      { id: 'maitre2', rig: 'maitre', name: 'The Doorman', at: [2, 13], face: 0, voice: 4,
        idle: ['Members only. And you. You seem fine.', 'The building is a temple. The gods are numbers. They are in a mood today.'] }
    ],
    wanderers: [ { rig: 'editor', at: [-10, 31], r: 12 }, { rig: 'gown', at: [24, 31], r: 12 }, { rig: 'oscar', at: [54, 60], r: 12 },
      { rig: 'discoking', at: [-52, -10], r: 12 }, { rig: 'loretta', at: [80, 28], r: 12 }, { rig: 'cabbie', at: [-80, 28], r: 12 } ],
    places: [
      { id: 'w_temple', name: 'The Temple Front', sub: '18 Broad Street', at: [0, 22], r: 12 },
      { id: 'w_ten', name: 'The Plaza of Ten', sub: 'ten sculptures, no permit', at: [22, 17], r: 10 },
      { id: 'w_north', name: 'Up Broad Street', sub: 'toward Wall', at: [-70, 30], r: 14 },
      { id: 'w_south', name: 'Down Broad Street', sub: 'toward the water', at: [80, 30], r: 14 },
      { id: 'w_far', name: 'Round the Corner', sub: 'the long way', at: [-52, -24], r: 10 },
      { id: 'w_east', name: 'The Side Street', sub: 'narrow, loud, yours', at: [54, 70], r: 8 }
    ],
    sculptures: [
      { id: 'w_rat', placed: true, t: 'Pizza Rat', n: 548, at: [-40, 10], h: 6 },
      { id: 'w_cat', placed: true, t: 'Bodega Cat', n: 550, at: [-28, 24], h: 8 },
      { id: 'w_slice', placed: true, t: 'The New York Slice', n: 555, at: [-28, 7], h: 8.5 },
      { id: 'w_flaco', placed: true, t: 'Flaco the Owl', n: 617, at: [-4, 26], h: 8 },
      { id: 'w_king', placed: true, t: 'The Rat King', n: 767, at: [22, 10], h: 8 },
      { id: 'w_flower', placed: true, t: 'The First Eye Flower', n: 1467, at: [33, 23], h: 9.5 },
      { id: 'w_queen', placed: true, t: 'The Pigeon Queen', n: 1485, at: [40, 10], h: 7.5 },
      { id: 'w_spirit', placed: true, t: 'The Subway Spirit', n: 3, at: [48, 24], h: 9.5 },
      { id: 'w_squab', placed: true, t: 'The Squab\'s Coronation', n: 2269, at: [57, 12], h: 7 },
      { id: 'w_fire', placed: true, t: 'The Heroic Firefighter', n: 2, at: [-46, 24], h: 8.5 }
    ],
    gull: { at: [6, 10], r: 20, y: 53, label: 'HAS HIS LUNCH' },
    portals: [ { to: 'seaport', at: [10, 31], name: 'SUBWAY TO THE SEAPORT' } ],
    quests: [
      { id: 'w_dd', title: 'DUE DILIGENCE', giver: 'analyst', xp: 150, steps: [
        { talk: 'analyst', goal: 'Talk to the Analyst on the plaza', say: [
          'Ten sculptures appeared outside the Exchange and I have to put a number on them by the close.',
          'Comparable sales: none. Precedent: none. Go and look at all ten so I can say somebody did.'] },
        { sculpt: 10, goal: 'Look at all ten sculptures on the plaza' },
        { talk: 'analyst', goal: 'Report to the Analyst', say: [
          'You looked at all ten. In person. With your eyes. That is more diligence than the last three deals.',
          'I am writing down PRICELESS. It is the only number that survives a meeting.'] }
      ] },
      { id: 'w_lunch', title: 'A PIGEON TOOK MY LUNCH', giver: 'vp', xp: 140, steps: [
        { talk: 'vp', goal: 'Talk to the Vice President', say: [
          'A bird has my lunch. It is a hot dog. I am a Vice President and a bird has my hot dog.',
          'It is circling the pediment like it owns the place. Press F and go get it. I will expense the flight.'] },
        { catch: 'gull', goal: 'Fly up and catch the bird over the Exchange' },
        { talk: 'vp', goal: 'Return the hot dog to the Vice President', say: [
          'You got it. Good. Put it in my hand. No. I do not want it now.',
          'This stays between us. And the bird. The bird knows what it did.'] }
      ] },
      { id: 'w_dip', title: 'BUY THE DIP', giver: 'short', xp: 130, steps: [
        { talk: 'short', goal: 'Talk to the Short Seller', say: [
          'Something is about to dip. I do not know what. I do not know where. I know when: now.',
          'Be at the temple front, up Broad and down Broad inside seventy seconds. Somebody has to be standing there when it happens.'] },
        { secs: 70, fail: 'THE DIP DIPPED WITHOUT YOU. IT WAS BEAUTIFUL.', goal: 'Stand at all three spots before the clock runs out',
          visit: [ { id: 'd1', name: 'the temple front', at: [0, 20], r: 10 }, { id: 'd2', name: 'up Broad Street', at: [-70, 30], r: 12 }, { id: 'd3', name: 'down Broad Street', at: [80, 30], r: 12 } ] },
        { talk: 'short', goal: 'Tell the Short Seller you were there', say: [
          'You were at all three. Nothing dipped. That is the trade. Being there is the trade.',
          'I lost money and I feel great. Do not tell me that is not a strategy.'] }
      ] },
      { id: 'w_liq', title: 'LIQUIDITY EVENT', giver: 'intern', xp: 130, steps: [
        { talk: 'intern', goal: 'Talk to the Intern', say: [
          'They told me to find liquidity. I do not know what that is. I think it means flow.',
          'You know what flows? A board. Press B and put up fifteen hundred points on Broad Street. I will put it in the deck.'] },
        { skate: 1500, goal: 'Score fifteen hundred on the board' },
        { talk: 'intern', goal: 'Show the Intern the number', say: [
          'Fifteen hundred. That is a real number. I am going to round it up and call it a trend.',
          'If they make me full time I will buy you a sandwich. Half a sandwich. We will see.'] }
      ] },
      { id: 'w_bell', title: 'RING IT FROM OUTSIDE', giver: 'maitre2', xp: 110, steps: [
        { talk: 'maitre2', goal: 'Talk to the Doorman', say: [
          'Everybody wants to ring the bell. Nobody wants to wait in the line.',
          'There is no line on the roof. Go up sixty metres, look down at the pediment and think about what you have done.'] },
        { high: 60, goal: 'Get sixty metres above Broad Street' },
        { talk: 'maitre2', goal: 'Come back down to the Doorman', say: [
          'You went over the top of the building. Without a pass.',
          'I saw nothing. I was looking at the door. That is the whole job.'] }
      ] },
      { id: 'w_change', title: 'ROUNDING ERROR', giver: 'spec', xp: 100, steps: [
        { talk: 'spec', goal: 'Talk to the Specialist', say: [
          'The books are off by twenty tokens. Not dollars. Tokens. Somebody paid in subway tokens in nineteen eighty and it never cleared.',
          'They are all over the street if you look down. Come back when you are carrying twenty.'] },
        { tokens: 20, goal: 'Carry twenty subway tokens' },
        { talk: 'spec', goal: 'Show the Specialist the tokens', say: [
          'Twenty. The books balance. Forty years and they finally balance.',
          'Keep them. If I hand these in there will be a form, and I have retired from forms.'] }
      ] }
    ]
  };
  one.portals = [ { to: 'wall', at: [-3, 50], name: 'SUBWAY TO WALL STREET' } ];
  one.chapter = one.chapter || '01';
  NYO.WORLD = NYO.WORLDS[NYO.LEVEL] || one;
})();
