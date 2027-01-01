import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import data from './scene.json'
import {sample,pressure} from './shelter.mjs'

const $=id=>document.getElementById(id)
const put=(id,value)=>$(id).textContent=value
const {trees,buildings,wind,terrain}=data
const canvas=$('city'),scene=new T.Scene()
if(!canvas.getContext('webgl2',{antialias:true}))put('error','Open this file in a browser with WebGL 2 enabled.')
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
scene.background=new T.Color(0xdde5dd)
scene.fog=new T.Fog(0xdde5dd,460,1120)
const camera=new T.PerspectiveCamera(39,1,.5,3000)
const controls=new OrbitControls(camera,canvas)
controls.maxPolarAngle=1.46
controls.minDistance=35
controls.maxDistance=1450
const sun=new T.DirectionalLight(0xfff5df,2.15)
sun.position.set(300,550,230)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-230,right:230,top:230,bottom:-230,near:5,far:1200})
sun.shadow.normalBias=.42
scene.add(sun.target)
scene.add(sun,new T.HemisphereLight(0xf2f9ff,0xacb5bf,1.79))
const material=color=>new T.MeshStandardMaterial({color,flatShading:true,side:T.DoubleSide})
const mesh=(geometry,color)=>{
  const m=new T.Mesh(geometry,material(color))
  m.castShadow=m.receiveShadow=true
  scene.add(m)
  return m
}
// Rasterise the same simplified roof outlines used for the visible 3D mesh.
const grid=document.createElement('canvas')
grid.width=grid.height=2000
const g=grid.getContext('2d')
g.scale(2,2)
const blocks=[]
for(const [roof,base,rings] of buildings.slice().sort((a,b)=>a[0]-b[0])){
  g.beginPath()
  const paths=rings.map(r=>{
    g.moveTo(...r[0])
    r.forEach(p=>g.lineTo(...p))
    g.closePath()
    return r.map(([x,z])=>new T.Vector2(x,-z))
  })
  const level=Math.round(roof*2)
  g.fillStyle='rgb('+level+',0,0)'
  g.fill('evenodd')
  const shape=new T.Shape(paths[0])
  shape.holes=paths.slice(1).map(p=>new T.Path(p))
  const geo=new T.ExtrudeGeometry(shape,{depth:roof-base+1,bevelEnabled:false})
  geo.rotateX(-Math.PI/2).translate(0,base-1,0)
  blocks.push(geo)
}
const raster=g.getImageData(0,0,2000,2000).data
function roofAt(x,z){
  const i=4*(2000*Math.floor(z*2)+Math.floor(x*2))
  return raster[i+3]>=128?raster[i]/2:0
}
const urban=mesh(mergeGeometries(blocks),0xd0caba)
const edges=new T.LineSegments(new T.EdgesGeometry(urban.geometry,30),new T.LineBasicMaterial({color:0x354948,transparent:true,opacity:.19}))
scene.add(edges)
const land=new T.PlaneGeometry(900,895,180,179)
land.rotateX(-Math.PI/2).translate(450,0,547.5)
terrain.flat().forEach((y,i)=>land.attributes.position.setY(i,y/10))
land.computeVertexNormals()
const map=document.createElement('canvas')
map.width=map.height=2048
const ctx=map.getContext('2d')
ctx.scale(2048/900,2048/895)
ctx.translate(0,-100)
ctx.fillStyle='#b5beaa'
ctx.fillRect(0,100,900,900)
for(const [polys,color] of [[data.roads,'#929f99'],[data.water,'#59979d']]){
  ctx.fillStyle=color
  for(const poly of polys){
    ctx.beginPath()
    for(const ring of poly){
      ctx.moveTo(...ring[0])
      ring.forEach(p=>ctx.lineTo(...p))
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }
}
const texture=new T.CanvasTexture(map)
texture.colorSpace=T.SRGBColorSpace
mesh(land,0xffffff).material.map=texture
function instances(geo,color){
  const obj=new T.InstancedMesh(geo,material(color),trees.length)
  obj.castShadow=obj.receiveShadow=true
  scene.add(obj)
  return obj
}
const crowns=instances(new T.IcosahedronGeometry(1,1),0xffffff)
const trunks=instances(new T.CylinderGeometry(.15,.28,1,6),0x514637)
const dummy=new T.Object3D()
trees.forEach(([x,z,b,h],i)=>{
  const radius=Math.min(5.4,h*.255)
  dummy.position.set(x,b+h*.75,z)
  dummy.scale.set(radius,h*.28,radius*.94)
  dummy.rotation.y=i
  dummy.updateMatrix()
  crowns.setMatrixAt(i,dummy.matrix)
  dummy.position.y=b+h*.3
  dummy.scale.set(1,h*.6,1)
  dummy.updateMatrix()
  trunks.setMatrixAt(i,dummy.matrix)
})
const ring=mesh(new T.TorusGeometry(1,.055,6,64),0xffcd49)
ring.castShadow=false
ring.rotation.x=Math.PI/2
ring.material=new T.MeshBasicMaterial({color:0xffec69,depthTest:false,transparent:true})
ring.renderOrder=5
const guide=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:0x183535,dashSize:2,gapSize:1,transparent:true,depthTest:false}))
guide.renderOrder=4
scene.add(guide)
let selected=trees.findIndex(t=>t[6]==='BS016287')
if(selected<0)selected=0
let results,record
const time=$('time'),angle=$('angle')
time.max=wind.length-1
time.value=wind.findIndex(w=>w[3]===Math.max(...wind.map(a=>a[3])))
const render=()=>renderer.render(scene,camera)
controls.addEventListener('change',render)
function view(close){
  const [x,z,b,h]=trees[selected]
  controls.target.set(x,b+h*.6,z)
  camera.position.copy(controls.target).add(close?new T.Vector3(-88,93,53):new T.Vector3(-220,380,180))
  controls.update()
  render()
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  render()
}
new ResizeObserver(resize).observe(canvas)
function scenario(){
  const f=+$('loss').value/100
  const q=pressure(record[2],results[selected].open,f)
  put('pressure',q.toFixed(1)+' Pa')
  put('assumption','Assume blocked areas retain '+Math.round(f*100)+'% of wind speed.')
}
function inspect(){
  const [x,z,b,h,name,street,id]=trees[selected]
  const {section,nearest,open}=results[selected]
  put('treeID',id)
  put('species',name||'Unknown species')
  put('street',street+' · ≈ '+h+' m tall')
  put('open',Math.round(open*100)+'% open rays')
  put('roof',nearest?'First roof at '+nearest.d+' m · '+nearest.above.toFixed(1)+' m relative to tree base.':'No building on the central ray.')
  const k=68/Math.max(24,h,...section.map(y=>y-b))
  let svg='<path d="M0 78H300" stroke="#79908f"/>'
  section.forEach((r,i)=>{
    if(r>b)svg+='<rect x="'+(266-i*2.65)+'" y="'+(78-(r-b)*k)+'" width="2.8" height="'+((r-b)*k)+'" fill="#728686"/>'
  })
  for(let l=4;l<=8;l++){
    const y=78-h*l/8*k
    const blocked=Math.max(...section)>=b+h*l/8
    svg+='<path d="M3 '+y+' H270" stroke="'+(blocked?'#64c6bf':'#ffc06a')+'" stroke-dasharray="4 3"/>'
  }
  $('profile').innerHTML=svg+'<path d="M272 78v-'+(h*k*.75)+'" stroke="#fff" stroke-width="2"/><ellipse cx="272" cy="'+(78-h*k*.75)+'" rx="10" ry="'+h*k*.28+'" fill="#f8edb0"/>'
  const a=angle.value*Math.PI/180
  sun.target.position.set(x,0,z)
  sun.position.set(x-245,450,z-195)
  ring.position.set(x,b+h*.77,z)
  ring.scale.setScalar(Math.max(4,Math.min(7,h*.32)))
  guide.geometry.dispose()
  guide.geometry=new T.BufferGeometry().setFromPoints([ring.position,new T.Vector3(x+100*Math.sin(a),ring.position.y,z-100*Math.cos(a))])
  guide.computeLineDistances()
  scenario()
  render()
}
function direction(){
  const a=+angle.value
  put('bearing',a+'° '+['N','NE','E','SE','S','SW','W','NW'][Math.round(a/45)%8])
  $('needle').style.transform='rotate('+a+'deg)'
  put('mode',a===record[1]?'Station direction':'Custom direction')
  results=trees.map((t,i)=>{
    const result=sample(t,a,roofAt)
    const color=new T.Color(0x007576).lerp(new T.Color(0x85ae61),Math.min(result.open*2,1))
    color.lerp(new T.Color(0xff791a),Math.max(0,result.open*2-1))
    crowns.setColorAt(i,color)
    return result
  })
  crowns.instanceColor.needsUpdate=true
  inspect()
}
function replay(){
  record=wind[time.value]
  const [utc,a,mean,gust]=record
  put('clock',String(+utc.slice(0,2)+1).padStart(2,'0')+utc.slice(2))
  put('speed',mean.toFixed(1))
  put('peak',' · '+gust.toFixed(1)+' gust')
  angle.value=a
  $('chart').innerHTML=[3,2].map((j,i)=>'<polyline fill="none" stroke="'+(i?'#83d9c3':'#ffc060')+'" points="'+wind.map((w,n)=>(300*n/time.max)+','+(45-w[j]*.41)).join(' ')+'"/>').join('')+'<path d="M'+300*time.value/time.max+' 0v46" stroke="white"/>'
  direction()
}
$('reset').onclick=replay
$('flip').onclick=()=>{angle.value=(+angle.value+180)%360;direction()}
angle.oninput=direction
time.oninput=replay
$('loss').oninput=scenario
$('focus').onclick=()=>view(true)
$('overview').onclick=()=>view(false)
$('next').onclick=()=>{selected=(selected+1)%trees.length;inspect();view(true)}
let start
canvas.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY])
canvas.addEventListener('pointerup',e=>{
  if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
  const rect=canvas.getBoundingClientRect()
  const ray=new T.Raycaster()
  ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
  const hit=ray.intersectObjects([crowns,urban])[0]
  if(hit?.object===crowns){selected=hit.instanceId;inspect()}
})
put('count',' · '+trees.length+' trees')
put('coverage',buildings.length+' footprint parts. '+data.missing+' further trees excluded for uncertain heights or later planting. Model area 900 × 900 m with 100 m buffer around trees.')
resize()
replay()
view(true)
