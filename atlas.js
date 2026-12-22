'use strict'
const $ = id=>document.getElementById(id)
const fmt = (v,d=0)=>v.toLocaleString('es-CO',{minimumFractionDigits:d,maximumFractionDigits:d})
const layers = [
 ['Ortofoto IGAC','Urbana · RGB','igac10.jpg','Detalle del lote','El contorno amarillo sigue los cuatro vértices. Arrastra para desplazarte y usa + para examinar las construcciones y la vegetación.'],
 ['Cobertura del suelo','2020 · 10 m','cobertura.png','Clases del terreno','El rojo agrupa superficies clasificadas como construidas. Puede incluir jardines y espacios abiertos.'],
 ['Copa de árboles','2020 · 10 m','arboles.png','Cobertura de copa','La escala representa la fracción cubierta por copas en cada celda. No permite contar árboles individuales.'],
 ['Vegetación NDVI','11 oct 2026 · 300 m','ndvi.png','Vegetación del entorno','Una celda de 300 m supera el ancho del lote. Los colores son relativos al recorte y no miden el NDVI predial.']
]
const workflows = [
 ['Resolución','De 10 m a 1 m aparente','Se reduce el detalle de la ortofoto a una malla de unos 10 m y se interpola a 1 m. Desliza para comparar. Es un ejercicio RGB sin Sentinel-2 ni S2DR3.'],
 ['Franja interior','Distancia a los bordes','Se desplaza cada lado hacia dentro y se cruzan las rectas. La franja es hipotética. No representa retiros exigidos ni la ubicación de una quebrada.'],
 ['Huella y pisos','Escenario de ocupación','El área se calcula tras descontar la cesión y aplicar la ocupación. La figura central solo ilustra la proporción. Planeación debe validar los supuestos.'],
 ['Alerta de vegetación','Dos escenas simuladas','Dos lecturas consecutivas inferiores al umbral activan una revisión. Son datos de prueba independientes de la capa NDVI de 300 m.']
]
const params = [
 [['División de pantalla',5,95,50,'%']],
 [['Franja',0,40,10,' m']],
 [['Cesión',0,75,45,' %'],['Ocupación neta',10,100,80,' %'],['Pisos',1,6,3,'']],
 [['Primera escena',0,1,.53,'',.01],['Segunda escena',0,1,.41,'',.01],['Umbral de revisión',.1,.9,.45,'',.01]]
]
let sim=false,index=0,zoom=1,offset=[0,0],scale=1,drag=null,alpha=.85,contrast=1
const values = params.map(row=>row.map(p=>p[3]))
const pointsText = ps=>ps.map(p=>p.join(',')).join(' ')
const plot=$('plot')
const photoImage = new Image()
photoImage.onload=draw
photoImage.src=layers[0][2]
$('stats').innerHTML='<div><strong>'+fmt(area)+' m²</strong><span>Área calculada</span></div><div><strong>'+fmt(perimeter)+' m</strong><span>Perímetro</span></div>'
$('basis').textContent=source+' · WGS84. La mayor diferencia con la ficha es de '+fmt(Math.max(...delta),1)+' m en '+ 'ABCD'[delta.indexOf(Math.max(...delta))]+'.'
function polygon(ps,fill,stroke,width=2,extra=''){
 return '<polygon points="'+pointsText(ps)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width/scale+'" '+extra+'/>'
}
function inset(d){
 // Intersección de las rectas paralelas de un cuadrilátero convexo en coordenadas de pantalla.
 return points.map(([x,y],i)=>{
   const normals = [(i+3)%4,i].map(j=>{
     const [u,v]=points[j], [a,b]=points[next(j)]
     return [(v-b)/lengths[j],(a-u)/lengths[j]]
   })
   const [[a,b],[c,f]]=normals
   const det=a*f-b*c
   return [x+d*(f-b)/det,y+d*(a-c)/det]
 })
}
function measure(ps){
 return Math.abs(ps.reduce((s,[x,y],i)=>s+x*ps[next(i)][1]-y*ps[next(i)][0],0))/2
}
function picture(src,box,opacity=1,filter='',pixel=false){
 const [x,y,w,h]=box
 return '<image href="'+src+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" opacity="'+opacity+'" preserveAspectRatio="none" style="filter:'+filter+';image-rendering:'+(pixel?'pixelated':'auto')+'"/>'
}
function resolution(){
 const [x,y,w,h]=photo, cut=x+w*values[0][0]/100
 const canvas=(id,left,width)=>'<foreignObject x="'+left+'" y="'+y+'" width="'+width+'" height="'+h+'" style="overflow:hidden"><canvas xmlns="http://www.w3.org/1999/xhtml" id="'+id+'" style="display:block;width:'+w+'px;height:'+h+'px;margin-left:'+(x-left)+'px;image-rendering:pixelated"></canvas></foreignObject>'
 return '<g clip-path="url(#inside)">'+canvas('coarse',x,cut-x)+canvas('fine',cut,x+w-cut)+'<path d="M'+cut+' '+y+'v'+h+'" stroke="white" stroke-width="'+2/scale+'"/></g>'
}
function sample(){
 if(!photoImage.naturalWidth)return
 const coarse=$('coarse'),fine=$('fine')
 coarse.width=Math.round(photo[2]/10)
 coarse.height=Math.round(photo[3]/10)
 const ctx=coarse.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(photoImage,0,0,coarse.width,coarse.height)
 fine.width=coarse.width*10
 fine.height=coarse.height*10
 const out=fine.getContext('2d')
 out.imageSmoothingEnabled=true
 out.drawImage(coarse,0,0,fine.width,fine.height)
}
function overlay(){
 const [a,b,c]=values[index]
 let result='',art=''
 if(index===0){
   art=resolution()
   result='Izquierda · 10 m en bloques<br>Derecha · 1 m interpolado, sin detalle nuevo'
 } else if(index===1){
   const inner=inset(a), free=measure(inner)
   art='<path fill-rule="evenodd" fill="#ff99568c" d="M'+pointsText(points)+'Z M'+pointsText(inner)+'Z"/>'+polygon(inner,'none','white')
   result='Interior ≈ '+fmt(free)+' m²<br>Franja ≈ '+fmt(area-free)+' m²'
 } else if(index===2){
   const f=(1-a/100)*b/100
   const shape=points.map(p=>p.map(v=>v*Math.sqrt(f)))
   art=polygon(shape,'url(#stripes)','white')
   result='Huella ≈ '+fmt(area*f)+' m²<br>Área en '+c+(c===1?' piso':' pisos')+' ≈ '+fmt(area*f*c)+' m²'
 } else {
   const alert=a<c && b<c
   art=polygon(points,alert?'#ef752358':'#38bea838','none')
   result=alert?'Revisar en campo · dos valores bajos':'Sin alerta · faltan dos valores bajos consecutivos'
 }
 $('result').innerHTML=result
 return art
}
function draw(){
 const W=plot.clientWidth,H=plot.clientHeight
 if(!W||!H)return
 const compact=W<490
 scale=Math.min(W/272,H/202)*zoom
 const vw=W/scale,vh=H/scale
 const left=-vw/2+offset[0],top=-vh/2+offset[1]
 plot.setAttribute('viewBox',[left,top,vw,vh].join(' '))
 const size=compact?10:13
 let svg='<defs><clipPath id="inside"><polygon points="'+pointsText(points)+'"/></clipPath><pattern id="stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="#0c685cbb"/><path d="M0 0v6" stroke="#ccfff5" stroke-width="1.4"/></pattern></defs>'
 const thematic=!sim&&index!==0
 svg+=picture(layers[0][2],photo,1,'contrast('+contrast+')')
 if(thematic)svg+=picture(layers[index][2],regional,alpha,'',true)
 svg+='<path fill="#0a201f44" fill-rule="evenodd" d="M'+left+' '+top+'h'+vw+'v'+vh+'h-'+vw+'Z M'+pointsText(points)+'Z"/>'
 if(sim)svg+=overlay()
 svg+=polygon(points,'none','#152821a0',compact?4:5)+polygon(points,'none','#ffdb50',compact?2:2.8)
 if($('compare').checked)svg+=polygon(reference.map(project),'none','#85faff',2,'stroke-dasharray="'+5/scale+' '+3/scale+'"')
 if($('vertices').checked){
   svg+=points.map(([x,y],i)=>'<g transform="translate('+x+' '+y+') scale('+1/scale+')"><circle r="'+size+'" fill="#ffdc63" stroke="#26352e" stroke-width="1.5"/><text y=".35em" fill="#162d26" font-family="Arial" font-size="'+size+'" font-weight="700" text-anchor="middle">'+'ABCD'[i]+'</text></g>').join('')
 }
 plot.innerHTML=svg
 if(sim&&index===0)sample()
 const meters=[100,50,20,10,5,2,1].find(n=>n*scale<W*.18)||1
 $('rule').style.width=meters*scale+'px'
 $('scale').textContent='≈ '+meters+' m'
 $('mode').textContent=sim?'Simulación · '+['Resolución','Franja','Huella','Alerta'][index]:layers[index][0]
 $('credit').textContent=$('compare').checked?'Amarillo · v13 / Cian · ficha':thematic?'Copernicus · IGAC':'IGAC · WGS84'
 if($('region'))$('region').textContent=zoom<.5?'Volver al lote':'Ver entorno'
}
function fit(){
 zoom=1
 offset=[0,0]
 draw()
}
function magnify(mult){
 zoom=Math.max(!sim && index!==0 ? .16 : .92,Math.min(5,zoom*mult))
 draw()
}
$('plus').onclick=()=>magnify(1.45)
$('minus').onclick=()=>magnify(1/1.45)
$('fit').onclick=fit
for(const id of ['vertices','compare'])$(id).onchange=draw
plot.onpointerdown=e=>{
 plot.setPointerCapture(e.pointerId)
 drag=[e.clientX,e.clientY,...offset]
}
plot.onlostpointercapture=()=>drag=null
plot.onpointermove=e=>{
 if(!drag)return
 offset=[0,1].map(i=>{
   const lim=(i?83:110)
   return Math.max(-lim,Math.min(lim,drag[i+2]+(drag[i]-(i?e.clientY:e.clientX))/scale))
 })
 draw()
}
new ResizeObserver(draw).observe(plot)
function slider([label,min,max,val,unit,step=1],k){
 return '<label class="rangehead" for="r'+k+'">'+label+' <output id="out'+k+'">'+fmt(val,step===1?0:2)+unit+'</output></label><input type="range" id="r'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">'
}
function select(isSim,which=0){
 if($('cenital').hidden)$('viewModes').querySelector('[aria-controls="cenital"]').click()
 sim=isSim
 index=which
 $('layers').setAttribute('aria-pressed',!sim)
 $('process').setAttribute('aria-pressed',sim)
 const list=sim?workflows:layers
 $('options').innerHTML=list.map(([name,res,file],i)=>'<button class="row" aria-pressed="'+(index===i)+'">'+(sim?'<span class="num">0'+(i+1)+'</span>':'<img alt="" src="'+file+'">')+'<span>'+name+'<small>'+res+'</small></span></button>').join('')
 ;[...$('options').children].forEach((b,i)=>b.onclick=()=>{select(sim,i);$('options').children[i].focus({preventScroll:true})})
 const item=list[index]
 const fields=sim?params[index].map((p,k)=>p.map((v,j)=>j===3?values[index][k]:v)):[index?['Opacidad',0,100,Math.round(alpha*100),' %']:['Contraste de la foto',80,145,Math.round(contrast*100),' %']]
 let legend=''
 if(!sim&&index===1){
   legend='<div class="legend">'+['Árboles','Pastos','Cultivos','Construido','Arbustos'].map((n,i)=>'<span><i style="background:#'+['006400','eeee38','f096ff','fa0000','ffbb22'][i]+'"></i>'+n+'</span>').join('')+'</div>'
 }else if(!sim&&index>1){
   legend='<div class="ramp" style="background:linear-gradient(90deg,'+(index===2?'#eee,#7dce78,#006400':'#440154,#31688e,#35b779,#fde725')+')"></div><div class="rangehead">'+(index===2?'0 %<span>100 %</span>':'Mínimo local<span>Máximo local</span>')+'</div>'
 }
 $('detail').innerHTML='<h3>'+item[sim?0:3]+'</h3><p>'+item[sim?2:4]+'</p>'+legend+fields.map(slider).join('')+(sim?'<div class="result" id="result" aria-live="polite"></div>':index?'<button id="region" class="primary">Ver entorno</button>':'')
 fields.forEach((p,k)=>$('r'+k).oninput=e=>{
   const val=Number(e.target.value)
   $('out'+k).textContent=fmt(val,p[5]?2:0)+p[4]
   if(sim)values[index][k]=val
   else if(index)alpha=val/100
   else contrast=val/100
   draw()
 })
 if($('region'))$('region').onclick=()=>{
   if(zoom<.5)fit()
   else {zoom=.16;offset=[0,0];draw()}
 }
 fit()
}
$('layers').onclick=()=>select(false)
$('process').onclick=()=>select(true)
select(false)

