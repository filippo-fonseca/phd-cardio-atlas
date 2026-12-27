// The background and pins use the same Albers projection. Only the pins cluster.
const regions = {
  Northeast:'ME NH VT MA RI CT NY PA NJ',
  Midwest:'OH MI IN IL WI MN IA MO ND SD NE KS',
  South:'DE MD DC VA WV KY NC SC TN GA FL AL MS AR LA OK TX',
  West:'MT ID WY CO NM AZ UT NV CA OR WA'
}
let homeQuery='', region='', mapObserver
function home(){
  $('#app').innerHTML=`<section class="directory">
    <div class="directoryHead"><h1>Universities</h1>
    <div id="summary" aria-live="polite"></div>
    <label class="finder">${icon('search',18)}<input type="search" aria-label="Filter universities, labs or faculty" id="lookup" placeholder="University, city, lab or PI" value="${esc(homeQuery)}"></label>
    <div class="criteria"><select id="subject" aria-label="Research area">${op({'':'All research areas',...areas},topic)}</select>
    <select id="priority" aria-label="Priority">${op({'':'All priorities',...tags},tier)}</select></div></div>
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
    <span class="name"><strong>${esc(s.school)}</strong><small>${esc(s.city)}</small></span>
    <span class="totals">${count(allLabs(s).filter(fitLab).length,'lab')}<small>${count(paths(s).filter(p=>labs(p).some(fitLab)).length,'pathway')}</small></span>${icon('more',15)}</button>`
  function filter(){
    shown=S.filter(s=>(!region||regions[region].split(' ').includes(s.city.slice(-2))) &&
      allLabs(s).some(fitLab) && (match(homeQuery,s.school,s.name,s.city,s.id,paths(s).map(p=>p.program).join(' ')) ||
      allLabs(s).some(l=>fitLab(l)&&result(l,homeQuery))))
    const pathsShown=shown.flatMap(paths).filter(p=>labs(p).some(fitLab))
    $('#summary').innerHTML=`${shown.length} ${shown.length===1?'school':'schools'} · ${count(pathsShown.length,'pathway')} · ${count(shown.flatMap(allLabs).filter(fitLab).length,'lab')}`+
      (region||homeQuery||tier||topic?bt('clearHome','Reset','','text'):'')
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
    const size=vp.clientWidth<600?34:44
    groups=shown.map(s=>({items:[s],cx:geo.points[s.id][0]*z,cy:geo.points[s.id][1]*z}))
    // Merge the nearest pair until every button has its own hit area.
    while(groups.length>1){
      let best=size+7,pair
      groups.forEach((a,i)=>groups.slice(i+1).forEach((b,j)=>{
        const gap=Math.hypot(a.cx-b.cx,a.cy-b.cy)
        if(gap<best){best=gap;pair=[i,i+j+1]}
      }))
      if(!pair)break
      const [i,j]=pair,a=groups[i],b=groups.splice(j,1)[0],t=b.items.length/(a.items.length+b.items.length)
      a.cx+=(b.cx-a.cx)*t;a.cy+=(b.cy-a.cy)*t;a.items.push(...b.items)
    }
    pins.innerHTML=groups.map(({items,cx,cy},i)=>{
      const many=items.length>1, title=items.map(s=>s.school).join(', ')
      return `<button class="pin" style="left:${x+cx}px;top:${y+cy}px" data-a="${many?'near:'+i:'uni:'+items[0].id}" data-schools="${items.map(s=>s.id).join(' ')}" aria-label="${esc(title)}">${logos(items[0])}${many?'<b>'+items.length+'</b>':''}<span class="tip" style="margin-left:${2*(Math.max(102,Math.min(x+cx,vp.clientWidth-102))-x-cx)}px">${esc(title)}</span></button>`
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
    pins.querySelectorAll('.pin').forEach((el,i)=>{el.style.left=x+groups[i].cx+'px';el.style.top=y+groups[i].cy+'px'})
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
    if(action==='clearHome'){homeQuery=topic=tier=region='';draw()}
    if(action==='geo')zoomBy(+arg)
    if(action==='dismiss'){pop.hidden=true;vp.focus()}
    if(action==='near'){
      const g=groups[arg]
      pop.innerHTML=`<div class="dtop"><b>${g.items.length} nearby universities</b>${bt('dismiss',icon('close'),'Close universities')}</div>`+g.items.map(schoolRow).join('')
      pop.hidden=false
      pop.style.left=Math.max(8,Math.min(vp.clientWidth-pop.offsetWidth-8,x+g.cx-pop.offsetWidth/2))+'px'
      pop.style.top=Math.max(8,Math.min(vp.parentElement.clientHeight-pop.offsetHeight-8,y+g.cy+vp.offsetTop+28))+'px'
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
