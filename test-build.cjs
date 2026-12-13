const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('dist/'+f+'.html','utf8')
for(const f of ['Play/Pier-16','Play/City-Quiz','site/online/index','site/online/level','site/online/levels','site/online/quiz']){
 const html=read(f)
 assert(html.slice(0,1024).includes('charset'))
 for(const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
   if(!m[1].includes('json'))new vm.Script(m[2])
 }
}
const pier=read('Play/Pier-16')
assert(!pier.includes('<script src='))
const files=JSON.parse(pier.split('const embedded=')[1].split('</script>')[0])
assert.equal(Object.keys(files).filter(k=>k.endsWith('.glb')).length,16)
for(const [k,v] of Object.entries(files)){
 const bytes=Buffer.from(v.split(',')[1],'base64')
 assert(bytes.length>50,k)
 if(k.endsWith('.glb'))assert.equal(bytes.toString('ascii',0,4),'glTF')
}
const elements={}
function tag(){return {children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)},focus(){}}}
const document={createElement:tag,getElementById:id=>elements[id]??=tag()}
const scope=vm.createContext({document,localStorage:{}})
vm.runInContext(read('Play/City-Quiz').split('<script>')[1].split('</script>')[0],scope)
const names=vm.runInContext('new Map(rooms.map(r=>[r.img,r.name]))',scope)
assert.equal(names.size,183)
for(let i=0;i<10;i++){
 const buttons=elements.choices.children
 assert.equal(buttons.length,4)
 buttons.find(b=>b.textContent===names.get(elements.photo.src)).onclick()
 assert(buttons.every(b=>b.disabled))
 elements.next.onclick()
}
assert.equal(scope.localStorage.nyoBest,10)
console.log('Generated scripts, portable assets, quiz scoring and replay passed')