function modal(title,html){
 $('caption').textContent=title
 $('content').innerHTML=html
 $('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
$('coords').onclick=()=>modal('Control de vértices · WGS84',
 '<p><b>'+source+'</b> en amarillo. La última columna mide la distancia entre cada vértice y su equivalente en la otra fuente. Ningún control cambia las coordenadas.</p>'+
 '<table><thead><tr><th>Punto</th><th>'+source+'<br>Latitud, longitud</th><th>'+other+'<br>Latitud, longitud</th><th>Δ</th></tr></thead><tbody>'+
 base.map(([lon,lat],i)=>'<tr><th>'+'ABCD'[i]+'</th><td>'+lat.toFixed(6)+', '+lon.toFixed(6)+'</td><td>'+reference[i][1].toFixed(6)+', '+reference[i][0].toFixed(6)+'</td><td>'+fmt(delta[i],1)+' m</td></tr>').join('')+
 '</tbody></table><p>'+lengths.map((l,i)=>'ABCD'[i]+'–'+'ABCD'[next(i)]+' ≈ '+fmt(l)+' m').join(' · ')+'</p>'+
 '<p>Área calculada ≈ '+fmt(area)+' m². La ficha de ubicación reporta unos 24.800 m². No se ajustó el polígono para forzar la coincidencia. Se requiere un levantamiento para delimitar ambos predios.</p>')
$('download').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(geoJSON(),null,2)],{type:'application/geo+json'}))
 a.download='Lote-Jardin-WGS84.geojson'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const gallery=[['pdf-p2-1.png','Cuadrícula de Google Earth'],['pdf-p2-0.png','Detalle de los vértices'],['pdf-p3-2.png','Centro en Google Maps'],['pdf-p4-3.png','Vista oblicua de Jardín']]
