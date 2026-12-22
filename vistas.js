'use strict'
;(()=>{
 const bar=$('viewModes'), modes=[...bar.querySelectorAll('button')]
 const modeIds=modes.map(b=>b.getAttribute('aria-controls'))
 const frame=$('obPhoto'), img=frame.querySelector('img')
 const targets=[$('obAll'),$('obLot'),$('obPark')]
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
 let power=1, cx=.5, cy=.5, active=0, pan=null
 function photoView(){
   const edge=.5/power
   cx=clamp(cx,edge,1-edge)
   cy=clamp(cy,edge,1-edge)
   if(power===1)active=0
   img.style.transform='translate('+(50-100*cx*power)+'%,'+(50-100*cy*power)+'%) scale('+power+')'
   frame.classList.toggle('enlarged',power>1)
   $('obIn').disabled=power>=4
   $('obOut').disabled=power<=1
   $('obLevel').textContent=Math.round(power*100)+' %'
   targets.forEach((el,i)=>el.setAttribute('aria-pressed',i===active))
 }
 // Posiciones relativas en la figura original, independientes del cálculo WGS84.
 const presets=[[1,.5,.5],[2.15,.325,.79],[2.8,.733,.225]]
 targets.forEach((button,i)=>button.onclick=()=>{
   ;[power,cx,cy]=presets[i]
   active=i
   photoView()
 })
 function changeZoom(k){
   power=clamp(power*k,1,4)
   active=-1
   photoView()
 }
 $('obIn').onclick=()=>changeZoom(1.3)
 $('obOut').onclick=()=>changeZoom(1/1.3)
 frame.onpointerdown=e=>{
   if(power===1||!e.isPrimary||e.button!==0)return
   frame.setPointerCapture(e.pointerId)
   frame.classList.add('dragging')
   pan=[e.pointerId,e.clientX,e.clientY,cx,cy]
 }
 frame.onpointermove=e=>{
   if(!pan||pan[0]!==e.pointerId)return
   cx=pan[3]+(pan[1]-e.clientX)/frame.clientWidth/power
   cy=pan[4]+(pan[2]-e.clientY)/frame.clientHeight/power
   active=-1
   photoView()
 }
 frame.onlostpointercapture=()=>{pan=null;frame.classList.remove('dragging')}
 frame.onkeydown=e=>{
   const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key]
   if(dir&&power>1){
     cx+=dir[0]*.12/power
     cy+=dir[1]*.12/power
     active=-1
     photoView()
   }else if(e.key==='+'||e.key==='=')changeZoom(1.3)
   else if(e.key==='-')changeZoom(1/1.3)
   else if(e.key==='Home'||e.key==='Escape')targets[0].click()
   else return
   e.preventDefault()
 }
 photoView()

 const stage=$('layerStage'), stack=$('layerStack'), gap=$('planeGap'), tilt=$('planeTilt')
 const planes=[
   {name:'Vegetación',detail:'300 m',index:3,color:'#8f54ac'},
   {name:'Cobertura',detail:'10 m',index:1,color:'#e49538'},
   {name:'Copa de árboles',detail:'10 m',index:2,color:'#49935e'},
   {name:'Ortofoto IGAC',detail:'RGB',index:0,color:'#4283ac'}
 ]
 let focus=-1,wide=false,loaded=false
 const buttons=[]
 function addButton(i,label){
   const button=document.createElement('button')
   button.innerHTML=label
   button.onclick=()=>{focus=i;layout()}
   $('planeList').append(button)
   buttons.push(button)
 }
 addButton(-1,'Todas las capas')
 for(const [i,p] of planes.entries()){
   addButton(i,'<i style="--color:'+p.color+'"></i>'+p.name+'<small>'+p.detail+'</small>')
   p.panel=document.createElement('div')
   p.panel.className='layer-plane'
   p.tag=document.createElement('span')
   p.tag.className='plane-tag'
   p.tag.style.setProperty('--color',p.color)
   p.tag.textContent=p.name
   stack.append(p.panel)
   stage.append(p.tag)
 }
 // Las cuatro imágenes se proyectan sobre el mismo rectángulo del plano local.
 // En el entorno, la ortofoto solo se dibuja dentro de su extensión real.
 function textures(){
   const width=wide?1800:300,height=width*.70
   const box=[-width/2,-height/2,width,height].join(' ')
   const vertices=pointsText(points)
   for(const p of planes){
     const src=layers[p.index][2], bounds=p.index===0?photo:regional
     p.panel.innerHTML='<svg viewBox="'+box+'" preserveAspectRatio="none" aria-hidden="true">'+
       picture(src,bounds,1,'none',p.index!==0)+
       '<polygon points="'+vertices+'" fill="none" stroke="#112d27" stroke-width="'+width*.013+'"/>'+
       '<polygon points="'+vertices+'" fill="none" stroke="#ffdb50" stroke-width="'+width*.007+'"/></svg>'
   }
   loaded=true
 }
 function layout(){
   if(!stage.clientWidth)return
   if(!loaded)textures()
   const W=stage.clientWidth,H=stage.clientHeight
   const angle=+tilt.value*Math.PI/180, spin=28*Math.PI/180
   const all=focus===-1
   const step=all?H*Math.min(.235,.245*Math.sin(angle)/Math.sin(56*Math.PI/180))*(+gap.value/100):0
   const xFactor=Math.cos(spin)+.7*Math.sin(spin)
   const yFactor=(Math.sin(spin)+.7*Math.cos(spin))*Math.cos(angle)
   const w=Math.min(W*(all ? .75 : .88)/xFactor,(H*.91-3*step)/yFactor)
   stack.style.left=all&&W<560&&step>=34?'57%':'50%'
   stack.style.width=w+'px'
   stack.style.height=w*.7+'px'
   stack.style.setProperty('--angle',tilt.value+'deg')
   for(const [i,p] of planes.entries()){
     const z=(1.5-i)*step/Math.sin(angle)
     p.panel.style.setProperty('--z',z+'px')
     p.panel.hidden=!all&&i!==focus
     p.tag.hidden=!all||step<34
     p.tag.style.top=(H/2+(i-1.5)*step)+'px'
   }
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===focus+1))
   gap.disabled=!all
   $('gapValue').textContent=all?gap.value+' %':'Una capa'
   $('tiltValue').textContent=tilt.value+'°'
   $('planeExtent').textContent=wide?'Ver lote':'Ver entorno'
   $('planeNote').textContent=(all?'La separación es ilustrativa. No representa alturas del terreno.':layers[planes[focus].index][4])+
     (wide?' La ortofoto cubre solo el recuadro central.':' El contorno amarillo corresponde a v13.')
   stage.setAttribute('aria-label',(all?'Cuatro capas':planes[focus].name)+' con el límite v13, inclinación de '+tilt.value+' grados.')
 }
 gap.oninput=tilt.oninput=layout
 $('planeExtent').onclick=()=>{wide=!wide;textures();layout()}
 $('planeReset').onclick=()=>{wide=false;focus=-1;gap.value='76';tilt.value='56';textures();layout()}
 new ResizeObserver(layout).observe(stage)

 function show(id,update){
   modes.forEach((b,i)=>{
     const visible=modeIds[i]===id
     $(modeIds[i]).hidden=!visible
     b.setAttribute('aria-pressed',visible)
   })
   if(id==='perspectiva')layout()
   if(id==='cenital')draw()
   if(update){
     const anchor=id==='cenital'?'inicio':id
     history.replaceState(history.state,'','#'+anchor)
   }
 }
 modes.forEach((b,i)=>b.onclick=()=>show(modeIds[i],true))
 $('obLayers').onclick=()=>{
   $('planeReset').click()
   show('perspectiva',true)
   bar.scrollIntoView({block:'start'})
 }
 function route(){
   const id=location.hash.slice(1)
   if(!id){show('perspectiva',false);return}
   if(modeIds.includes(id)||id==='inicio'){
     show(id==='inicio'?'cenital':id,false)
     if(id==='oblicua'||id==='perspectiva')requestAnimationFrame(()=>bar.scrollIntoView({block:'start'}))
   }
 }
 window.addEventListener('hashchange',route)
 route()
})()
