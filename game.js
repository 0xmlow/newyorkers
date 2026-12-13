(()=>{
const T=THREE, {scene,camera,controls}=BB
const mode=window.NYO_MODE||'local'
const offline=mode==='offline'
const base=mode==='site'?'/online':''
let save
try{save=window.localStorage;save.getItem?.('pierStep')}catch{save={}}
document.title='N3W YORKERS ONLINE | Pier 16'
document.body.insertAdjacentHTML('beforeend',`
<div id="play"><b>N3W YORKERS ONLINE</b><br><span>01 / SOUTH STREET SEAPORT</span>
<div id="job">Loading Pier 16</div>
<select aria-label="Character" id="who"></select>
<select aria-label="Gallery" id="destination"></select><a id="visit">Play</a> · <a id="passLink" href="${base}/levels">City Pass</a></div>
<div id="routeMeter"><i id="runner"></i><i id="target"></i></div>
<div id="tools"><button id="light">Dusk</button><button id="face">Face goal</button><button id="quiet">Hide HUD</button></div>
<div id="pad"><button id="left">L</button><button id="forward">Run</button><button id="right">R</button><button id="talk">Talk</button><button id="jump">Jump</button></div>
<div id="dispatch"><strong id="chapter"></strong><div id="line"></div></div>
<div id="keys">F face goal · E interact · WASD move · Shift sprint · Drag to look · Space jump · R reset<br><span id="network">Connecting</span></div>`)
const el=id=>document.getElementById(id),who=el('who'),dest=el('destination')
for(const c of cast) if(!['clerk','felix','folksinger','robber'].includes(c)) who.add(new Option(c.toUpperCase(),c))
for(const r of NY_ROOMS) dest.add(new Option(r.name,r.id))
if(offline){
 el('passLink').href='City-Quiz.html'
 el('passLink').textContent='City Quiz'
 el('visit').textContent='Museum online'
}
dest.onchange=()=>{dest.blur();el('visit').href=(offline?'https://n3wyorkers.com/museum':base+'/level')+'#room='+encodeURIComponent(dest.value)}
dest.onchange()
who.value=save.avatar||'cabbie'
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
 if(!cache.has(c)) cache.set(c,loader.loadAsync((mode==='site'?'/assets/museum/rig/':'/')+'rig_'+c+'.glb'))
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
who.onchange=()=>{save.avatar=who.value;dress(me,who.value);who.blur()}
who.onchange()
const peers=new Map(),id=mode==='local'?crypto.randomUUID():''
let busy=false
if(!id)el('network').textContent='Solo · Pier 16'
else setInterval(async()=>{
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
let sky=0
el('light').onclick=()=>{
 const next=['dusk','night','day'][sky=(sky+1)%3]
 BB.setPreset(next)
 el('light').textContent=next
}
el('quiet').onclick=()=>{
 el('quiet').textContent=document.body.classList.toggle('photo')?'Show HUD':'Hide HUD'
}
el('face').onclick=()=>{
 if(step===route.length)return
 const q=hosts[route[step][0]].g.position
 yaw=Math.atan2(q.x-me.position.x,q.z-me.position.z)
}
for(const [button,codes] of Object.entries({left:['KeyA'],forward:['KeyW','ShiftLeft'],right:['KeyD']})){
 const b=el(button)
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);codes.forEach(k=>keys.add(k))}
 b.onlostpointercapture=()=>codes.forEach(k=>keys.delete(k))
}
el('talk').onclick=()=>interact()
el('jump').onclick=()=>{if(me.position.y===0)vy=5}
controls.enabled=false
controls.enableDamping=false
controls.autoRotate=false
controls.minDistance=0.1
canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId)}
window.addEventListener('pointerup',()=>drag=false)
canvas.onpointermove=e=>{if(drag)yaw-=e.movementX*.006}
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT')return
 if(e.code==='KeyF')el('face').onclick()
 if(e.code==='KeyH')el('quiet').onclick()
 if(e.code==='KeyE'&&!e.repeat)interact()
 keys.add(e.code)
 if(e.code==='Space'&&!e.repeat&&me.position.y===0){vy=5;e.preventDefault()}
 if(e.code==='KeyR'){me.position.set(-19.3,0,49);yaw=vy=0}
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{keys.clear();drag=false})
// Idle-only museum rigs host the two linked routes.
const hosts=[
 [-21,79,'clerk','The Clerk'],
 [-18,132,'felix','Felix'],
 [-21,178,'folksinger','The Folksinger'],
 [-18,54,'robber','The Robber']
].map(([x,z,c,name])=>{
 const g=actor(x,z)
 dress(g,c)
 g.rotation.y=Math.PI
 return {g,name}
})
const route=[
 [0,'Pick up the ticket','One seat left for the sunset show. Get Felix to stamp it.'],
 [1,'Get the stamp','Good for one song. The singer is waiting at the end of the pier.'],
 [2,'Hand over the ticket','You made it! Someone lifted my tip jar. Look for the Robber back on shore.'],
 [3,'Recover the tip jar','Fine, take it. Count the change with the Clerk.'],
 [0,'Count the change','Every penny is here. Bring it back before the last verse.'],
 [2,'Return the jar','Just in time for the encore. Thanks for looking out for me.']
]
let step=Number(save.pierStep)||0
if(!Number.isInteger(step)||step<0||step>route.length)step=0
let speech='',until=0
function interact(){
 if(step===route.length){
   save.pierStep=step=0
   speech=''
   el('face').onclick()
   return
 }
 const {g,name}=hosts[route[step][0]]
 if(me.position.distanceTo(g.position)>3||!g.mixer)return
 speech=name+' · “'+route[step][2]+'”'
 until=performance.now()+5500
 save.pierStep=++step
 if(step===3||step===4)el('face').onclick()
}
const walkers=['annieh','wiseguy','actress','discoking'].map((c,i)=>{
 const g=actor(i%2?-18.85:-20.35,62+i*29)
 dress(g,c)
 g.direction=i%2?-1:1
 g.moving=true
 return g
})
const beacon=new T.Mesh(new T.TorusGeometry(.54,.085,10,40),new T.MeshBasicMaterial({color:0xffbf21}))
scene.add(beacon)
const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
if(step===3)el('face').onclick()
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
 for(const g of walkers){
 g.position.z+=g.direction*dt*1.45
 if(g.position.z>=175||g.position.z<=57)g.direction*=-1
 g.rotation.y=g.direction>0?0:Math.PI
 }
 for(const {g} of hosts){
 if(g.position.distanceTo(p)<10)g.rotation.y=Math.atan2(p.x-g.position.x,p.z-g.position.z)
 }
 for(const g of actors){
 if(g.goal){g.moving=g.position.distanceTo(g.goal)>.07;g.position.lerp(g.goal,1-Math.exp(-14*dt))}
 if(!g.mixer)continue
 if(g.walk){
 g.walk.weight=g.moving?1:0
 g.idle.weight=1-g.walk.weight
 g.walk.timeScale=g===me?speed/2.3:1
 }
 g.mixer.update(dt)
 }
 controls.target.set(p.x,1.3+p.y*.4,p.z)
 camera.position.set(p.x-4*Math.sin(yaw),2.35+p.y*.5,p.z-4*Math.cos(yaw))
 el('runner').style.left=((p.z-48)/133*100)+'%'
 el('target').hidden=step===route.length
 beacon.visible=step<route.length
 el('chapter').textContent=step<3?'01 / THE LAST TICKET':step<6?'02 / THE MISSING TIPS':'PIER 16 / BOTH JOBS COMPLETE'
 el('line').textContent=speech&&performance.now()<until?speech:''
 if(beacon.visible){
 const [index,label]=route[step],{g,name}=hosts[index]
 const {x,z}=g.position,d=p.distanceTo(g.position)
 el('target').style.left=((z-48)/133*100)+'%'
 beacon.position.set(x,2.45+.12*Math.sin(t*3),z)
 beacon.scale.setScalar(.48)
 beacon.quaternion.copy(camera.quaternion)
 const angle=Math.atan2(x-p.x,z-p.z)-yaw
 const dir=Math.cos(angle)<-.6?'Behind you':Math.abs(Math.sin(angle))<.32?'Ahead':Math.sin(angle)>0?'Left':'Right'
 el('job').textContent=label+' · '+name+' · '+(d<=3?(g.mixer?'Press E':'Loading'):dir+' '+Math.ceil(d)+' m')
 }else el('job').textContent='Press E to replay · Choose a gallery above'
})
})()
