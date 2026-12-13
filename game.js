(()=>{
const T=THREE, {scene,camera,controls}=BB
document.title='N3W YORKERS ONLINE | Pier 16'
document.body.insertAdjacentHTML('beforeend',`
<div id="play"><b>N3W YORKERS ONLINE</b><br><span>01 / SOUTH STREET SEAPORT</span>
<div id="job">Loading Pier 16</div>
<select aria-label="Character" id="who"></select>
<select aria-label="Gallery" id="destination"></select><a target="_blank" rel="noopener" id="visit">Visit gallery</a></div>
<div id="keys">WASD move · Shift sprint · Drag to look · Space jump · R reset<br><span id="network">Connecting</span></div>`)
const el=id=>document.getElementById(id),who=el('who'),dest=el('destination')
for(const c of cast) if(!['clerk','felix','folksinger','robber'].includes(c)) who.add(new Option(c.toUpperCase(),c))
for(const r of NY_ROOMS) dest.add(new Option(r.name,r.id))
dest.onchange=()=>el('visit').href='https://n3wyorkers.com/museum#room='+encodeURIComponent(dest.value)
dest.onchange()
who.value=localStorage.avatar||'cabbie'
if(!who.value) who.value='cabbie'
const loader=new T.GLTFLoader(), cache=new Map()
const actors=new Set()
function actor(x,z){
 const g=new T.Group()
 g.position.set(x,0,z)
 scene.add(g)
 actors.add(g)
 return g
}
const me=actor(-19.3,49)
async function dress(g,c){
 g.costume=c
 if(!cache.has(c)) cache.set(c,loader.loadAsync('/rig_'+c+'.glb'))
 try{
 const src=await cache.get(c)
 if(g.costume!==c||!actors.has(g))return
 const model=T.SkeletonUtils.clone(src.scene)
 const box=new T.Box3().setFromObject(model)
 const scale=1.78/(box.max.y-box.min.y)
 model.scale.multiplyScalar(scale)
 model.position.y-=box.min.y*scale
 if(c==='tough')model.rotation.y+=Math.PI/2
 g.clear()
 g.add(model)
 g.mixer=new T.AnimationMixer(model)
 for(const clip of src.animations) g[clip.name]=g.mixer.clipAction(clip).play()
 }catch(e){console.error(e);el('job').textContent='Character unavailable. Try another.';cache.delete(c)}
}
who.onchange=()=>{localStorage.avatar=who.value;dress(me,who.value);who.blur()}
who.onchange()
const peers=new Map(),id=crypto.randomUUID()
let busy=false
setInterval(async()=>{
 if(busy)return
 busy=true
 try{
 const q=new URLSearchParams({id,x:me.position.x,z:me.position.z,a:me.rotation.y,c:who.value})
 const data=await (await fetch('/sync?'+q,{cache:'no-store'})).json()
 for(const [k,g] of peers)if(!data[k]){scene.remove(g);actors.delete(g);peers.delete(k)}
 for(const [k,[x,z,a,c]] of Object.entries(data)){
 if(!peers.has(k))peers.set(k,actor(x,z))
 const g=peers.get(k)
 if(g.costume!==c)dress(g,c)
 g.goal=new T.Vector3(x,0,z)
 g.rotation.y=a
 }
 el('network').textContent=(1+peers.size)+' on this local server'
 }catch{el('network').textContent='Offline'}finally{busy=false}
},125)
const keys=new Set()
let yaw=0,vy=0,drag=false
const canvas=el('view')
controls.enabled=false
controls.enableDamping=false
controls.autoRotate=false
controls.minDistance=0.1
canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)}
window.addEventListener('pointerup',()=>drag=false)
canvas.onpointermove=e=>{if(drag)yaw-=e.movementX*.006}
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT')return
 keys.add(e.code)
 if(e.code==='Space'&&!e.repeat&&me.position.y===0){vy=5;e.preventDefault()}
 if(e.code==='KeyR'){me.position.set(-19.3,0,49);yaw=vy=0}
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();drag=false})
const stops=[[-21,79,'Collect the pier ticket'],[-18,132,'Stamp the ticket'],[-21,178,'Deliver it at the river']]
let step=Number(localStorage.pierStep)||0
const beacon=new T.Mesh(new T.TorusGeometry(.54,.085,10,40),new T.MeshBasicMaterial({color:0xffbf21}))
scene.add(beacon)
const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
BB.updaters.push((t,dt)=>{
 const p=me.position,f=axis('KeyW','KeyS'),s=axis('KeyA','KeyD')
 const speed=keys.has('ShiftLeft')?6:2.6
 const v=new T.Vector3(s,0,f).normalize().applyAxisAngle(new T.Vector3(0,1,0),yaw)
 me.moving=!!(f||s)
 if(me.moving&&me.mixer){
 me.rotation.y=Math.atan2(v.x,v.z)
 p.addScaledVector(v,speed*dt)
 p.x=Math.max(-22.5,Math.min(-17,p.x))
 p.z=Math.max(48,Math.min(181,p.z))
 }
 vy-=12*dt
 p.y=Math.max(0,p.y+vy*dt)
 if(!p.y)vy=0
 for(const g of actors){
 if(g.goal){g.moving=g.position.distanceTo(g.goal)>.07;g.position.lerp(g.goal,1-Math.exp(-14*dt))}
 if(!g.mixer)continue
 g.walk.weight=g.moving?1:0
 g.idle.weight=1-g.walk.weight
 g.walk.timeScale=g===me?speed/2.3:1
 g.mixer.update(dt)
 }
 controls.target.set(p.x,1.3+p.y*.4,p.z)
 camera.position.set(p.x-4*Math.sin(yaw),2.35+p.y*.5,p.z-4*Math.cos(yaw))
 beacon.visible=step<3
 if(step<3){
 const [x,z,label]=stops[step],d=Math.hypot(x-p.x,z-p.z)
 beacon.position.set(x,1.25+.15*Math.sin(t*3),z)
 beacon.rotation.y=t
 if(me.mixer)el('job').textContent=label+' · '+Math.ceil(d)+' m'
 if(d<1.65)localStorage.pierStep=++step
 }else el('job').textContent='Ticket delivered · Choose a gallery below'
})
})()
