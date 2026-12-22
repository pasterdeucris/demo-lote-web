;(()=>{
 'use strict'
 const root=document.createElement('div')
 root.id='lot-chat'
 const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
 root.innerHTML='<button id="ask-open" aria-label="Preguntar al lote" aria-expanded="false" aria-controls="ask-panel">'+icon('M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M7 9h9 M7 13h6')+'<span>Preguntar al lote</span></button>'+
 '<div id="ask-panel" role="dialog" aria-label="Consultas sobre el lote" hidden>'+
 '<div class="ask-head"><div><b>Asistente del lote</b><span id="ask-state"></span></div>'+
 '<button id="ask-start" hidden>Activar IA</button><button id="ask-reset" aria-label="Nueva conversación" title="Nueva conversación">'+icon('M4 4v6h6 M4 10a8 8 0 1 1 1 7')+'</button>'+
 '<button id="ask-close" aria-label="Cerrar chat">'+icon('M6 6l12 12 M6 18L18 6')+'</button></div>'+
 '<div id="ask-list" role="log" aria-live="polite"></div>'+
 '<form id="ask-form"><div><textarea id="ask-input" rows="1" maxlength="600" placeholder="Pregunta sobre el lote…" aria-label="Tu pregunta"></textarea>'+
 '<button id="ask-send" aria-label="Enviar pregunta" disabled>'+icon('M12 20V4 M5 11l7-7 7 7')+'</button></div>'+
 '<small>Verifica los datos antes de decidir.</small></form></div>'
 document.body.append(root)
 const panel=$('ask-panel'),open=$('ask-open'),log=$('ask-list'),input=$('ask-input'),send=$('ask-send')
 const local=location.protocol==='http:' && ['127.0.0.1:8878','localhost:8878'].includes(location.host)
 let previous='',pending=null,available=false,lastTopic='',lastYear=null,starting=false
 const start=$('ask-start')
 start.onclick=async()=>{
   starting=true
   start.hidden=true
   $('ask-state').textContent='Iniciando Qwen en este equipo…'
   let ok=false
   try{
     const r=await fetch('/chat/activar',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(205000)})
     ok=(await r.json()).ia
   }catch{}
   starting=false
   status(!!ok)
   if(!ok)$('ask-state').textContent='Sin IA · Revisa LM Studio'
 }
 function status(ok){
   if(starting)return
   available=ok
   start.hidden=!local||ok
   $('ask-state').textContent=ok?'IA local · Qwen 2.5 · Jardín':'Fichas del visor · Sin IA'
 }
 function toggle(show){
   panel.hidden=!show
   open.hidden=show
   open.setAttribute('aria-expanded',String(show))
   if(!show){open.focus({preventScroll:true});return}
   adjust()
   if(innerWidth>650)input.focus({preventScroll:true})
   if(starting)return
   if(local){
     if(!available)$('ask-state').textContent='Conectando con la IA local…'
     fetch('/chat/estado',{cache:'no-store',signal:AbortSignal.timeout(5000)})
       .then(r=>r.json()).then(r=>status(!!r.ia)).catch(()=>status(false))
   }else status(false)
 }
 function add(parent,tag,content,cls=''){
   const el=document.createElement(tag)
   el.textContent=content
   el.className=cls
   parent.append(el)
   return el
 }
 function adjust(){
   input.style.height='auto'
   input.style.height=Math.min(90,input.scrollHeight)+'px'
   send.disabled=!!pending||!input.value.trim()
 }
 function reset(){
   pending?.abort()
   pending=null
   previous=lastTopic=input.value=''
   lastYear=null
   log.replaceChildren()
   const hello=add(log,'div','','ask-reply')
   add(hello,'strong','¿Qué quieres saber del lote?')
   add(hello,'div','Puedo explicar las medidas, comparar años y calcular escenarios con el límite del visor v13.')
   const chips=add(log,'div','','ask-prompts')
   for(const q of ['¿Cuánto mide el lote?','¿Qué cambió entre 2016 y 2026?','¿Qué queda con una franja de 10 m?','¿De cuándo es la foto de Esri?']){
     add(chips,'button',q).onclick=()=>ask(q)
   }
   adjust()
 }
 const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const num=n=>fmt(n,3)
 const date=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'sin fecha confirmada'
 const findYear=y=>yearsDCJ.find(d=>d.year===y)
 const land='Jardín, Antioquia, Colombia. Polígono v13 de cuatro vértices en WGS84. Área ≈ '+fmt(area)+' m² ('+fmt(area/10000,3)+' ha). Perímetro ≈ '+fmt(perimeter)+' m. Incertidumbre de posición de 10 a 15 m. No certifica linderos.'
 const limits='Diferencia con la ficha por vértice: '+delta.map((n,i)=>'ABCD'[i]+' '+fmt(n,1)+' m').join(', ')+'. El cálculo conserva los vértices del visor v13.'
 const yearly=d=>d.year+' · NDVI mediano aproximado del lote '+num(d.lot)+' y del casco urbano de Jardín '+num(d.city)+'.'
 const dates=d=>'Edición de Esri del '+date(d.release)+'. Captura en el centro del lote: '+date(d.shot)+'.'
 const urban=yearsDCJ.filter(d=>d.built!=null)
 const urbanTrend='En el entorno de 349 ha, la superficie clasificada como construida pasó de '+urban[0].built+' ha en '+urban[0].year+' a '+urban.at(-1).built+' ha en '+urban.at(-1).year+'. Es una medida del entorno, no de obras dentro del lote.'
 const ndvi='El NDVI estima el verdor de la vegetación. Las medianas aproximadas provienen del estudio LAB-DCJ con 100 escenas, no de la única foto anual mostrada.'
 const images='El historial y el video muestran solo Esri Wayback. Hay capturas confirmadas de 2010, 2016 y 2023. Algunas ediciones reutilizan fotografías. El indicador de vegetación usa Sentinel-2. La ortofoto IGAC no tiene fecha confirmada.'
 function history(year){
   $('year').value=year
   $('year').dispatchEvent(new Event('input'))
   $('historia').scrollIntoView()
 }
 function facts(question){
   const q=clean(question), picked=Number($('year').value)
   const yrs=[...new Set((q.match(/\b(?:19|20)\d{2}\b/g)||[]).map(Number))]
   const follow=/^[¿\s]*(y |entonces|tambien|ese |esa |en |por que|que significa|explica|ahora)/.test(q)
   const year=yrs.at(-1)??(follow&&lastYear?lastYear:picked)
   const d=findYear(year)
   const [cession,occupancy,floors]=values[2], footprint=area*(1-cession/100)*occupancy/100
   const building='Simulación con cesión del '+cession+' %, ocupación neta del '+occupancy+' % y '+floors+' pisos. Huella ≈ '+fmt(footprint)+' m². Superficie acumulada ≈ '+fmt(footprint*floors)+' m². Requiere validación de Planeación.'
   const brief=['Distrito Caficultor de Jardín, Antioquia. Cooperativa de Caficultores de Andes. Se usa un contorno conjunto v13. No hay precios, licencias ni datos en vivo.']
   let card='',source='Visor v13',link='',run,topic=''
   const span=/decada|diez anos|10 anos|historia|cambio|evolu|tendencia|periodo/.test(q)
   if(yrs.some(y=>!findYear(y))){
     card='La serie anual abarca de 2016 a 2026. No hay mediciones anuales fuera de ese intervalo.'
     source='Serie LAB-DCJ'
   }else if(/precio|cuesta|valor comercial|avaluo|rentab|presupuest|dinero|vale el|licencia|permitid|se puede construir|puedo construir|legal|norma vigente/.test(q)){
     card='El visor no contiene avalúos, precios ni permisos. Los escenarios de ocupación son hipotéticos. Para establecer qué se puede construir, consulta la norma vigente con Planeación de Jardín.'
     source='Alcance del visor'
   }else if(/franja|retiro|retranqueo/.test(q)||(follow&&lastTopic==='franja'&&/\d+\s*m\b/.test(q))){
     topic='franja'
     const m=q.match(/(-?\d+(?:[.,]\d+)?)\s*(?:m\b|metros?\b)/)||q.match(/(?:franja|retiro|de|con)\s+(-?\d+(?:[.,]\d+)?)/)
     const dist=m?Number(m[1].replace(',','.')):values[1][0]
     if(dist<0||dist>40)card='El simulador admite franjas interiores de 0 a 40 m.'
     else{
       const left=measure(inset(dist))
       card='Con '+fmt(dist,Number.isInteger(dist)?0:2)+' m hacia dentro de cada borde quedan ≈ '+fmt(left)+' m². La franja ocupa ≈ '+fmt(area-left)+' m². Es una simulación geométrica, sin efecto normativo.'
       if(Number.isInteger(dist)){
         link='Ver franja en el mapa'
         run=()=>{values[1][0]=dist;select(true,1);document.querySelector('.desk').scrollIntoView()}
       }
     }
     source='Simulador de franja · v13'
   }else if(/huella|ocupacion|cesion|pisos|edificab/.test(q)){
     card=building
     source='Simulación actual · Huella y pisos'
     link='Ajustar escenario'
     run=()=>{select(true,2);document.querySelector('.desk').scrollIntoView()}
   }else if(/vertice|coordenada|lindero|limite|ficha|desfase/.test(q)){
     card=limits
     if(/coordenada/.test(q))card+='\nWGS84 (longitud, latitud)\n'+base.map((xy,i)=>'ABCD'[i]+' · '+xy.join(', ')).join('\n')
     link='Abrir coordenadas'
     run=()=>$('coords').click()
   }else if(/oblic|parque principal|capas (en )?(3d|perspectiva)|separar (las )?capas/.test(q)){
     topic='vista'
     const stack=/3d|perspectiva|capas|cpaas/.test(q)||(!/foto|google earth|parque/.test(q)&&/oblic/.test(q))
     card=stack?'En «Oblicua con capas» puedes separar la ortofoto, las copas de los árboles, la cobertura y la vegetación. La separación es ilustrativa y no mide elevaciones.':'Pulsa «Abrir foto oblicua» y elige «Lote» o «Parque principal» para acercarte. El lote aparece en azul y el parque en amarillo. La captura recorta el borde inferior del lote. Consulta los cuatro vértices en la vista cenital.'
     source=stack?'Capas del visor v13':'Google Earth · Figura 4'
     link=stack?'Abrir oblicua con capas':'Abrir foto oblicua'
     run=()=>{const bar=$('viewModes');if(stack)$('planeReset').click();bar.querySelector(stack?'[aria-controls="perspectiva"]':'[aria-controls="oblicua"]').click();bar.scrollIntoView()}
   }else if(/compar|desliza|ver dos/.test(q)&&/como|puedo|desliza/.test(q)){
     card='En «Diez años en el lote», selecciona «Comparar años». Elige la edición izquierda en el menú y la derecha en la línea de tiempo. Desliza la barra sobre el mapa y revisa las fechas de captura, porque dos ediciones pueden usar la misma fotografía.'
     source='Esri Wayback'
     link='Comparar ediciones de Esri'
     const first=yrs[0]??2016, second=yrs[1]??(first===2026?2016:2026)
     run=()=>{history(second);$('double').click();$('baseline').value=yearsDCJ.findIndex(t=>t.year===first);$('baseline').dispatchEvent(new Event('change'))}
   }else if(/esri|foto|satelit|sentinel|captura|imagen|pix(e|é)l|resolucion|ortofoto/.test(q)||(follow&&lastTopic==='foto'&&yrs.length)){
     topic='foto'
     card=(yrs.length?yrs:[year]).slice(0,3).map(y=>dates(findYear(y))).join('\n')
     if(/pixel|resolucion|igac|ortofoto|sentinel/.test(q))card+='\n'+images
     source='Esri Wayback'
     link='Ver Esri · '+year
     run=()=>history(year)
   }else if(/urban|construid/.test(q)&&!(/ndvi|vegetacion/.test(q))){
     topic='urbano'
     card=yrs.length===1?(d.built!=null?d.year+' · '+d.built+' de 349 ha clasificadas como construidas en el entorno urbano.':'Sin superficie construida clasificada para este año.'):urbanTrend
     source='LAB-DCJ · Diapositiva 6'
   }else if(yrs.length||span||/ndvi|vegetacion|verde|verdor|ano actual/.test(q)){
     topic='serie'
     const list=yrs.length?yrs:span?[2016,2026]:[year]
     const sorted=yearsDCJ.slice().sort((a,b)=>a.lot-b.lot)
     if(/mayor|maxim|menor|minim|mas verde|menos verde/.test(q)&&!yrs.length){
       card='Mínimo del lote: '+yearly(sorted[0])+'\nMáximo del lote: '+yearly(sorted.at(-1))
     }else{
       card=list.slice(0,11).map(y=>yearly(findYear(y))).join('\n')
       if(list.length===2){
         const diff=findYear(list[1]).lot-findYear(list[0]).lot
         card+='\nVariación del lote: '+(diff>0?'+':'')+num(diff)+'.'
       }
     }
     if(/que (es|significa)|explica/.test(q))card+='\n'+ndvi
     source='LAB-DCJ · Diapositiva 16'
     link='Ver historia · '+list.at(-1)
     run=()=>history(list.at(-1))
   }else if(/mide|area|perimetro|tamano|hectarea|superficie|ubic|donde|extension|metros cuadrados|dimension/.test(q)){
     card=land
     link='Ver medidas y vértices'
     run=()=>$('coords').click()
   }else if(/agente|equipo|rol\b/.test(q)){
     card=roles.map(r=>r[0]+' · '+r[1]).join('\n')
     source='Equipo del visor'
     link='Explorar agentes'
     run=()=>$('equipo').scrollIntoView()
   }else{
     brief.push(land,limits,'Vista: '+(sim?workflows:layers)[index][0]+'. Historia seleccionada: Esri '+picked+'.',
       dates(findYear(picked)),images,ndvi,urbanTrend,building,...yearsDCJ.map(yearly),...layers.map(l=>l[0]+' '+l[1]),...workflows.map(w=>w[0]+' '+w[2]))
   }
   if(topic==='serie')brief.push(ndvi,'El casco urbano es una zona externa distinta del lote.',
     card.includes('Variación')?'Describe la tendencia del verdor sin repetir las cifras.':'Describe el contraste de verdor entre las dos zonas del mismo año. Una sola medición no indica aumento ni disminución.')
   if(topic==='foto')brief.push(images,'Una edición es solo una publicación. La fecha real es la de captura. Explica por qué pueden diferir.')
   if(topic==='franja')brief.push('Explica qué representa la superficie interior, sin repetir cifras ni asumir la existencia de normas.')
   if(card===land)brief.push('Explica cómo se calculó la superficie a partir de los vértices. Omite medidas y cifras.')
   lastTopic=topic
   lastYear=d?year:null
   // La ficha ya responde la consulta de fechas. Para la explicación separamos
   // las fechas de publicación de los metadatos de captura de cada tesela.
   let prompt=question,reference=card
   if(link==='Comparar ediciones de Esri'){
     prompt='¿Por qué es importante verificar la fecha de captura al comparar ediciones de Esri? Responde en una frase sobre la fotografía sin explicar la interfaz.'
     reference='La misma toma puede aparecer en varias ediciones. Contrasta las fechas de captura para evitar confundir diferencias de procesamiento con cambios físicos en el terreno.'
   }
   if(topic==='foto'&&/esri|captura|fecha|cuando/.test(q)&&!(/pixel|resolucion|igac/.test(q))){
     prompt='¿Por qué una edición nueva de Esri Wayback puede mostrar una imagen más antigua? Explica el significado de publicación y captura sin mencionar fechas concretas.'
     reference='La publicación de una edición del mapa y la toma de la fotografía son eventos distintos. Esri puede reutilizar una fotografía anterior.'
   }
   if(topic==='franja'&&card.includes('hacia dentro')){
     prompt='Explica en una frase cómo se calcula en el mapa el polígono más pequeño al desplazar cada borde hacia dentro. Solo habla de geometría.'
     reference='El simulador traza paralelas interiores a los lados del lote. Al cruzar las rectas vecinas se obtienen los vértices del polígono reducido. El límite original sigue fijo.'
   }
   return {card,source,link,run,prompt,reference,guide:topic==='vista',context:brief.join('\n').slice(0,4800)}
 }
 async function ask(question){
   if(!question||pending)return
   const controller=new AbortController()
   pending=controller
   log.querySelector('.ask-prompts')?.remove()
   add(log,'div',question,'ask-me')
   input.value=''
   adjust()
   const {card,source,link,run,context,prompt,reference,guide}=facts(question)
   const wait=add(log,'div',card,'ask-reply')
   const note=add(wait,'div',local?'Consultando la IA local…':'','ask-fact')
   if(link)add(wait,'button',link+' ↗').onclick=()=>{toggle(false);run()}
   log.scrollTop=log.scrollHeight
   const timeout=setTimeout(()=>controller.abort(),72000)
   let answer='',busy=false,connected=false
   try{
     if(local&&!guide){
       const response=await fetch('/chat/preguntar',{method:'POST',headers:{'Content-Type':'application/json'},
         signal:controller.signal,body:JSON.stringify({pregunta:prompt,contexto:context,ficha:reference,anterior:prompt===question?previous:''})})
       const data=await response.json()
       busy=data.error==='ocupado'
       answer=(data.texto||'').replace(/\*\*/g,'').trim()
       connected=!!answer
       // Conserva los separadores decimales y de millares de las mediciones del visor.
       answer=answer.replace(/\b\d+[.,]\d+\b/g,n=>{
         const other=n.replace(/[.,]/,c=>c===','?'.':',')
         return !card.includes(n)&&card.includes(other)?other:n
       })
       if(card.includes('NDVI mediano')&&!card.includes('Variación')){
         answer=answer.split(/(?<=[.!?])\s+/).filter(s=>!/aument[oó]|disminuy|subi[oó]|baj[oó]|decreci[oó]/i.test(s)).join(' ')
       }
       if(card.includes('casco urbano')&&/centro (del lote|del predio|de la parcela)/i.test(answer))answer=''
       if(reference!==card&&/\b(?:19|20)\d{2}\b|franja exterior|cultivo|obligatori/i.test(answer))answer=''
     }
   }catch{}finally{clearTimeout(timeout)}
   if(pending!==controller)return
   pending=null
   if(!guide)status(connected||busy)
   if(card&&answer)note.textContent=answer
   else if(card)note.remove()
   else wait.textContent=answer
   if(!card&&!answer)wait.textContent='No encuentro una ficha para esa pregunta. Prueba con el área, una franja en metros o la vegetación de un año entre 2016 y 2026.'
   add(wait,'small',(guide?'Guía del visor':answer?'IA local · Qwen':connected?'Solo ficha del visor':busy?'IA ocupada · Sin IA':'Sin IA')+' · '+(card?source:'Datos del visor'))
   previous=(question+'\n'+(card||answer)).slice(0,1000)
   adjust()
   log.scrollTop=log.scrollHeight
 }
 open.onclick=()=>toggle(true)
 $('ask-close').onclick=()=>toggle(false)
 $('ask-reset').onclick=()=>{reset();input.focus()}
 $('ask-form').onsubmit=e=>{e.preventDefault();ask(input.value.trim())}
 input.oninput=adjust
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value.trim())}}
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)toggle(false)})
 reset()
 if(location.hash==='#chat')toggle(true)
 window.addEventListener('hashchange',()=>{if(location.hash==='#chat')toggle(true)})
})()
