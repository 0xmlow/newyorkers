const fs=require('node:fs'),assert=require('node:assert/strict')
global.window=global
require('../NEW YORKERS SITE/assets/rooms.js')
const data=new Map()
global.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
function element(tag){
 return {tag,children:[],dataset:{},append(e){this.children.push(e)},replaceChildren(){this.children=[]}}
}
let tick,card=null
const pics=Array.from({length:7},(_,i)=>({src:'thumb'+i}))
global.document={body:element('body'),createElement:element,querySelectorAll:()=>pics,
 querySelector:s=>({'#detail.open img':card,'#roomName':{textContent:'Room'},'#dNum':{textContent:'HONORARY NEW YORKER'}}[s])}
global.location={pathname:'/levels'}
global.setInterval=f=>tick=f
require('./levels.js')
const cards=document.body.children.at(-1).children
assert.equal(cards.length,183)
assert.equal(new Set(cards.map(c=>c.href)).size,183)
document.body=element('body')
location.pathname='/level'
location.hash='#room=seaport'
delete require.cache[require.resolve('./levels.js')]
require('./levels.js')
const hud=document.body.children[0].children[1]
for(const [i,c] of cards.entries()){
 const u=new URL(c.href,'http://localhost')
 location.hash=u.hash
 const id=u.searchParams.get('stop')
 assert(NY_ROOMS.some(r=>r.id===id))
 assert(fs.existsSync('../NEW YORKERS SITE'+c.children[0].src))
 card=null;tick()
 if(id!=='honoraries'){
 for(const index of [1,0,0,3]){card=pics[index];tick()}
 assert.notEqual(data.get('cityPass.v1.'+id),'done')
 }
 card=pics[6];tick()
 assert.equal(data.get('cityPass.v1.'+id),'done')
 assert.equal(hud.children[2].href,cards[i+1]?.href||'/levels')
}
hud.children.at(-1).onclick()
tick()
assert.equal(data.size,182)
console.log('183 room links, thumbnails, simulated stamps, next stops and replay passed')
