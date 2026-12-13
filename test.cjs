const assert=require('node:assert/strict'),fs=require('fs')
global.window=global
const base='../NEW YORKERS SITE/assets/'
require(base+'seaport/js/three.bundle.js')
require(base+'rooms.js')
global.cast=fs.readdirSync(base+'museum/rig').filter(s=>s.endsWith('.glb')).map(s=>s.slice(4,-4))
global.localStorage={}
const ui={},events={}
global.document={body:{insertAdjacentHTML(){}},getElementById(id){return ui[id]??={options:[],add(v){this.options.push(v)},blur(){}}}}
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
 await new Promise(r=>setTimeout(r,500))
 const player=BB.scene.children[0]
 assert(player.mixer)
 assert.equal(ui.destination.options.length,183)
 events.keydown({code:'KeyW',target:{}})
 for(let i=0;i<600;i++)BB.updaters[0](i/60,1/60)
 assert(Math.abs(player.position.z-75)<.01)
 for(const [x,z] of [[-21,79],[-18,132],[-21,178]]){
 player.position.set(x,0,z)
 BB.updaters[0](0,.01)
 }
 assert.equal(localStorage.pierStep,3)
 console.log('Cabbie loaded, gallery count, movement and delivery passed')
})()
