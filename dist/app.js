const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const statuses=['To research','Verify route','Wait for review','Ready to contact','Contacted','Follow up','Meeting','Applying','Submitted','Pass']
const areas={Pumps:'Pumps & valves',Implants:'Bioelectronics',Wearables:'Wearable sensors',Signals:'Signals & control',Imaging:'Imaging & ultrasound',Delivery:'Therapeutic delivery',Chemistry:'Biochemical sensing',Robotics:'Medical robotics',Models:'Tissue & models'}
const titles={home:'Universities',explore:'Tree',routes:'Pathways',saved:'Saved',outreach:'Outreach',guide:'Guide'}
const universityTiers={'1':'Top targets','2':'Strong options','3':'Broader list'}
const cardioLabels={direct:'Cardio research',prior:'Prior cardio',potential:'Potential project'}
const cardioHelp={
 direct:'A lab profile or recent project explicitly addresses the heart, circulation or blood vessels.',
 prior:'Earlier cardiac or vascular work is documented. Check whether the group still pursues it.',
 potential:'The group has relevant methods. A cardiovascular thesis would need a new project or collaborator.'
}
let universityFilter='',cardioFilter=''
const schoolTier=s=>{
 const saved=get('uni-'+s.id).universityTier
 return Object.hasOwn(universityTiers,saved)?saved:s.universityTier
}
const tierChoices=()=>Object.fromEntries(Object.entries(universityTiers).map(([n,t])=>[n,'Tier '+n+' · '+t]))
const tags={A:'First look',B:'Strong alternative',C:'Related expertise'}
const short={HST:'HST / MEMP',MIT:'Mechanical Engineering',HVD:'Bioengineering',GTE:'Electrical & Computer Engineering',CU:'Biomedical Engineering',CB:'Biomedical Engineering',CE:'Electrical Engineering',CW:'Biomedical Engineering',SD:'NanoEngineering',BK:'EECS'}
const orgs=['mit','northwestern','gatech','stanford','cornell','columbia','jhu','utexas','bu','rice','washington','rochester','harvard','caltech','ucla','usc','umich','pitt','uci','umn']
let geo,faculty,S,L,P,src,A,school,view,mode='tree',since=0,active=null,scale=1,dx=0,dy=0,collapsed=false,expanded=new Set(),focusPath=null,topic='',tier='',sidebar='',sortAlpha=false,routeQuery='',outQuery='',outState='',g
let showSchools=false,prefs={},settings=window.workspace||{},db='cardio-atlas-2028-v1'
try{prefs=JSON.parse(localStorage.getItem(db))||{}}catch{}
const get=k=>prefs[k]||{}, status=l=>get(l.key).status||(l.id==='HST'?'Wait for review':'To research')
function set(k,it){prefs[k]={...get(k),...it};try{localStorage.setItem(db,JSON.stringify(prefs))}catch{toast('Storage unavailable. Export a backup before leaving.')}}
function toast(m){$('#toast').textContent=m;$('#toast').classList.add('on');clearTimeout(since);since=setTimeout(()=>$('#toast').classList.remove('on'),2400)}
const bt=(a,b,t='',c='')=>`<button data-a="${esc(a)}" class="${c}" ${t?'title="'+esc(t)+'" aria-label="'+esc(t)+'"':''}>${b}</button>`
const op=(v,s)=>Object.entries(v).map(([k,t])=>`<option value="${esc(k)}" ${s===k?'selected':''}>${esc(t)}</option>`).join('')
const count=(n,b)=>n+' '+b+(n==1?'':'s')
const fld=l=>'<span class="tile '+l.field+'">'+icon(l.field,20)+'</span>'
const logos=s=>'<span class="logos ring tier'+schoolTier(s)+'" title="Tier '+schoolTier(s)+' · '+universityTiers[schoolTier(s)]+'">'+s.logos.map(o=>'<img alt="" src="'+o.src+'">').join('')+'</span>'
const image=s=>'<img class="photo" alt="'+esc(s.school)+' campus" src="'+(settings.guide?'campuses/'+s.id+'.webp':esc(s.photo))+'" referrerpolicy="no-referrer">'
document.addEventListener('error',ev=>{let img=ev.target;if(img.tagName!='IMG')return;if(img.dataset.remote){img.src=img.dataset.remote;delete img.dataset.remote}else if(img.classList.contains('photo'))img.replaceWith(Object.assign(document.createElement('div'),{className:'photo'}));else img.style.visibility='hidden'},true)
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const match=(q,...args)=>norm(q).trim().split(/\s+/).every(w=>norm(args.join(' ')).includes(w))
const pathName=p=>short[p.id]||p.program
const labs=p=>p.id==='MIT'?[43,1,10].map(i=>L[i-1]):L.filter(l=>l.id===p.id)
const paths=s=>A.filter(p=>s.school===p.school)
const allLabs=s=>L.filter(l=>P[l.id].school===s.school)
const owner=p=>S.find(s=>s.school===p.school)
const links=v=>v.split(' ').map(k=>src[k]).map(s=>`<a class="ref" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} <small>${esc(new URL(s.url).hostname)}</small></a>`).join('')
const mark=k=>bt('save:'+k,icon('saved',18),get(k).saved?'Remove from saved':'Save','save '+(get(k).saved?'chosen':''))
const label=(name,value)=>'<div class="pair"><small>'+name+'</small><strong>'+esc(value)+'</strong></div>'
const fitSchool=s=>!universityFilter||schoolTier(s)===universityFilter
const fitLab=l=>(!tier||tier===l.tier)&&(!topic||topic===l.field)&&(!cardioFilter||l.cardio.type===cardioFilter)
const filteredPath=p=>labs(p).some(fitLab)
const hasFilters=()=>!!(tier||topic||cardioFilter||universityFilter)
function clearLabFilters(){tier=topic=cardioFilter=''}
function allowSelection(s,items){
 if(!fitSchool(s))universityFilter=''
 if(!items.some(fitLab))clearLabFilters()
}
function cardioBadge(l){
 const type=l.cardio.type
 return `<span class="cvTag ${type}" title="${esc(l.cardio.note)}">${cardioLabels[type]}</span>`
}
function evidence(l){
 const c=l.cardio
 return `<div class="evidence ${c.type}">${cardioBadge(l)}<p>${esc(c.note)}</p>
 <a href="${esc(c.source)}" target="_blank" rel="noopener">${c.type==='potential'?'Research behind this idea':'View research evidence'} ↗</a></div>`
}
function editTiers(){
 const row=s=>`<label class="tierRow">${logos(s)}<strong>${esc(s.school)}</strong>
 <select data-school="${s.id}" aria-label="${esc(s.school)} tier">${op({'1':'Tier 1','2':'Tier 2','3':'Tier 3'},schoolTier(s))}</select></label>`
 panel('University tiers',`<h2>My university priorities</h2>
 <p>These starting tiers reflect your school preferences. Lab fit is rated separately. Changes are saved in this browser and included in your backup.</p>
 <div class="tierKey">${Object.entries(universityTiers).map(([n,t])=>`<small class="tier${n}"><i></i>Tier ${n} · ${t}</small>`).join('')}</div>
 ${[...S].sort((a,b)=>a.school.localeCompare(b.school)).map(row).join('')}${bt('close','Done','','btn primary')}`)
}

