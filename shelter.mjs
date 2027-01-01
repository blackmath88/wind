// LV95 east goes right, south goes down. Meteorological bearings point upwind.
export function sample(tree, degrees, roofAt) {
  const [x,z,base,height] = tree
  let open=0, section=[], nearest=null
  for(const offset of [-12,-6,0,6,12]){
    const a=(degrees+offset)*Math.PI/180
    let highest=0
    for(let d=1;d<=100;d++){
      const roof=roofAt(x+d*Math.sin(a),z-d*Math.cos(a))
      highest=Math.max(highest,roof)
      if(!offset){
        section.push(roof)
        if(!nearest && roof>0) nearest={d,above:roof-base}
      }
    }
    for(let level=4;level<=8;level++) if(base+height*level/8>highest)open++
  }
  return {open:open/25,section,nearest}
}
export function pressure(mean,open,f){
  return .5*1.225*(mean/3.6)**2*(open+(1-open)*f*f)
}
