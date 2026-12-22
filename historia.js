'use strict'
;(()=>{
 const items=yearsDCJ
 const last=items.length-1
 const node=id=>document.getElementById(id)
 const svg=node('archiveMap'), strip=node('filmstrip'), slide=node('year')
 const params=new URLSearchParams(location.search)
 const start=items.findIndex(d=>String(d.year)===params.get('anio'))
 let current=start<0?last:start, baseline=1, compare=false, timer=null
 const displayDate=iso=>iso?new Date(iso+'T12:00:00Z').toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'sin fecha confirmada'
 const number=x=>x.toFixed(2).replace('.',',')
 const press=(id,active)=>node(id).setAttribute('aria-pressed',active)
 function tileCorner(z,x,y){
   const n=2**z
   return project([360*x/n-180,Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI])
 }
 function esriFrame(item){
   return item.tiles.map(([z,col,row])=>{
     const [x,y]=tileCorner(z,col,row), [maxX,maxY]=tileCorner(z,col+1,row+1)
     const data=esriDCJ[[item.year,z,col,row].join('_')]
     return '<image href="data:image/jpeg;base64,'+data+'" x="'+x+'" y="'+y+'" width="'+(maxX-x+.35)+'" height="'+(maxY-y+.35)+'" preserveAspectRatio="none"/>'
   }).join('')
 }
 function frame(i){return esriFrame(items[i])}
 const box=()=>[-185,-123,370,246]
 function outline(){
   const pts=points.map(p=>p.join(',')).join(' ')
   return ['#162e26','#ffdb50'].map((c,i)=>'<polygon points="'+pts+'" stroke="'+c+'" vector-effect="non-scaling-stroke" stroke-width="'+(i?2.2:4)+'" fill="none"/>').join('')
 }
 function split(){
   const v=Number(node('split').value)
   node('wipe').style.left=v+'%'
   node('clipLeft')?.setAttribute('width',box()[2]*v/100)
 }
 function renderMap(){
   const [x,y,w,h]=box()
   svg.setAttribute('viewBox',box().join(' '))
   svg.innerHTML=frame(current)+(compare?
    '<defs><clipPath id="archiveClip"><rect id="clipLeft" x="'+x+'" y="'+y+'" height="'+h+'"/></clipPath></defs><g clip-path="url(#archiveClip)">'+frame(baseline)+'</g>':'')+
    (node('outline').checked?outline():'')
   if(compare)split()
   const name='Esri'
   node('stamp').textContent=compare?items[baseline].year+'   |   '+items[current].year:name+' · '+items[current].year
   const bar=document.querySelector('.time-scale')
   bar.style.width=50*100/w+'%'
   bar.textContent='50 m'
   const credits=[...new Set([...(compare?[items[baseline].provider]:[]),items[current].provider])].filter(name=>name!=='Esri')
   document.querySelector('.map-by').textContent=['Esri Wayback',...credits].join(' · ')
   svg.setAttribute('aria-label',name+' · '+node('stamp').textContent+' · '+(node('outline').checked?'Lote v13 en amarillo':'Sin contorno'))
 }
 function trend(){
   const X=i=>29+i*25.7,Y=v=>90-(v-.2)*185
   let chart=''
   for(const v of [.2,.4,.6]){
     chart+='<text x="0" y="'+(Y(v)+3)+'" font-size="10" fill="#526963">'+number(v).slice(0,3)+'</text><path d="M25 '+Y(v)+'H291" stroke="#d7e1db"/>'
   }
   for(const i of [0,5,10])chart+='<text x="'+X(i)+'" y="108" fill="#526963" font-size="10" text-anchor="middle">'+items[i].year+'</text>'
   chart+='<path d="M'+X(current)+' 8V92" stroke="#738a7e" stroke-dasharray="3 2"/>'
   for(const [key,color] of [['lot','#16735c'],['city','#ba652e']]){
     chart+='<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+items.map((d,i)=>X(i)+','+Y(d[key])).join(' ')+'"/>'
     chart+=items.map((d,i)=>'<circle cx="'+X(i)+'" cy="'+Y(d[key])+'" r="'+(i===current?4.6:2.7)+'" fill="'+color+'" stroke="#fff"><title>'+d.year+' · '+number(d[key])+'</title></circle>').join('')
   }
   node('trend').innerHTML=chart
 }
 function info(){
   const d=items[current], left=items[baseline]
   node('eraYear').textContent=d.year
   node('edition').textContent=displayDate(d.release)+' ↗'
   node('edition').href='https://www.arcgis.com/home/item.html?id='+d.item
   node('vintage').textContent=compare?
     'Tomas en el centro · '+displayDate(left.shot)+' / '+displayDate(d.shot):
     'Toma en el centro · '+displayDate(d.shot)
   const repeated=compare?d.shot&&d.shot===left.shot:current>0&&d.shot===items[current-1].shot
   node('episode').textContent=repeated?
     (compare?'Estas ediciones usan la misma toma en el centro del lote.':'Esta edición repite la toma de la edición anterior en el centro del lote.'):
     current===0?'La edición de 2016 tiene baja resolución y carece de fecha de captura confirmada. Selecciona 2017 o una edición posterior para ver más detalle.':
     d.shot?'La fecha de toma indica cuándo se fotografió el centro del lote. La edición indica cuándo se publicó el mapa.':'Esri no indica la fecha de captura en el centro del lote para esta edición.'
   node('lotIndex').textContent='≈ '+number(d.lot)
   node('cityIndex').textContent='≈ '+number(d.city)
   node('urban').textContent=d.built?'En el entorno urbano, '+d.built+' de 349 ha se clasificaron como construidas en '+d.year+'.':'Las medianas proceden del estudio LAB-DCJ y reúnen varias tomas de cada año.'
   node('timelineNote').textContent='Cada año corresponde a una edición de Esri. Algunas repiten la misma fotografía. El video reúne las tres tomas con fecha confirmada en el centro del lote. El contorno amarillo conserva los cuatro vértices de v13.'
   trend()
 }
 function thumbnails(){
   strip.replaceChildren()
   items.forEach((d,i)=>{
     const b=document.createElement('button')
     b.innerHTML='<svg viewBox="'+box().join(' ')+'" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+frame(i)+'</svg>'+d.year
     b.setAttribute('aria-label','Ver '+d.year)
     b.onclick=()=>choose(i)
     strip.append(b)
   })
 }
 function render(){
   slide.value=items[current].year
   node('nowYear').value=items[current].year
   node('back').disabled=current===0
   node('forward').disabled=false
   const forwardTitle=current===last?'Volver a 2016':'Año siguiente'
   node('forward').title=forwardTitle
   node('forward').setAttribute('aria-label',forwardTitle)
   node('baseline').value=baseline
   for(const id of ['wipe','split','leftYear'])node(id).hidden=!compare
   node('hint').hidden=compare
   for(const [id,flag] of [['single',!compare],['double',compare]])press(id,flag)
   ;[...strip.children].forEach((b,i)=>{
     b.setAttribute('aria-pressed',i===current)
     b.dataset.left=compare&&i===baseline
   })
   info()
   renderMap()
 }
 function stop(){
   clearInterval(timer)
   timer=null
   node('play').textContent=current===last?'↻ Reproducir':'▶ Reproducir'
   node('play').setAttribute('aria-label','Reproducir historia')
 }
 function choose(i){
   current=Math.min(last,Math.max(0,i))
   stop()
   render()
 }
 function play(){
   stop()
   if(current===last){current=0;render()}
   node('play').textContent='Ⅱ Pausar'
   node('play').setAttribute('aria-label','Pausar historia')
   timer=setInterval(()=>{
     current++
     render()
     if(current===last)stop()
   },Number(node('speed').value))
 }
 items.forEach((d,i)=>node('baseline').add(new Option(d.year,i)))
 node('single').onclick=()=>{compare=false;render()}
 node('double').onclick=()=>{compare=true;if(baseline===current)baseline=current===0?last:0;render()}
 node('baseline').onchange=e=>{baseline=Number(e.target.value);render()}
 node('split').oninput=split
 node('outline').onchange=render
 node('inspectLot').onclick=()=>{
   stop()
   modal('Ortofoto IGAC · Lote v13',
     '<svg id="orthoDetail" role="img" aria-label="Ortofoto del IGAC con el lote georreferenciado" viewBox="'+photo.join(' ')+'">'+
     picture('igac10.jpg',photo)+(node('outline').checked?outline():'')+'</svg>'+
     '<div class="orthoFoot"><span>Referencia fija · Fecha de toma sin confirmar · Norte arriba</span>'+
     '<label><input type="checkbox" id="orthoEdge" '+(node('outline').checked?'checked':'')+'> Límite v13</label></div>')
   node('orthoEdge').onchange=()=>{
     node('orthoDetail').innerHTML=picture('igac10.jpg',photo)+(node('orthoEdge').checked?outline():'')
   }
 }
 node('back').onclick=()=>choose(current-1)
 node('forward').onclick=()=>choose((current+1)%items.length)
 node('play').onclick=()=>timer===null?play():stop()
 node('speed').onchange=()=>{if(timer!==null)play()}
 slide.oninput=()=>choose(Number(slide.value)-2016)
 document.querySelector('.chrono-link').onclick=()=>{
   compare=false
   current=0
   render()
   play()
 }
 const dialog=node('movieDialog'), video=node('movie'), status=node('movieStatus')
 let generation=0, objectURL=null
 function clearMovie(){
   generation++
   video.onerror=null
   video.pause()
   video.removeAttribute('src')
   video.load()
   if(objectURL) URL.revokeObjectURL(objectURL)
   objectURL=null
 }
 async function showMovie(){
   stop()
   clearMovie()
   const key=generation
   const title='Esri · Tomas de 2010, 2016 y 2023'
   const stem='Jardin-Detalle'
   node('movieHeading').textContent=title
   video.setAttribute('aria-label',title)
   node('downloadMovie').href=stem+'.mp4'
   if(!dialog.open)dialog.showModal()
   const formats=video.canPlayType('video/mp4; codecs="avc1.4D401F"')?['mp4','webm']:['webm','mp4']
   async function attempt(){
     if(key!==generation)return
     const format=formats.shift()
     if(!format){
       status.textContent='No se pudo abrir el video. Descarga el MP4 o usa Reproducir en el mapa.'
       return
     }
     status.textContent='Cargando video…'
     const link=stem+'.'+format
     let src=link
     // El servidor estático puede omitir HTTP Range. Un blob local permite buscar cualquier segundo.
     if(location.protocol!=='file:'){
       try{
         const response=await fetch(link,{signal:AbortSignal.timeout(15000)})
         if(!response.ok)throw Error('HTTP '+response.status)
         const blob=await response.blob()
         if(key!==generation)return
         if(objectURL)URL.revokeObjectURL(objectURL)
         objectURL=URL.createObjectURL(blob)
         src=objectURL
       }catch{
         if(key!==generation)return
         // Intenta el archivo directamente si el navegador bloquea fetch.
       }
     }
     video.onerror=attempt
     video.onloadedmetadata=()=>{status.textContent='Sin audio · '+format.toUpperCase()+' · '+Math.round(video.duration)+' s'}
     video.src=src
     try{await video.play()}
     catch(e){
       if(key===generation && e.name==='NotAllowedError')status.textContent='Pulsa el botón de reproducción del video.'
     }
   }
   await attempt()
 }
 node('openMovie').onclick=showMovie
 node('movieClose').onclick=()=>dialog.close()
 dialog.addEventListener('close',clearMovie)
 let resume=false
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){resume=timer!==null;stop()}
   else if(resume){resume=false;play()}
 })
 thumbnails()
 render()
 if(location.hash==='#historia')node('historia').scrollIntoView()
})()