function result(l,q){return match(q,l.pi,l.lab,l.focus||"",l.cardio.note,P[l.id].school,l.ask,l.aim,areas[l.field],l.mail,get(l.key).notes)}
function pathFor(l){return [P[l.id],...(labs(P.MIT).includes(l)?[P.MIT]:[])]}
function portrait(person){
 return `<img class="portrait" src="portraits/${person.author}.webp" alt="${esc(person.name)}">`
}
function faces(l){
 const people=faculty.groups[l.key]
 return people?'<span class="faces">'+people.map(portrait).join('')+'</span>':fld(l)
}
function metrics(l){
 const people=faculty.groups[l.key]
 if(!people)return '<p class="notice">This listing identifies a laboratory only. Confirm the current faculty lead before using individual metrics.</p>'
 return people.map(person=>`<section class="stats">
 ${people.length>1?'<strong>'+esc(person.name)+'</strong>':''}
 <div class="values">${[['h-index',person.h],['Citations',person.citations],['Works',person.works],['i10-index',person.i10]].map(([k,v])=>'<div><b>'+v.toLocaleString('en-US')+'</b><small>'+k+'</small></div>').join('')}</div>
 <small><a href="https://openalex.org/${person.author}" target="_blank" rel="noopener">OpenAlex ↗</a> · ${esc(faculty.retrieved)} · <a target="_blank" rel="noopener" href="${esc(person.source)}">Photo source ↗</a></small>
 </section>`).join('')
}
function pick(l,p=l.id,tree=false){return `<div class="labcard card ${tree?'node':''}">${bt('lab:'+l.key+':'+p,faces(l)+'<span class="name"><strong>'+esc(l.pi)+'</strong><small class="labname" title="'+esc(l.lab)+'">'+esc(l.lab)+'</small><small class="byline">'+(tree?'':esc(P[l.id].school)+' · '+esc(areas[l.field])+' · ')+cardioBadge(l)+(faculty.groups[l.key]?.length===1?' · h-index '+faculty.groups[l.key][0].h:'')+'</small></span>','','fill')}${mark(l.key)}</div>`}
function pitem(p){return `<div class="card row">${bt('route:'+p.id,logos(owner(p))+'<span class="name"><strong>'+esc(p.school)+'</strong><small>'+esc(p.program)+'</small></span><span class="due">'+esc(p.date)+'</span>'+icon('more',16),'','fill')}${mark(p.id)}</div>`}
function go(v,id){let hash=v==='home'?'#home':'#'+v+'/'+(id||school.id);if(location.hash===hash)draw();else location.hash=hash}
function draw(){
 mapObserver?.disconnect()
 $('#app').onclick=null
 const previous=school, prev=focusPath, before=treePositions()
 const [section,id,fid]=location.hash.slice(1).split('/')
 view=Object.hasOwn(titles,section)?section:'home'
 school=S.find(s=>s.id===id)||school||S[0]
 focusPath=paths(school).find(q=>q.id===fid)
 if(view==='explore'&&!fitSchool(school))universityFilter=''
 closeAll()
 $('#nav').innerHTML=Object.entries(titles).map(([v,n])=>bt('go:'+v,icon(v,18)+'<span>'+n+'</span>',n,v===view?'selected':'')).join('')
 $('#app').className=view; $('#app').scrollTop=0
 document.title=(view==='explore'?[focusPath?.program,school.school].filter(Boolean).join(' · '):titles[view])+' · cardiomatskoOS'
 if(prev!==focusPath)showSchools=false
 if(view==='home')home()
 else if(view==='explore'){
   explore()
   if(before.size&&previous===school&&prev!==focusPath)branchMotion(before)
 }else if(view==='guide')guide();else directoryPage()
}
// Match the same school and program nodes across the two tree layouts.
function treePositions(){
 const positions=new Map()
 for(const el of $$('.board .campusParent,.board .root,.board [data-a^="focus:"]')){
   const key=el.classList.contains('currentPath')?focusPath.id:el.dataset.a?.startsWith('focus:')?el.dataset.a.slice(6):'university'
   positions.set(key,{el,box:el.getBoundingClientRect()})
 }
 return positions
}
function branchMotion(before){
 if(!$('.board')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const timing={duration:450,easing:'cubic-bezier(.2,.8,.2,1)'}
 const moved=new Set()
 for(const [key,{el,box}] of treePositions()){
   const start=before.get(key)?.box
   if(!start||!box.width||!start.width)continue
   const ratio=box.width/el.offsetWidth
   const x=(start.x-box.x+(start.width-box.width)/2)/ratio
   const y=(start.y-box.y+(start.height-box.height)/2)/ratio
   const size=Math.max(.65,Math.min(1.38,start.width/box.width))
   el.animate([{transform:`translate(${x}px,${y}px) scale(${size})`,opacity:.7},{transform:'none',opacity:1}],timing)
   moved.add(el)
 }
 for(const el of $$('.board .groups .node,.board .morelabs')){
   if(moved.has(el))continue
   const leaf=el.closest('.leaves')
   el.animate([{opacity:0,transform:'translateX(-32px) scale(.94)'},{opacity:1,transform:'none'}],
    {...timing,delay:leaf?225+Math.min(5,[...leaf.children].indexOf(el))*42:95,fill:'backwards'})
 }
 for(const path of $$('.wires path')){
   const n=path.getTotalLength()
   path.animate([{strokeDasharray:n,strokeDashoffset:n},{strokeDasharray:n,strokeDashoffset:0}],{...timing,delay:145,fill:'backwards'})
 }
}
function explore(){
 $('#app').innerHTML=`<aside><div class="sidetitle">Universities <span>41</span>${bt('fold',icon('close'),'Close sidebar','mobile')}</div><div class="sidetools"><label class="finder">${icon('search',17)}<input id="sch" placeholder="Find a university" aria-label="Find a university" value="${esc(sidebar)}"></label>${bt('filter',icon('filter'),'Filter and sort','sq '+(hasFilters()||sortAlpha?'tinted':''))}</div>
 <div id="schools"></div><div class="sidefoot">${icon('calendar')}<div>Fall 2028<small>Application cycle</small></div></div></aside>
 <section id="workspace"><div class="toolbar">${bt('fold',icon('fold',19),'Toggle universities','sq plain')}<div class="crumb">${bt('go:home','Universities','Open university map')} ${icon('more',14)} ${focusPath?bt('uni:'+school.id,esc(school.school),'Return to university','parent')+icon('more',14)+'<b>'+esc(pathName(focusPath))+'</b>':'<b>'+esc(school.school)+'</b>'}</div>
 <div class="modes">${bt('mode:tree',icon('explore',16)+'<span>Tree</span>','Tree view',mode==='tree'?'on':'')}${bt('mode:list',icon('list',16)+'<span>List</span>','List view',mode==='list'?'on':'')}</div></div>
 ${focusPath?`<div class="focusHead">${bt('uni:'+school.id,icon('back',16)+esc(school.school),'Back to '+school.school,'btn')}<div><small>Application pathway</small><h1>${esc(focusPath.program)}</h1></div>${bt('program:'+focusPath.id+':0','Application '+icon('more',16),'Open application details','btn primary')}</div>`:''}
 <div id="view"></div></section>`
 $('#app').classList.toggle('inside',!!focusPath);$('#app').classList.toggle('folded',focusPath?!showSchools:collapsed);schools();let v=$('#schools .active');if(v)v.scrollIntoView({block:'nearest'});$('#sch').oninput=e=>{sidebar=e.target.value;schools()};renderMap()
}
function schools(){
 const list=S.filter(s=>fitSchool(s)&&match(sidebar,s.school,s.city,s.name,s.id)&&allLabs(s).some(fitLab))
 $('.sidetitle span').textContent=list.length
 if(sortAlpha)list.sort((a,b)=>a.school.localeCompare(b.school))
 $('#schools').innerHTML=(hasFilters()?bt('reset','Clear filters '+icon('close',15),'','clear'):'')+(list.map(s=>bt('uni:'+s.id,logos(s)+'<span>'+esc(s.school)+'</span><span class="number">'+allLabs(s).filter(fitLab).length+'</span>','',s===school?'school active':'school')).join('')||'<p class="empty">No matching universities.</p>')
}
function renderMap(){
 let box=$('#view');if(!box)return
 let pp=(focusPath?[focusPath]:paths(school)).map(p=>({p,ll:labs(p).filter(fitLab)})).filter(b=>b.ll.length)
 if(!pp.length){box.innerHTML='<div class="empty">No labs match here. '+bt('reset','Clear filters','','text')+'</div>';return}
 const n=focusPath?pp[0].ll.length:allLabs(school).filter(fitLab).length
 let root=focusPath?'':`<div class="card root node">${bt('uniInfo',image(school)+'<div class="rootbody">'+logos(school)+'<strong>'+esc(school.name)+'</strong><small>'+(icon('pin',14)+esc(school.city))+'</small><div class="rootstats">'+(count(pp.length,'pathway')+'<i></i>'+count(n,'lab'))+'</div></div>','University overview','rootbutton')}${mark('uni-'+school.id)}</div>`
 if(focusPath){
 const siblings=paths(school).filter(p=>p!==focusPath&&filteredPath(p))
 root=`<div class="lineage"><div class="context">${bt('uni:'+school.id,logos(school)+'<strong>'+esc(school.school)+'</strong><small>'+icon('back',14)+' All pathways</small>','','campusParent card')}
 ${siblings.map(p=>bt('focus:'+p.id,icon('cap',16)+esc(pathName(p)),'Switch to '+p.program,'sibling card')).join('')}</div>
 <div class="card root node currentPath"><div class="routecap">${icon('cap',16)} Pathway</div>${mark(focusPath.id)}
 ${bt('program:'+focusPath.id+':0','<strong>'+esc(pathName(focusPath))+'</strong><small>'+esc(school.school)+' · '+count(n,'lab')+'</small>','','rootbutton')}</div></div>`
 }
 let mobile=box.clientWidth<(focusPath?795:740)
 if(mode==='list'){box.innerHTML='<section class="listview">'+(focusPath?'':'<h1>'+esc(school.name)+'</h1>')+pp.map(({p,ll})=>'<div class="section">'+pitem(p)+ll.map(l=>pick(l,p.id)).join('')+'</div>').join('')+'</section>';return}
 let groups=pp.map(({p,ll},i)=>{
 const limit=focusPath?(mobile?5:Math.max(2,Math.min(5,Math.floor((box.clientHeight-235)/87)))):pp.length>2?3:4, size=expanded.has(p.id)?ll.length:Math.min(limit,ll.length)
 const linked=ll.slice(0,size).map(l=>pick(l,p.id,true))
 if(ll.length>limit)linked.push(bt('expand:'+p.id,icon(size===ll.length?'minus':'plus',15)+(size===ll.length?'Show fewer labs':count(ll.length-size,'more lab')),'','morelabs'))
 let txt=p.id==='MIT'?'SM first, then PhD':p.id==='HST'?'Medical Engineering and Medical Physics':p.id==='GT'?'Joint PhD with Emory':p.style
 if(focusPath){
 const group=(i,cap,title,info,footer,children)=>'<div class="branch b'+i+'">'+bt('program:'+p.id+':'+i,'<div class="routecap">'+icon(i?'lab':'cap')+cap+'</div><strong>'+title+'</strong><small>'+esc(info)+'</small><div class="rf">'+footer+icon('more',15)+'</div>','','node card route')+'<div class="leaves">'+children+'</div></div>'
 const steps=[['routes','How to apply',p.style,''],['guide','Official sources',count(p.sources.split(' ').length,'reference'),'sources'],['calendar','Checklist & dates',get(p.id).deadline||'Prior cycle / target · '+p.date,'checklist']]
 return group(0,'Admissions','Application',p.program,'View instructions',steps.map(([ico,title,info,dest])=>bt('step:'+p.id+':'+dest,'<span class="tile">'+icon(ico,20)+'</span><span class="name"><strong>'+title+'</strong><small>'+esc(info)+'</small></span>','','labcard node card fill')).join(''))+group(1,'Research','Labs & faculty',p.id==='MIT'?'Confirm SM supervision separately':'Explore projects and advisor fit',count(ll.length,'lab'),linked.join(''))
 }
 let r=bt('focus:'+p.id,'<div class="routecap">'+icon('cap',18)+(p.id==='MIT'?'SM / PhD':p.id==='CB'||p.id==='CE'?'MS / PhD':'PhD')+'</div><strong>'+esc(pathName(p))+'</strong><small>'+esc(txt)+'</small><div class="rf">'+count(ll.length,p.id==='MIT'?'shared lab':'lab')+icon('more',15)+'</div>','','node card route')
 return '<div class="branch b'+i+'">'+r+'<div class="leaves">'+linked.join('')+'</div></div>'
 }).join('')
 box.innerHTML=`<div class="map ${mobile?'vertical':''}" id="map"><div class="board"><svg class="wires" aria-hidden="true"></svg>${root}<div class="groups">${groups}</div></div></div>
 <div class="controls">${bt('zoom:-1',icon('minus'),'Zoom out')}${bt('fit','100%','Fit tree','zoomval')}${bt('zoom:1',icon('plus'),'Zoom in')}<i></i>${bt('fit',icon('fit',17),'Fit to view')}</div><div class="legend">${icon('info',15)} Select a node to explore</div>`
 const map=$('#map'),board=$('.board')
 if(!mobile)board.style.setProperty('--gap',Math.max(52,Math.min(190,(box.clientWidth-(focusPath?885:756))/2))+'px')
 function wires(){
 const svg=$('.wires');svg.innerHTML='';const bounds=board.getBoundingClientRect()
 function wire(from,to,color){
 let a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),x=a.right-bounds.x,y=a.y+a.height/2-bounds.y,u=b.left-bounds.x,v=b.y+b.height/2-bounds.y
 let curve=`M${x},${y} C${x+(u-x)*.52},${y} ${u-(u-x)*.52},${v} ${u},${v}`
 svg.innerHTML+=`<path fill="none" stroke="${color}" stroke-width="1.7" d="${curve}"/><circle cx="${x}" cy="${y}" r="3.8" fill="white" stroke="${color}" stroke-width="2"/><circle cx="${u}" cy="${v}" r="3" fill="${color}"/>`
 }
 $$('.branch').forEach((b,i)=>{let route=b.querySelector('.route'),c=['#8daefb','#ad97eb','#66bfb3','#ecae7e'][i];wire($('.root'),route,c);[...b.querySelector('.leaves').children].forEach(l=>wire(route,l,c))})
 }
 if(mobile)return
 wires();g={map,board};fit()
 let start=null
 map.onpointerdown=ev=>{if(ev.target.closest('button')||ev.button!==0)return;start=[ev.clientX-dx,ev.clientY-dy];map.setPointerCapture(ev.pointerId);map.classList.add('moving')}
 map.onpointermove=ev=>{if(!start)return;dx=ev.clientX-start[0];dy=ev.clientY-start[1];position()}
 map.onpointerup=map.onpointercancel=()=>{start=null;map.classList.remove('moving')}
 map.onwheel=ev=>{ev.preventDefault();if(ev.ctrlKey||ev.metaKey)zoom(-Math.sign(ev.deltaY),ev.clientX-map.getBoundingClientRect().left,ev.clientY-map.getBoundingClientRect().top);else{dy-=ev.deltaY;dx-=ev.deltaX;position()}}
}
function position(){
 const {map,board}=g
 dx=Math.min(map.clientWidth-110,Math.max(110-board.offsetWidth*scale,dx))
 dy=Math.min(map.clientHeight-90,Math.max(90-board.offsetHeight*scale,dy))
 board.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';$('.zoomval').textContent=Math.round(scale*100)+'%'
}
function fit(){
 const {map,board}=g;scale=Math.max(.76,Math.min(1.12,(map.clientWidth-65)/board.offsetWidth,(map.clientHeight-96)/board.offsetHeight))
 dx=(map.clientWidth-board.offsetWidth*scale)/2;dy=Math.max(26,(map.clientHeight-board.offsetHeight*scale)/2-12);position()
}
function zoom(dir,x=g.map.clientWidth/2,y=g.map.clientHeight/2){
 let old=scale;scale=Math.min(1.85,Math.max(.4,scale+dir*.1));dx=x-(x-dx)*scale/old;dy=y-(y-dy)*scale/old;position()
}
function closeAll(){for(let d of $$('dialog'))d.close();active=null}
function panel(title,body,back=''){
 const d=$('#drawer');d.innerHTML='<div class="dtop">'+(back?bt(back,icon('back'),'Previous level','sq plain'):'')+'<b>'+esc(title)+'</b>'+bt('close',icon('close',21),'Close','sq plain')+'</div><div class="detail">'+body+'</div>'
 if(!d.open)d.showModal();d.scrollTop=0
}
const tabs=(names,current,action)=>'<div class="tabs">'+names.map((n,i)=>bt(action+i,n,'',current==i?'sel':'')).join('')+'</div>'
function overview(){
 panel('University',image(school)+'<h2>'+esc(school.name)+'</h2><p>'+esc(school.city)+' · '+count(allLabs(school).filter(fitLab).length,'lab')+'</p><h3>Application pathways</h3>'+paths(school).filter(filteredPath).map(pitem).join('')+'<h3>Labs & faculty</h3>'+allLabs(school).filter(fitLab).map(l=>pick(l)).join('')+'<h3>Campus imagery</h3>'+[school.photo,...school.logos.map(l=>l.url)].map(u=>'<a class="ref" target="_blank" rel="noopener" href="'+esc(u)+'">'+esc(new URL(u).hostname)+'</a>').join(''))
}
function apply(p){
 const tasks=['Confirm the 2028 deadline and program rules','Check advisor eligibility and funding','Prepare CV and research statement','Confirm letters and transcript requirements','Review test rules and any exemptions','Submit and check the application portal'],key=p.id
 return `<div class="pairs">${label('Prior cycle / target',p.date)}${label('Mentor selection',p.style)}</div><h3>How to apply</h3><p>${esc(p.process)}</p>
 ${p.id==='HST'?'<p class="notice">Wait until application review before contacting professors about admission. The previous MEMP instructions recommended 800–1,200 words for the objectives statement, 400–800 for the personal statement and 3–5 letters. GRE and MCAT scores were excluded.</p>':''}
 ${p.id==='SE'||p.id==='SB'?'<p class="notice">Check the advising department before committing. Stanford generally permits only one graduate application per year.</p>':''}
 <h3 id="sources">Official instructions</h3>${links(p.sources)}
 <h3 id="checklist">Fall 2028 checklist</h3><p class="muted">Personal planning tasks. Recheck dates and requirements for your cycle.</p>
 ${tasks.map((t,i)=>'<label class="task"><input type="checkbox" data-key="'+key+'" data-prop="task'+i+'" '+(get(key)['task'+i]?'checked':'')+'>'+t+'</label>').join('')}
 <label class="field">Verified deadline<input type="date" value="${esc(get(key).deadline)}" data-key="${key}" data-prop="deadline"></label>${notes(key,'Program notes')}`
}
function route(id,tab=0){
 let p=P[id],s=owner(p),ll=view==='explore'&&s===school&&filteredPath(p)?labs(p).filter(fitLab):labs(p);active={p:id}
 const x=paths(s).filter(q=>q.id!==id&&(view!=='explore'||filteredPath(q)))
 panel('Application pathway',`<div class="titleline">${logos(s)}${esc(s.school)}${mark(p.id)}</div><h2>${esc(p.program)}</h2>
 ${tabs(['Application','Labs ('+ll.length+')'],tab,'program:'+p.id+':')}
 ${tab==0?apply(p):'<div class="branchlist">'+ll.map(l=>pick(l,id)).join('')+'</div>'+(id==='MIT'?'<p>These groups also appear under HST. Confirm availability through MechE separately.</p>':'')+(x.length?'<h3>Other pathways</h3>'+x.map(pitem).join(''):'')}`,view==='explore'&&s===school?(focusPath?'close':'uniInfo'):'')
}
const notes=(key,name)=>'<label class="field">'+name+'<textarea data-key="'+key+'" data-prop="notes" rows="4" placeholder="Notes, papers and next steps…">'+esc(get(key).notes)+'</textarea></label>'
function lab(key,id,tab=0){
 let l=L.find(x=>x.key===key),p=P[id]||P[l.id],s=owner(p),t=get(key),pathsList=pathFor(l)
 active={l:key,p:p.id}
 let reach=l.id==='HST'?'<p class="notice">HST asks applicants to wait until after review for admissions outreach. Continue any ongoing research communication separately.</p>':l.mail?'<a class="ref" href="mailto:'+esc(l.mail)+'">'+esc(l.mail)+'</a>':'<p>Use the group’s official research page for current contact details.</p>'
 let draft='Dear '+(l.pi==='Porterfield group'?'Porterfield team':'Professor '+l.pi.split(' and ')[0].split(' ').pop())+',\n\n'+(settings.intro||'I am preparing to apply for doctoral study in fall 2028. I am interested in cardiovascular devices and clinical translation.')+'\n\nI have been reading about your work in '+areas[l.field].toLowerCase()+'. '+(l.ask.includes('?')?l.ask.split('?')[0]:'Are there plans for a follow-up to this project in 2028')+'?\n\nDo you expect to advise new doctoral students in fall 2028, and is '+p.program+' the right pathway for this work?\n\nBest,\n'+(settings.fullName||'[Name]')
 let body=[
 metrics(l)+evidence(l)+'<h3>Research & fit</h3><p>'+esc(l.aim)+'</p><div class="box"><b>Question to explore</b><p>'+esc(l.ask)+'</p></div><h3>Application pathways</h3>'+pathsList.map(pitem).join('')+'<h3>Contact</h3>'+reach+'<h3>Research sources</h3>'+links(l.sources),
 (pathsList.length>1?'<div class="switch">'+pathsList.map(q=>bt('lab:'+key+':'+q.id+':1',pathName(q),'',p===q?'sel':'')).join('')+'</div>':'')+'<h3>'+esc(p.program)+'</h3>'+apply(p),
 reach+'<label class="field">Outreach status<select data-key="'+key+'" data-prop="status">'+op(Object.fromEntries(statuses.map(z=>[z,z])),status(l))+'</select></label><label class="field">Follow-up date<input type="date" value="'+esc(t.follow)+'" data-key="'+key+'" data-prop="follow"></label>'+notes(key,'Lab notes')+(l.id==='HST'?'':'<h3>Email draft</h3><p class="muted">Personalize this with a recent paper and verify the recipient. No email is sent from this app.</p><textarea class="draft" rows="10" data-key="'+key+'" data-prop="draft">'+esc(t.draft??draft)+'</textarea>'+bt('copy',icon('copy',16)+'Copy draft','','btn'))][tab]
 panel('Research group',`<div class="titleline">${logos(s)}${esc(l.pi==='Pierre Dupont'?'Boston Children’s / Harvard':s.school)}${mark(key)}</div><div class="bio">${faces(l)}<div><h2>${esc(l.pi)}</h2><p class="sub">${esc(l.lab)}</p></div></div><div class="badges"><span>${tags[l.tier]}</span><span>${esc(l.flag)}</span></div>${tabs(['Research','Application','Outreach'],tab,'lab:'+key+':'+p.id+':')}${body}`,'program:'+p.id+':1')
}
function search(){
 const m=$('#search')
 m.innerHTML='<div class="searchtop">'+icon('search',21)+'<input id="q" placeholder="Find a university, program, lab or PI" aria-label="Search directory">'+bt('close',icon('close'),'Close','sq plain')+'</div><div id="results"></div>'
 m.showModal();let q=$('#q');q.focus()
 function results(){
 let f=q.value,unis=S.filter(s=>match(f,s.name,s.school,s.city,s.id)),rs=A.filter(p=>match(f,p.program,p.school,p.id)),ls=L.filter(l=>result(l,f))
 $('#results').innerHTML=(unis.length?'<h3>Universities · '+unis.length+'</h3>'+unis.map(s=>bt('uni:'+s.id,logos(s)+esc(s.school)+'<small>'+count(allLabs(s).length,'lab')+'</small>','','res')).join(''):'')+((ls.length?'<h3>Labs · '+ls.length+'</h3>'+ls.map(l=>pick(l)).join(''):'')+(rs.length?'<h3>Pathways · '+rs.length+'</h3>'+rs.map(pitem).join(''):''))||'<p class="empty">No matches. Try a broader search.</p>'
 }
 q.oninput=results;results()
}
function filters(){panel('University filters','<label class="field">University tier<select id="schoolTier">'+op({'':'All university tiers',...tierChoices()},universityFilter)+'</select></label><label class="field">Cardiovascular work<select id="cardioType">'+op({'':'All labs',...cardioLabels},cardioFilter)+'</select></label><label class="field">Research area<select id="area">'+op({'':'All areas',...areas},topic)+'</select></label><label class="field">Lab priority<select id="tier">'+op({'':'All priorities',...tags},tier)+'</select></label><label class="task"><input type="checkbox" id="alpha" '+(sortAlpha?'checked':'')+'> Alphabetical order</label><div class="actions">'+bt('applyfilter','Apply filters','','btn primary')+bt('reset','Reset','','btn')+'</div><p>Fit reflects research interests, not admission chances. Admission through any individual group depends on funding and eligibility.</p>')}
function directoryPage(){
 let flag=view==='routes',other=view==='outreach'
 $('#app').innerHTML=`<section class="page"><h1>${titles[view]}</h1><p>${flag?'57 application routes. Dates are from earlier cycles or are planning targets. Confirm fall 2028 requirements with each department.':other?'Track faculty conversations and next steps. Notes are stored in this browser.':'Your bookmarked universities, programs and labs.'}</p>
 ${view==='saved'?'':`<div class="tools"><label class="finder">${icon('search')}<input id="query" placeholder="Search ${flag?'pathways':'labs or people'}" value="${esc(flag?routeQuery:outQuery)}"></label>
 ${other?'<select id="state">'+op({'':'All statuses','Saved':'Saved labs',...Object.fromEntries(statuses.map(z=>[z,z]))},outState)+'</select>':''}
 ${bt('export', 'Export CSV','','btn')}</div>`}<div id="rows"></div></section>`
 if($('#query'))$('#query').oninput=e=>{if(flag)routeQuery=e.target.value;else outQuery=e.target.value;rows()}
 if(other)$('#state').onchange=e=>{outState=e.target.value;rows()};rows()
}
const filtered=()=>L.filter(l=>result(l,outQuery)&&(!outState||(outState==='Saved'?get(l.key).saved:status(l)===outState))).sort((a,b)=>(get(a.key).follow||'z').localeCompare(get(b.key).follow||'z'))
const rp=()=>A.filter(p=>match(routeQuery,p.program,p.id,p.school,p.date,p.style,labs(p).map(l=>l.pi).join(' ')))
function rows(){
 if(!$('#rows'))return
 let content=''
 if(view==='routes')content=rp().map(p=>'<div class="card tableRow">'+bt('route:'+p.id,logos(owner(p))+'<span class="name"><b>'+esc(p.school)+'</b><small>'+esc(p.program)+'</small></span><span class="info">'+esc(p.style)+'</span><span class="due">'+esc(get(p.id).deadline||p.date)+'</span>','','fill')+mark(p.id)+'</div>').join('')
 if(view==='outreach')content=filtered().map(l=>'<div class="card tableRow">'+bt('lab:'+l.key+':'+l.id+':2',faces(l)+'<span class="name"><b>'+esc(l.pi)+'</b><small>'+cardioBadge(l)+' · '+esc(l.lab)+' · '+esc(P[l.id].school)+'</small></span><span class="info">'+esc(status(l))+'</span><span class="due">'+esc(get(l.key).follow||'')+'</span>','','fill')+mark(l.key)+'</div>').join('')
 if(view==='saved')content=S.filter(s=>get('uni-'+s.id).saved).map(s=>'<div class="card tableRow">'+bt('uni:'+s.id,logos(s)+esc(s.school),'','fill')+mark('uni-'+s.id)+'</div>').join('')+A.filter(p=>get(p.id).saved).map(pitem).join('')+L.filter(l=>get(l.key).saved).map(l=>pick(l)).join('')
 $('#rows').innerHTML=content||'<p class="empty">'+(view==='saved'?'Use the bookmark on a university, pathway or lab to save it here.':'No results for these filters.')+'</p>'
}
function guide(){
 const order=['HST','NW','GT','SE','CU','CB','JP','TX','BU','RI','UW','RO']
 $('#app').innerHTML='<section class="page guidepage"><h1>Application guide</h1><p>Fall 2028 entry · Research compiled December 26, 2026</p>'+(settings.guide?'<a class="btn primary" target="_blank" href="'+settings.guide+'">Open full 42-page guide</a>':'')+
 '<h2>Where to start</h2><p>MIT brings together cardiac mechanics, surgical robotics and autonomous treatment. Northwestern connects rhythm therapy, device electronics and biochemical sensing. Boston University is especially relevant for soft robots that operate on a beating heart.</p><p>'+esc(settings.goal||'Investigate these 12 program settings first. Confirm each faculty member’s advising route and availability before deciding where to apply.')+'</p>'+order.map(k=>pitem(P[k])).join('')+
 '<h2>Application timeline</h2>'+[['January–April 2027','Read recent papers from your strongest matches. Record one research question and the experiment you would propose.'],['May–August','Write a short CV and one-page research summary. Ask three mentors to write detailed recommendations.'],['August–October','Recheck eligibility, deadlines and outreach policies. Contact relevant labs where welcome. HST asks you to wait until after application review.'],['November–December','Aim to prepare early applications by November 15. Verify transcripts, recommendations and test exemptions.'],['Early 2028','Compare supervision, funding guarantees, clinical access, summer support and options if you switch labs.']].map(([t,v])=>'<div class="box"><b>'+t+'</b><p>'+v+'</p></div>').join('')+
 '<h2>Cardiovascular work</h2>'+Object.entries(cardioLabels).map(([key,name])=>'<p><b>'+name+'</b> · '+cardioHelp[key]+'</p>').join('')+'<p>Direct work includes cardiovascular collaborations and vascular research. Check whether a project has funding and a supervisor for your application cycle. A potential project is a suggestion based on the cited methods.</p><h2>Reading faculty profiles</h2><p>Labs include cardiac research and transferable methods such as surgical robotics and closed-loop control. Ask whether a cardiac project has clinical support. Group labels may describe a project or research focus when a formal lab name is unavailable.</p><p>OpenAlex metrics refer to individual authors across their careers. An h-index of 20 means at least 20 works have 20 or more citations each. The i10-index counts works with at least 10 citations. Coverage, name ambiguity and career length affect these numbers. Follow each author link to check the underlying record.</p><h2>What the map covers</h2><p>108 research groups across 41 university settings. The 57 routes include alternative departments and an SM-first path. Joint programs count as one setting. Shared labs can appear more than once. Priorities are recommendations. Clinical teams may need a co-advisor. Historical projects do not guarantee new positions.</p></section>'
}
function download(name,data,type){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function exportCSV(){
 const stats=l=>{
   const people=faculty.groups[l.key]||[]
   const column=fn=>people.map(p=>people.length>1?p.name+' '+fn(p):fn(p)).join(' | ')
   return [column(p=>p.h),column(p=>p.citations),column(p=>p.works),column(p=>p.i10),column(p=>'https://openalex.org/'+p.author),people.length?faculty.retrieved:'']
 }
 let records=view==='routes'?[['University','Program','Prior date','Verified deadline','Mentoring','Steps','Notes','Sources'],...rp().map(p=>[p.school,p.program,p.date,get(p.id).deadline,p.style,p.process,get(p.id).notes,p.sources.split(' ').map(k=>src[k].url).join(' | ')])]:[['University','PI','Lab','Cardiovascular work','Rationale','Evidence','University tier','h-index','Citations','Works','i10-index','OpenAlex','Retrieved','Area','Pathways','Research','Question','Contact','Mentoring','Status','Follow-up','Notes','Saved','Sources'],...filtered().map(l=>[P[l.id].school,l.pi,l.lab,cardioLabels[l.cardio.type],l.cardio.note,l.cardio.source,schoolTier(owner(P[l.id])),...stats(l),areas[l.field],pathFor(l).map(p=>p.program).join(' | '),l.aim,l.ask,l.mail,l.flag,status(l),get(l.key).follow,get(l.key).notes,get(l.key).saved,l.sources.split(' ').map(k=>src[k].url).join(' | ')])]
 download('cardiomatskoOS-'+view+'.csv','\uFEFF'+records.map(row=>row.map(v=>'"'+String(v??'').replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')
}
function account(){panel('Workspace','<h2>Fall 2028</h2><p>41 university settings · 57 pathways · 108 groups</p><p>Bookmarks, progress, dates and outreach notes are saved only in this browser. Export a backup to move them between devices.</p>'+bt('backup','Download backup','','btn primary')+'<label class="field">Restore from backup<input type="file" id="restore" accept=".json"></label><p>Restoring merges records and replaces matching entries. Save a backup first.</p>')}
document.addEventListener('input',e=>{let el=e.target,{key,prop}=el.dataset;if(!key)return;set(key,{[prop]:el.type==='checkbox'?el.checked:el.value});rows()})
document.addEventListener('change',async e=>{
 if(e.target.dataset.school){
   const s=S.find(u=>u.id===e.target.dataset.school)
   set('uni-'+s.id,{universityTier:e.target.value})
   e.target.closest('label').querySelector('.logos').outerHTML=logos(s)
   home()
   return
 }
 if(e.target.id!=='restore'||!e.target.files.length)return
 try{let d=JSON.parse(await e.target.files[0].text());if(d.app!=='cardio-atlas'||!d.records)throw Error()
 for(let k of [...L.map(x=>x.key),...A.map(x=>x.id),...S.map(s=>'uni-'+s.id)])if(d.records[k])set(k,d.records[k])
 draw();toast('Backup restored')}catch{toast('Could not read this backup.')}
})
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-a]');if(!el)return
 let [cmd,x,y,z]=el.dataset.a.split(':')
 if(cmd!=='save')$('#search').close()
 switch(cmd){
 case 'go':if(x==='explore')mode='tree';go(x);break
 case 'mode':mode=x;explore();break
 case 'fold':if(innerWidth<=900)$('#app').classList.toggle('reveal');else{if(focusPath)showSchools=!showSchools;else collapsed=!collapsed;explore()}break
 case 'uni':{
  const s=S.find(item=>item.id===x)
  allowSelection(s,allLabs(s));sidebar='';go('explore',x);break
 }
 case 'tiers':editTiers();break

 case 'uniInfo':overview();break
 case 'focus':{
   allowSelection(owner(P[x]),labs(P[x]))
   go('explore',owner(P[x]).id+'/'+x);break
 }
 case 'step':route(x);if(y)$('#'+y).scrollIntoView({block:'start'});break
 case 'route':mode='tree';allowSelection(owner(P[x]),labs(P[x]));go('explore',owner(P[x]).id+'/'+x);break
 case 'program':route(x,+y);break
 case 'lab':lab(x,y,Number(z||0));break
 case 'filter':filters();break
 case 'applyfilter':{
   topic=$('#area').value;tier=$('#tier').value;cardioFilter=$('#cardioType').value
   universityFilter=$('#schoolTier').value;sortAlpha=$('#alpha').checked;sidebar=''
   const valid=s=>fitSchool(s)&&allLabs(s).some(fitLab)
   const next=valid(school)?school:S.find(valid)
   closeAll()
   if(next)go('explore',next.id+(next===school&&focusPath&&filteredPath(focusPath)?'/'+focusPath.id:''))
   else{region=homeQuery='';go('home')}
   break
 }
 case 'reset':clearLabFilters();universityFilter=sidebar='';sortAlpha=false;closeAll();draw();break
 case 'expand':{
   const unfold=!expanded.has(x)
   if(unfold)expanded.add(x);else expanded.delete(x)
   renderMap()
   const toggle=$('[data-a="expand:'+x+'"]')
   if(unfold&&toggle&&$('.map:not(.vertical)')){
     const bottom=toggle.getBoundingClientRect().bottom-$('#map').getBoundingClientRect().bottom
     if(bottom>-35){dy-=bottom+35;position()}
   }
   break
 }
 case 'zoom':zoom(+x);break
 case 'fit':fit();break
 case 'save':set(x,{saved:!get(x).saved});$$('[data-a="save:'+x+'"]').forEach(b=>{b.classList.toggle('chosen',!!get(x).saved);b.title=get(x).saved?'Remove from saved':'Save';b.setAttribute('aria-label',b.title)});rows();toast(get(x).saved?'Added to saved':'Removed from saved');break
 case 'close':closeAll();break
 case 'copy':navigator.clipboard.writeText($('.draft').value).then(()=>toast('Draft copied')).catch(()=>$('.draft').select());break
 case 'backup':download('cardiomatskoOS-backup.json',JSON.stringify({app:'cardio-atlas',records:prefs}),'application/json');break
 case 'export':exportCSV();break
 }
})
for(let d of $$('dialog'))d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.x||e.clientY<r.y||e.clientY>r.bottom||e.clientX>r.right)d.close()}}
window.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();closeAll();search()}if(e.key==='Escape')$('#app').classList.remove('reveal')}
window.onhashchange=draw
let timer;window.onresize=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(view==='explore')renderMap()},100)}
async function init(){
 const [data,schoolsData,geography,people]=await Promise.all(['data','schools','geo','profiles'].map(f=>fetch(f+'.json').then(r=>r.json())))
 geo=geography;faculty=people;L=data.labs;P=data.progs;src=data.sources;A=Object.values(P);S=schoolsData
 const rank=s=>orgs.includes(s.id)?orgs.indexOf(s.id):99
 S.sort((a,b)=>rank(a)-rank(b)||(rank(a)===99?a.school.localeCompare(b.school):0))
 $('#account').textContent=settings.initials||'OS';$('#account').onclick=account
 $('#find').innerHTML=icon('search',19)+'<span>Search</span><kbd>⌘ K</kbd>';$('#find').onclick=()=>search()
 draw();document.fonts.ready.then(()=>{if(view==='explore')renderMap()})
}
init().catch(e=>{$('#app').innerHTML='<div class="empty">The directory could not load. Please reload this page.</div>';console.error(e)})
