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
assert.equal(Object.keys(sources).length,295)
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
console.log('Verified 41 university settings, 57 program routes, 108 labs and 295 source records.')