gallery.forEach(([file,name])=>{
 const b=document.createElement('button')
 b.innerHTML='<img loading="lazy" src="'+file+'" alt="">'+name+' ↗'
 b.onclick=()=>modal(name,'<a href="'+file+'" target="_blank" rel="noopener"><img src="'+file+'" alt="'+name+'"></a>')
 $('gallery').append(b)
})
const roles=[
 ['Geoespacial','¿Dónde está el lote y cuánto mide?','Calcula el área y el perímetro, compara las dos fuentes y exporta un único anillo WGS84.','Cuatro vértices, ortofoto IGAC y capas de contexto.','Tabla de diferencias y GeoJSON aproximado.','Topografía verifica linderos y el registro de cada imagen antes de replantear en campo.','Ver coordenadas',-1],
 ['Coordinación','¿Qué falta para decidir?','Detecta discrepancias entre la ficha y el visor y señala qué resultados dependen de la superficie.','Ficha de ubicación y vértices del visor v13.','Diferencia máxima de '+fmt(Math.max(...delta),1)+' m. Revisar el área antes de fijar huella y presupuesto.','La Cooperativa y LAB-DCJ documentan la fuente aprobada y la fecha.','Comparar límites',-2],
 ['Normativa','¿Cómo afectaría una franja al área útil?','Ensaya distancias uniformes a los bordes. Necesita cartografía de zonas, taludes y artículos vigentes para estudiar restricciones reales.','Contorno exterior y distancia elegida.','Área de la franja y superficie interior. Es un supuesto geométrico.','Planeación y el equipo técnico verifican la norma y las distancias en terreno.','Probar franja',1],
 ['Diseño','¿Qué superficie ocuparía el proyecto?','Combina cesión, ocupación y pisos. Dibuja una huella proporcional dentro del contorno.','Área calculada y tres parámetros editables.','Huella y superficie acumulada. Faltan accesos, patios, pendientes y diseño arquitectónico.','Arquitectura contrasta el esquema con topografía y normas.','Simular huella',2],
 ['Economía','¿Qué superficie alimenta el presupuesto?','Compara escenarios de superficie bruta para preparar el cuadro de costos. Falta integrar precios, áreas vendibles y costos por etapa.','Huella, pisos y supuestos de ocupación.','Superficie bruta simulada. La rentabilidad queda pendiente del modelo económico.','El equipo financiero concilia superficies y revisa supuestos con la Cooperativa.','Variar superficie',2],
 ['Obra','¿Cuándo conviene visitar el lote?','Ensaya una alerta que exige dos lecturas bajas seguidas. Para monitorear obra se necesitan escenas despejadas y registros de campo.','Dos lecturas ficticias y un umbral configurable.','Aviso de revisión. El índice por sí solo no acredita avance de obra.','La interventoría contrasta la señal con bitácoras y fotografías.','Ensayar alerta',3],
 ['Relación','¿Qué detalle podemos mostrar a la comunidad?','Ayuda a explicar por qué un píxel más pequeño puede seguir representando la misma información.','Ortofoto y comparación de muestreo.','Vista comparativa para la reunión. La atención automática y el registro de consultas están pendientes.','El equipo social revisa la explicación y autoriza lo que se comparte.','Comparar detalle',0]
]
function role(i){
 const [name,title,description,input,output,owner,action,id]=roles[i]
 ;[...$('roles').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 $('job').innerHTML='<span class="label">'+name+' · '+(id<0?'Cálculo local':i===4||i===6?'Apoyo parcial':'Simulación')+'</span><h3>'+title+'</h3><p>'+description+'</p><dl><dt>Datos de entrada</dt><dd>'+input+'</dd><dt>Resultado</dt><dd>'+output+'</dd><dt>Revisión</dt><dd>'+owner+'</dd></dl><button class="primary" id="action">'+action+' ↗</button>'
 $('action').onclick=()=>{
   if(id===-1){$('coords').click();return}
   $('compare').checked=id===-2
   select(id>=0,Math.max(0,id))
   document.querySelector('.desk').scrollIntoView({block:'start'})
 }
}
roles.forEach(([name],i)=>{
 const b=document.createElement('button')
 b.textContent='0'+(i+1)+'   '+name
 b.onclick=()=>role(i)
 $('roles').append(b)
})
role(0)
function openRoute(){
 const route=location.hash.slice(1)
 if(route==='vertices')$('coords').click()
 if(route==='comparar'){
   $('compare').checked=true
   select(false)
 }
 const tool=['resolucion','franja','huella','alerta'].indexOf(route)
 if(tool>=0)select(true,tool)
}
window.addEventListener('hashchange',openRoute)
openRoute()
