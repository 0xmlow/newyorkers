// Logic checks that need no browser: the game data is consistent and the bundle parses.
// They do not test rendering, collision or feel. Those are checked in a real browser (see CLAUDE.md).
const fs = require('node:fs'), assert = require('node:assert/strict'), vm = require('node:vm')
const src = fs.readdirSync('src').filter(f => f.endsWith('.js')).sort()
for (const f of src) new vm.Script(fs.readFileSync('src/' + f, 'utf8'), { filename: f })
global.window = global
require('./src/05_level.js'); require('./src/25_world.js'); require('./src/26_world_wall.js')
const allIds = new Set()
for (const W of Object.values(NYO.WORLDS)){
const npc = new Set(W.npcs.map(n => n.id))
assert.equal(npc.size, W.npcs.length, 'npc ids are unique')
const rigs = fs.readdirSync('../NEW YORKERS SITE/assets/museum/rig').map(f => f.slice(4, -4))
for (const r of [...W.playable, ...W.npcs.map(n => n.rig), ...W.wanderers.map(n => n.rig)]) assert(rigs.includes(r), 'rig exists: ' + r)
for (const r of W.playable) assert(W.names[r], 'playable rig has a name: ' + r)
const ids = new Set()
for (const pt of W.portals) assert(NYO.WORLDS[pt.to], 'portal leads somewhere: ' + pt.to)
for (const q of W.quests){
  assert(!ids.has(q.id) && !allIds.has(q.id), 'job id used once across chapters: ' + q.id); ids.add(q.id); allIds.add(q.id)
  assert(npc.has(q.giver), q.id + ' giver'); assert.equal(q.steps[0].talk, q.giver, q.id + ' starts with its giver')
  if (q.needs) assert(ids.has(q.needs), q.id + ' needs an earlier job')
  for (const s of q.steps){
    assert(s.goal, q.id + ' step has a goal')
    if (s.talk){ assert(npc.has(s.talk)); assert(s.say.length > 0) }
    else assert(s.collect || s.tokens || s.visit || s.roofs || s.high || s.catch || s.skate || s.sculpt, q.id + ' step type')
    if (s.secs) assert(s.fail && q.steps.indexOf(s) > 0 && q.steps[q.steps.indexOf(s) - 1].talk, q.id + ' a clocked step says how it fails and follows a conversation')
    if (s.collect) assert(W.crates.length >= s.n, 'enough crates')
    if (s.sculpt) assert(W.sculptures.length >= s.sculpt, 'enough sculptures')
    if (s.catch) assert(W.gull, 'a bird to catch')
  }
  assert(q.steps.at(-1).talk, q.id + ' ends on a conversation')
}
// house rule: no em dashes, en dashes or arrows in anything a person reads
for (const f of [...src.map(f => 'src/' + f), 'src/game.css', 'levels.js', 'quiz.html', 'README.md', 'CLAUDE.md', 'GAMEPLAY-NOTES.md'])
  assert(!/[–—←-⇿]/.test(fs.readFileSync(f, 'utf8')), 'dash or arrow in ' + f)
if (fs.existsSync('dist/site/online/index.html')){
  const page = fs.readFileSync('dist/site/online/index.html', 'utf8')
  assert(page.indexOf('charset') < 1024 && page.includes('/online/game.js') && page.includes('<base href="/assets/seaport/">'))
  new vm.Script(fs.readFileSync('dist/site/online/game.js', 'utf8'))
}
for (const c of W.sculptures){ assert(!allIds.has('sc.' + c.id), 'sculpture id used once: ' + c.id); allIds.add('sc.' + c.id); if (!c.placed) assert(fs.existsSync('../NEW YORKERS SITE/nyse/models/' + c.f + '_m.glb'), 'sculpture model: ' + c.f) }
for (const pl of W.places){ assert(!allIds.has(pl.id), 'place id used once: ' + pl.id); allIds.add(pl.id) }
console.log('ok:', W.name + ':', W.quests.length, 'jobs,', W.npcs.length, 'people,', W.places.length, 'places')
}
