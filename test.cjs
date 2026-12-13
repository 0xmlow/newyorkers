const assert=require('node:assert/strict'),fs=require('fs')
global.window=global
const base='../NEW YORKERS SITE/assets/'
require(base+'seaport/js/three.bundle.js')
require(base+'rooms.js')
global.cast=fs.readdirSync(base+'museum/rig').filter(s=>s.endsWith('.glb')).map(s=>s.slice(4,-4))
global.localStorage={}
const ui={},events={}
global.document={body:{insertAdjacentHTML(){}},getElementById(id){return ui[id]??={style:{},options:[],add(v){this.options.push(v)},blur(){}}}}
global.Option=class{}
global.addEventListener=(k,f)=>events[k]=f
global.setInterval=()=>{}
global.self=global
global.createImageBitmap=async()=>({width:1,height:1})
global.BB={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),controls:{target:new THREE.Vector3()},updaters:[]}
THREE.GLTFLoader.prototype.loadAsync=function(path){
 const b=fs.readFileSync(base+'museum/rig'+path)
 return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
}
require('./game.js')
;(async()=>{
 await new Promise(r=>setTimeout(r,1200))
 const player=BB.scene.children[0]
 assert(player.mixer)
 assert.equal(ui.destination.options.length,183)
 events.keydown({code:'KeyW',target:{}})
 for(let i=0;i<600;i++)BB.updaters[0](i/60,1/60)
 assert(Math.abs(player.position.z-75)<.01)
 events.keyup({code:'KeyW'})
 const talk=()=>events.keydown({code:'KeyE',target:{}})
 talk()
 assert.equal(localStorage.pierStep,undefined)
 let count=0
 for(const [x,z] of [[-21,79],[-18,132],[-21,178],[-18,54],[-21,79],[-21,178]]){
 player.position.set(x,0,z)
 BB.updaters[0](0,.01)
 talk()
 assert.equal(localStorage.pierStep,++count)
 }
 assert.equal(localStorage.pierStep,6)
 talk()
 assert.equal(localStorage.pierStep,0)
 assert.equal(BB.scene.children.filter(g=>g.mixer).length,9)
 for(const c of cast.filter(c=>!['clerk','felix','folksinger','robber'].includes(c))){
 ui.who.value=c
 await ui.who.onchange()
 assert.equal(player.costume,c)
 assert(player.walk&&player.idle)
 BB.updaters[0](1,.02)
 }
 console.log('Cast, gallery count, movement, both missions and replay passed')
})()
