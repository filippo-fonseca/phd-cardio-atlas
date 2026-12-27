// Run from the project directory using node verify.mjs.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {Script} from 'node:vm'
const read=name=>readFileSync('dist/'+name,'utf8')
const {labs,progs,sources}=JSON.parse(read('data.json'))
const schools=JSON.parse(read('schools.json'))
const routes=Object.values(progs)
for(const file of ['app.js','icons.js'])new Script(read(file))
for(const path of ['index.html','style.css','mark.svg'])assert(read(path).length>0)
assert.equal(new Set(labs.map(l=>l.key)).size,108)
assert.equal(new Set(schools.map(s=>s.id)).size,41)
assert.equal(routes.length,57)
assert.equal(Object.keys(sources).length,330)
for(const s of schools){
 assert(routes.some(p=>p.school===s.school),s.school)
 assert(s.logos.length&&s.logos.every(logo=>logo.src.startsWith('data:image/')),s.school)
 assert(new URL(s.photo).protocol.startsWith('http'))
 if(existsSync('dist/campuses'))assert(existsSync('dist/campuses/'+s.id+'.webp'),s.id)
}
for(const p of routes){
 assert(schools.some(s=>s.school===p.school),p.id)
 assert(p.date&&p.process&&p.style&&p.program,p.id)
 assert(p.id==='MIT'||labs.some(l=>l.id===p.id),p.id)
}
for(const l of labs)assert(progs[l.id]&&l.lab&&l.pi&&l.aim&&l.ask&&l.field&&l.key,l.key)
for(const r of [...routes,...labs])for(const k of r.sources.split(' ')){
 assert(sources[k]?.title,k)
 assert(['https:','http:'].includes(new URL(sources[k].url).protocol),k)
}
assert.deepEqual([43,1,10].map(i=>labs[i-1].pi),['Xuanhe Zhao','Ellen Roche','Giovanni Traverso'])
console.log('Verified 41 university settings, 57 program routes, 108 labs and 330 source records.')

const {groups,retrieved}=JSON.parse(read('profiles.json'))
assert(Number.isFinite(Date.parse(retrieved)))
const people=Object.values(groups).flat()
assert.equal(new Set(people.map(p=>p.author)).size,people.length)
for(const lab of labs){
 if(lab.key==='PorterfieldgroupCO')continue
 assert.equal(groups[lab.key].map(p=>p.name).join(' and '),lab.pi)
}
for(const p of people){
 assert.match(p.author,/^A\d+$/)
 assert.equal(new URL(p.source).protocol,'https:')
 for(const value of [p.h,p.i10,p.works,p.citations])assert(Number.isInteger(value)&&value>=0,p.name)
 assert(p.h<=p.works&&p.i10<=p.works&&p.h**2<=p.citations,p.name)
 const image=readFileSync('dist/portraits/'+p.author+'.webp')
 assert.equal(image.toString('ascii',8,12),'WEBP',p.name)
}
console.log('Verified '+people.length+' individual portraits and OpenAlex records.')
new Script(read('home.js'))
const geo=JSON.parse(read('geo.json'))
assert.equal(new Set(geo.states.map(row=>row[0])).size,49)
for(const {id} of schools){
 const [x,y]=geo.points[id]
 assert(x>=0&&x<=975&&y>=0&&y<=620,id)
}
console.log('Verified all university markers.')

for(const s of schools)assert(['1','2','3'].includes(s.universityTier),s.id)
for(const l of labs){
 assert(['direct','prior','potential'].includes(l.cardio.type),l.pi)
 assert(l.cardio.note.length>25,l.pi)
 assert.equal(new URL(l.cardio.source).protocol,'https:',l.pi)
}
console.log('Verified university tiers and cardiovascular evidence fields.')
