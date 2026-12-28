// The background and pins use the same Albers projection. Only the pins cluster.
const regions = {
  Northeast:'ME NH VT MA RI CT NY PA NJ',
  Midwest:'OH MI IN IL WI MN IA MO ND SD NE KS',
  South:'DE MD DC VA WV KY NC SC TN GA FL AL MS AR LA OK TX',
  West:'MT ID WY CO NM AZ UT NV CA OR WA'
}
let homeQuery='', region='', mapObserver
function selector(key,items,value,label){
  return `<div class="segment" aria-label="${label}" role="group">${items.map(([id,name])=>
   `<button type="button" data-a="${key}:${id}" aria-pressed="${value===id}" class="${key==='grade'?'tier'+id:id}">${id?'<i></i>':''}${name}</button>`
  ).join('')}</div>`
}
function home(){
  mapObserver?.disconnect()
  $('#app').innerHTML=`<section class="directory">
    <div class="directoryHead"><h1>Universities</h1>
    <div id="summary" aria-live="polite"></div>
    <label class="finder">${icon('search',18)}<input type="search" aria-label="Filter universities, labs or faculty" id="lookup" placeholder="University, city, lab or PI" value="${esc(homeQuery)}"></label>
    <section class="filterBlock"><div>University tier ${bt('tiers','Edit tiers','','text')}</div>
    ${selector('grade',[['','All'],...Object.keys(universityTiers).map(k=>[k,'Tier '+k])],universityFilter,'University tier')}</section>
    <section class="filterBlock"><div>Cardiovascular work</div>
    ${selector('cv',[['','All'],['direct','Direct'],['prior','Prior'],['potential','Potential']],cardioFilter,'Cardiovascular work')}
    <small id="cvHint"></small></section>
    <div class="criteria"><select id="subject" aria-label="Research area">${op({'':'All research areas',...areas},topic)}</select>
    <select id="priority" aria-label="Priority">${op({'':'Lab priority',...tags},tier)}</select></div>${researchButton()}</div>
    <div id="campusList"></div></section>
    <section class="geography" aria-label="University map">
    <div class="regions"></div>
    <div class="viewport" tabindex="0" aria-label="Map of the contiguous US. Use arrow keys to pan, plus and minus to zoom.">
    <svg id="land" viewBox="0 0 975 620" aria-hidden="true">${geo.states.map(([code,x,y,d])=>`<path d="${d}"/><text x="${x}" y="${y}">${code}</text>`).join('')}</svg>
    <div id="markers"></div></div>
    <div class="controls">${bt('geo:-1',icon('minus'),'Zoom out')}${bt('geo:1',icon('plus'),'Zoom in')}<i></i>${bt('geo:0',icon('fit',17),'Fit universities')}</div>
    <a class="mapSource" target="_blank" rel="noopener" href="https://github.com/topojson/us-atlas">US Atlas · Census Bureau</a>
    <div id="nearby" hidden></div></section>`
  const vp=$('.viewport'), pins=$('#markers'), pop=$('#nearby'), list=$('#campusList')
  let shown=[], groups=[], z=1, x=0, y=0, drag=null
  const schoolRow=s=>`<button class="campus" data-a="uni:${s.id}">${logos(s)}
    <span class="name"><strong>${esc(s.school)}</strong><small>${esc(s.city)} · T${schoolTier(s)}</small></span>
    <span class="totals">${count(allLabs(s).filter(fitLab).length,'lab')}<small>${count(paths(s).filter(filteredPath).length,'pathway')}</small></span>${icon('more',15)}</button>`
  function filter(){
    shown=S.filter(s=>fitSchool(s)&&(!region||regions[region].split(' ').includes(s.city.slice(-2))) &&
      (!(tier||topic||cardioFilter||researchFilter.length)||allLabs(s).some(fitLab)) && (match(homeQuery,s.school,s.name,s.city,s.id,paths(s).map(p=>p.program).join(' ')) ||
      allLabs(s).some(l=>fitLab(l)&&result(l,homeQuery))))
    shown.sort((a,b)=>Number(schoolTier(a))-Number(schoolTier(b)))
    const pathsShown=shown.flatMap(paths).filter(filteredPath)
    if(shown.length&&!shown.includes(school))school=shown[0]
    $('#cvHint').textContent=cardioHelp[cardioFilter]||''
    for(const b of $$('.segment button')){
      const [name,value]=b.dataset.a.split(':')
      b.setAttribute('aria-pressed',value===(name==='grade'?universityFilter:cardioFilter))
    }
    $('#summary').innerHTML=`${shown.length} ${shown.length===1?'school':'schools'} · ${count(pathsShown.length,'pathway')} · ${count(shown.flatMap(allLabs).filter(fitLab).length,'lab')}`+
      (region||homeQuery||hasFilters()?bt('clearHome','Reset','','text'):'')
    $('.regions').innerHTML=['',...Object.keys(regions)].map(r=>bt('region:'+r,r||'All US','',region===r?'on':'')).join('')
    list.innerHTML=shown.map(schoolRow).join('')||'<p class="empty">No matches. Try another city or research area.</p>'
    list.scrollTop=0
    fitBounds()
  }
  function fitBounds(){
    const w=vp.clientWidth,h=vp.clientHeight
    const coords=shown.map(s=>geo.points[s.id]), xs=coords.map(a=>a[0]), ys=coords.map(a=>a[1])
    const minX=Math.min(...xs),minY=Math.min(...ys),maxX=Math.max(...xs),maxY=Math.max(...ys)
    const focus=shown.length&&(region||homeQuery||shown.length<8)
    z=focus?Math.min(5,(w-95)/Math.max(1,maxX-minX),(h-90)/Math.max(1,maxY-minY)):Math.min((w-32)/975,(h-16)/620)
    x=w/2-z*(focus?(minX+maxX)/2:487.5)
    y=h/2-z*(focus?(minY+maxY)/2:310)
    paint()
  }
  function paint(){
    pop.hidden=true
    $('#land').style.transform=`translate(${x}px,${y}px) scale(${z})`
    $('#land').style.setProperty('--state-size',Math.min(14,12/z)+'px')
    const compact=vp.clientWidth<600
    const size=compact?32:42
    vp.classList.toggle('compact',compact)
    groups=shown.map(s=>({items:[s],cx:geo.points[s.id][0]*z,cy:geo.points[s.id][1]*z}))
    // Merge the nearest pair until every button has its own hit area.
    while(groups.length>1){
      let best=size+6,pair
      groups.forEach((a,i)=>groups.slice(i+1).forEach((b,j)=>{
        const gap=Math.hypot(a.cx-b.cx,a.cy-b.cy)
        if(gap<best){best=gap;pair=[i,i+j+1]}
      }))
      if(!pair)break
      const [i,j]=pair,a=groups[i],b=groups.splice(j,1)[0],t=b.items.length/(a.items.length+b.items.length)
      a.cx+=(b.cx-a.cx)*t;a.cy+=(b.cy-a.cy)*t;a.items.push(...b.items)
    }
    // Keep each cluster geographically anchored. Displace the badges only when
    // their footprints collide, and draw a fine leader back to the true point.
    const placed=[]
    const step=compact?6:8
    for(const g of groups){
      const n=g.items.length
      const w=n===1?size:(compact?28:36)+(Math.min(3,n)-1)*(compact?18:24)
      const half=w/2+6, h=size+8
      const bx=x+g.cx, by=y+g.cy
      const center=bx>=0&&bx<=vp.clientWidth?Math.max(half+4,Math.min(bx,vp.clientWidth-half-4)):bx
      let dx=0,dy=0
      outer:for(let r=0;r<=16;r++){
        for(let t=0;t<Math.max(1,r*8);t++){
          const angle=t*Math.PI/(4*r||1)
          const u=center+step*r*Math.cos(angle),v=by+step*r*Math.sin(angle)
          if(center>=0&&center<=vp.clientWidth&&(u<half||u>vp.clientWidth-half))continue
          if(by>=0&&by<=vp.clientHeight&&(v<12||v>vp.clientHeight-12))continue
          if(placed.some(p=>Math.abs(p.x-u)<p.half+half&&Math.abs(p.y-v)<h))continue
          dx=u-bx;dy=v-by;break outer
        }
      }
      g.dx=dx;g.dy=dy
      placed.push({x:bx+dx,y:by+dy,half})
    }
    pins.innerHTML=groups.map(({items,cx,cy,dx,dy},i)=>{
      const many=items.length>1, title=items.map(s=>s.school).join(', ')
      const length=Math.hypot(dx,dy)
      const line=length>size/2?`<i class="leader" style="width:${length}px;transform:rotate(${Math.atan2(-dy,-dx)}rad)"></i>`:''
      return `<button class="pin${many?' stack':''}" style="left:${x+cx+dx}px;top:${y+cy+dy}px" data-a="${many?'near:'+i:'uni:'+items[0].id}" data-schools="${items.map(s=>s.id).join(' ')}" aria-label="${esc(title)}">
        ${line}${items.slice(0,3).map(logos).join('')}${many?'<b>'+items.length+'</b>':''}
        <span class="tip">${many?items.length+' universities':esc(title)}</span>
      </button>`
    }).join('')
  }
  function zoomBy(dir,u=vp.clientWidth/2,v=vp.clientHeight/2){
    if(!dir)return fitBounds()
    const next=Math.min(18,Math.max(.25,z*Math.pow(1.45,dir)))
    x=u-(u-x)*next/z;y=v-(v-y)*next/z;z=next;paint()
  }
  function pan(a,b){
    x=Math.min(vp.clientWidth-60,Math.max(60-975*z,x+a))
    y=Math.min(vp.clientHeight-60,Math.max(60-620*z,y+b))
    pop.hidden=true
    $('#land').style.transform=`translate(${x}px,${y}px) scale(${z})`
    pins.querySelectorAll('.pin').forEach((el,i)=>{el.style.left=x+groups[i].cx+groups[i].dx+'px';el.style.top=y+groups[i].cy+groups[i].dy+'px'})
  }
  vp.onpointerdown=e=>{
    if(e.button||e.target.closest('button'))return
    pop.hidden=true;drag=[e.clientX,e.clientY];vp.setPointerCapture(e.pointerId)
  }
  vp.onpointermove=e=>{if(drag){pan(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]}}
  vp.onpointerup=vp.onpointercancel=()=>{drag=null}
  vp.onwheel=e=>{e.preventDefault();const r=vp.getBoundingClientRect();zoomBy(-Math.sign(e.deltaY)*.3,e.clientX-r.left,e.clientY-r.top)}
  vp.onkeydown=e=>{
    const [a,b]={ArrowLeft:[45,0],ArrowRight:[-45,0],ArrowUp:[0,45],ArrowDown:[0,-45]}[e.key]||[]
    if(a||b){pan(a,b);e.preventDefault()}
    if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?-1:1)
  }
  $('.home').onclick=e=>{
    const el=e.target.closest('[data-a]'),[action,arg]=(el?.dataset.a||'').split(':')
    if(!pop.contains(e.target))pop.hidden=true
    if(action==='region'){region=arg;filter()}
    if(action==='grade'){universityFilter=arg;filter()}
    if(action==='cv'){cardioFilter=arg;filter()}
    if(action==='clearHome'){clearLabFilters();universityFilter=homeQuery=region='';draw()}
    if(action==='geo')zoomBy(+arg)
    if(action==='dismiss'){pop.hidden=true;vp.focus()}
    if(action==='near'){
      const g=groups[arg]
      pop.innerHTML=`<div class="dtop"><b>${g.items.length} nearby universities</b>${bt('dismiss',icon('close'),'Close universities')}</div>`+g.items.map(schoolRow).join('')
      pop.hidden=false
      pop.style.left=Math.max(8,Math.min(vp.clientWidth-pop.offsetWidth-8,x+g.cx+g.dx-pop.offsetWidth/2))+'px'
      pop.style.top=Math.max(8,Math.min(vp.parentElement.clientHeight-pop.offsetHeight-8,y+g.cy+g.dy+vp.offsetTop+28))+'px'
      pop.querySelector('button').focus({preventScroll:true})
    }
  }
  pop.onkeydown=e=>{if(e.key==='Escape'){pop.hidden=true;vp.focus()}}
  for(const event of ['pointerover','focusin','pointerleave','focusout'])list.addEventListener(event,e=>{
    const id=event==='focusout'||event==='pointerleave'?null:e.target.closest('button')?.dataset.a.split(':')[1]
    pins.querySelectorAll('.pin').forEach(el=>el.classList.toggle('highlight',el.dataset.schools.split(' ').includes(id)))
  })
  $('#lookup').oninput=e=>{homeQuery=e.target.value;filter()}
  $('#subject').onchange=e=>{topic=e.target.value;filter()}
  $('#priority').onchange=e=>{tier=e.target.value;filter()}
  filter();mapObserver=new ResizeObserver(fitBounds);mapObserver.observe(vp)
}
