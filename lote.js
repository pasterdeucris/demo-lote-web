// Geometría WGS84, en orden [longitud, latitud].
const v13 = [[-75.823131,5.5994],[-75.8248,5.599895],[-75.824444,5.600968],[-75.822709,5.600392]]
const ficha = [[-75.82313,5.59939],[-75.82478,5.59987],[-75.82450,5.60097],[-75.82270,5.60041]]
for (const ring of [v13, ficha]) {
  ring.forEach(Object.freeze)
  Object.freeze(ring)
}
const base = v13
const reference = base === v13 ? ficha : v13
const source = base === v13 ? 'Visor v13' : 'Ficha del 21 dic 2026'
const other = base === v13 ? 'Ficha del 21 dic 2026' : 'Visor v13'
const mean = list => list.reduce((a,b)=>a+b,0)/list.length
const center = [0,1].map(i=>mean(base.map(p=>p[i])))
const rad = Math.PI/180
const e2 = 6.69437999014e-3
const w = 1-e2*Math.sin(center[1]*rad)**2
const units = [6378137*rad*Math.cos(center[1]*rad)/Math.sqrt(w),6378137*rad*(1-e2)/w**1.5]
const project = ([lon,lat]) => [(lon-center[0])*units[0],(center[1]-lat)*units[1]]
const points = base.map(project)
const distance = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const next = i=>(i+1)%4
const lengths = points.map((p,i)=>distance(p,points[next(i)]))
const perimeter = lengths.reduce((a,b)=>a+b)
const area = Math.abs(points.reduce((sum,[x,y],i)=>sum+x*points[next(i)][1]-y*points[next(i)][0],0))/2
const delta = points.map((p,i)=>distance(p,project(reference[i])))
// Ajuste lineal norte-arriba. Los controles de v13 calibran las imágenes,
// nunca modifican los vértices que se usan para los cálculos o la exportación.
function registration(controls) {
  const anchors = v13.map(project)
  const axes = [0,1].map(i=>{
    const x = anchors.map(p=>p[i]), y = controls.map(p=>p[i]/100)
    const dx = x.map(v=>v-mean(x))
    const slope = mean(dx.map((v,j)=>v*(y[j]-mean(y))))/mean(dx.map(v=>v*v))
    return [mean(x)-mean(y)/slope,1/slope]
  })
  return [axes[0][0],axes[1][0],axes[0][1],axes[1][1]]
}
const photo = registration([[72,84.3],[12.8,62.4],[25.7,15.7],[87.2,41.2]])
const regional = registration([[53.9,55],[43.7,52],[45.9,45.4],[56.5,48.9]])
function geoJSON(){
  return {type:'Feature',properties:{origen:source,fecha:'2026-12-21',
    precision_estimada_m:[10,15],area_aprox_m2:Math.round(area),perimetro_aprox_m:Math.round(perimeter),
    vertices:'A-B-C-D-A',uso:'Localización orientativa. Sin deslinde interno ni validez catastral.'},
    geometry:{type:'Polygon',coordinates:[[...base,base[0]]]}}
}
