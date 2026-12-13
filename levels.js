(()=>{
const base=window.NYO_MODE==='site'?'/online':''
const tours=[
 ['Waterfront','seaport ferry liberty ellis navyyard lighthouse promenade'],
 ['After midnight','bowery subway times apollo vanguard paradisegarage nightmarket'],
 ['High above town','highline vessel chrysler empirestate rockcenter tram queensboro'],
 ['Boardwalk','coney cyclone rockaway sealions sharks carousel'],
 ['City underground','cityhallloop pneumatic steamworks goldvault saltvault'],
 ['Museum mile','met dendur guggenheim neuegalerie jewishmuseum elmuseo mcny']
]
const byId=new Map(NY_ROOMS.map(r=>[r.id,r]))
const order=new Map()
for(const [name,ids] of tours)for(const id of ids.split(' '))if(byId.has(id))order.set(id,name)
for(const r of NY_ROOMS)if(!order.has(r.id))order.set(r.id,r.area)
const ids=[...order.keys()]
const url=id=>base+'/level?stop='+id+'#room='+encodeURIComponent(id)
const key=id=>'cityPass.v1.'+id
const done=id=>localStorage.getItem(key(id))==='done'
const count=()=>ids.filter(done).length
const next=id=>{
 const i=ids.indexOf(id)
 return ids.slice(i+1).concat(ids.slice(0,i)).find(x=>!done(x))
}
const make=(parent,tag,text)=>{
 const e=document.createElement(tag)
 e.textContent=text||''
 parent.append(e)
 return e
}
const link=(p,title,href)=>{const a=make(p,'a',title);a.href=href;return a}
if(/\/levels(?:\.html|\/)?$/.test(location.pathname)){
 document.body.id='cityMap'
 const head=make(document.body,'header')
 if(base)link(head,'City Quiz',base+'/quiz')
 link(head,'Seaport',base+'/')
 make(head,'b',count()+' / '+ids.length+' COMPLETE')
 const resume=ids.find(id=>!done(id)&&localStorage.getItem(key(id)))||ids.find(id=>!done(id))
 if(resume)link(head,'Continue / '+byId.get(resume).name,url(resume))
 make(document.body,'h1','CITY PASS')
 make(document.body,'p','Pick a room. Find the marked works and open their portraits to collect your stamp.')
 const input=make(document.body,'input')
 input.placeholder='Search by place, route or borough'
 input.type='search'
 const grid=make(document.body,'main')
 for(const [i,id] of ids.entries()){
 const r=byId.get(id), a=link(grid,'',url(id))
 const img=make(a,'img')
 img.loading='lazy'
 img.alt=''
 img.src='/assets/museum/rooms/'+id+'.jpg'
 make(a,'small',String(i+1).padStart(3,'0')+' / '+order.get(id))
 make(a,'strong',r.name)
 if(done(id))make(a,'em','STAMPED')
 a.dataset.search=[r.name,r.area,order.get(id),id].join(' ').toLowerCase()
 }
 input.oninput=()=>{for(const a of grid.children)a.hidden=!a.dataset.search.includes(input.value.trim().toLowerCase())}
 window.onpageshow=e=>{if(e.persisted)location.reload()}
 return
}
const panel=make(document.body,'aside')
panel.id='passHUD'
const nav=make(panel,'div')
link(nav,'City Pass',base+'/levels')
link(nav,'Seaport',base+'/')
const fold=make(nav,'button','Hide')
const body=make(panel,'section')
fold.onclick=()=>{body.hidden=!body.hidden;fold.textContent=body.hidden?'Show':'Hide'}
const $=s=>document.querySelector(s)
let previous='',lastCard=''
function tick(){
 const h=new URLSearchParams(location.hash.slice(1)),id=h.get('room')
 const room=byId.get(id)
 if(!room||$('#loading.show')||!$('#roomName')?.textContent||h.has('hang')||h.has('page')){
 if(previous!=='wait')body.textContent='Enter the room on its original first page to play.'
 previous='wait'
 return
 }
 const pictures=[...document.querySelectorAll('#strip button img')]
 const targets=[...new Set([pictures[0],pictures[Math.floor(pictures.length/2)],pictures.at(-1)].filter(Boolean).map(img=>img.src))]
 const card=$('#detail.open img')
 const src=card?.src||''
 let found=(localStorage.getItem(key(id))||'').split('|').filter(x=>targets.includes(x))
 if(src&&src!==lastCard&&!done(id)){
 if(id==='honoraries'&&$('#dNum').textContent.startsWith('HONORARY'))localStorage.setItem(key(id),'done')
 else if(targets.includes(src)&&!found.includes(src)){
 found.push(src)
 localStorage.setItem(key(id),found.length===targets.length?'done':found.join('|'))
 }
 }
 lastCard=src
 const signature=[id,targets.join(),localStorage.getItem(key(id)),src].join(':')
 if(signature===previous)return
 previous=signature
 body.replaceChildren()
 make(body,'strong',order.get(id)+' / '+room.name)
 if(done(id)){
 make(body,'p','Stamped / '+count()+' of '+ids.length)
 const n=next(id)
 if(n)link(body,'Next / '+byId.get(n).name,url(n))
 else link(body,'City complete / See your stamps',base+'/levels')
 const replay=make(body,'button','Replay')
 replay.onclick=()=>{localStorage.removeItem(key(id));previous=''}
 }else if(id==='honoraries')make(body,'p','Open an honorary portrait.')
 else if(targets.length){
 make(body,'p',src&&!targets.includes(src)?'Keep looking. Match the portraits below.':'Open these works / '+found.length+' / '+targets.length)
 for(const target of targets){
 const img=make(body,'img')
 img.src=target
 img.alt='Find this work'
 if(found.includes(target))img.className='found'
 }
 }else make(body,'p','Waiting for the artwork wall')
}
setInterval(tick,300)
tick()
})()
