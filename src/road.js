import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GROUND, HALF, LANE } from './track.js'

export function offset(p,w=0,h=0,f=0){
  return new T.Vector3(p.x+w*p.rx+h*p.ux+f*p.fx,p.y+w*p.ry+h*p.uy+f*p.fy,p.z+w*p.rz+h*p.uz+f*p.fz)
}
export function orient(object,p) {
  const m=new T.Matrix4().makeBasis(new T.Vector3(p.rx,p.ry,p.rz),new T.Vector3(p.ux,p.uy,p.uz),new T.Vector3(p.fx,p.fy,p.fz))
  object.quaternion.setFromRotationMatrix(m).normalize()
}
function paint(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function asphalt() {
  return paint(1024,1024,(c,w,h)=>{
    const data=c.createImageData(w,h)
    let seed=414
    for(let i=0;i<data.data.length;i+=4){
      seed=Math.imul(seed,1664525)+1013904223>>>0
      const shade=43+(seed>>>27)
      data.data.set([shade,shade+1,shade+4,255],i)
    }
    c.putImageData(data,0,0)
    const band=(x,width,color,y=0,height=h)=>{
      c.fillStyle=color;c.fillRect(w*(.5+(x-width/2)/(2*HALF)),y,w*width/(2*HALF),height)
    }
    for(let i=0;i<4;i++){
      const x=(i-1.5)*LANE
      for (const k of [-1,1]){
        band(x+k*.195,.08,'#14162023')
        band(x+k*.054,.073,'#16171c')
        band(x+k*.054,.046,'#a8a7a4')
        band(x+k*.07,.008,'#fffceb')
      }
      band(x,.061,'#101117')
      band(x,.039,'#030508')
    }
    for(const k of [-1,1]){
      band(k*1.286,.028,'#fffce7')
      band(k*1.367,.14,'#eeeeea')
      for(let j=0;j<4;j++) band(k*1.367,.143,'#de302a',j*256,128)
      band(k*1.435,.016,'#252526')
    }
    c.fillStyle='#101016';c.fillRect(0,0,w,5)
    c.fillStyle='#ffffff35';c.fillRect(0,5,w,2)
  })
}

function strip(path,crossSection,uvRepeat=1) {
  const vertices=[], uv=[], indices=[]
  const stride=crossSection.length
  for(let i=0;i<path.length;i++){
    const p=path[i]
    crossSection.forEach(([w,h,u],j)=>{
      const v=offset(p,w,h)
      vertices.push(v.x,v.y,v.z)
      uv.push(u,p.d*uvRepeat)
      if(i && j) {
        const k=i*stride+j
        indices.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
      }
    })
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

function gridTexture(){
  return paint(1024,512,(c,w,h)=>{
    const step=w/18
    for(let x=0;x<18;x++)for(let y=0;y<2;y++){
      c.fillStyle=(x+y)%2===0?'#fcfff3':'#090b13'
      c.fillRect(x*step,23+y*step,step+1,step+1)
    }
    c.lineWidth=7
    c.strokeStyle='#fffcf0'
    for(let i=0;i<4;i++){
      const x=w*(.5+(i-1.5)*LANE/2.57)
      c.beginPath();c.moveTo(x-107,345);c.lineTo(x-107,176)
      c.lineTo(x+107,176);c.lineTo(x+107,345);c.stroke()
    }
  })
}

function flagTexture() {
  return paint(480,320,(c,w,h)=>{
    for(let x=0;x<6;x++)for(let y=0;y<4;y++){
      c.fillStyle=(x+y)%2?'#f7f5eb':'#121720';c.fillRect(x*80,y*80,80,80)
    }
  })
}

export function createRoad(track) {
  const road=new T.Group()
  const path=track.open ? track.nodes : track.nodes.concat({...track.nodes[0],d:track.length})
  const standard=props=>new T.MeshStandardMaterial({roughness:.65,...props})
  const dark=standard({color:0x24252a}),red=standard({color:0xe83220})
  const silver=standard({color:0xd9dbe0,metalness:.46,roughness:.31})
  const yellow=standard({color:0xffbc08})
  const material=standard({map:asphalt(),roughness:.75})
  const asphaltGeometry=strip(path,[[-HALF,0,0],[HALF,0,1]],Math.round(track.length/3)/track.length)
  function mesh(geo,mat,shadow=true,parent=road) {
    const m=new T.Mesh(geo,mat)
    m.castShadow=shadow;m.receiveShadow=true
    parent.add(m);return m
  }
  mesh(asphaltGeometry,material)
  let sides=[]
  for(const s of [-1,1]){
    const section=[[s*HALF,0,0],[s*(HALF+.022),-.022,.25],[s*(HALF+.022),-.096,.77],[s*HALF,-GROUND,1]]
    sides.push(strip(path,s===1?section:section.reverse()))
  }
  sides.push(strip(path,[[HALF,-GROUND,0],[-HALF,-GROUND,1]]))
  mesh(mergeGeometries(sides),dark)

  // Soft ambient occlusion where the plastic rests against the parquet.
  const ao=paint(256,4,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0)
    for(const [x,a] of [[0,0],[.04,.08],[.091,.52],[.12,.66],[.88,.66],[.909,.52],[.96,.08],[1,0]])g.addColorStop(x,'rgba(39,16,5,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  const shadowMat=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false,side:T.DoubleSide})
  const shadows=[]
  let piece=[]
  for(const p of path) {
    if(p.loop<0)piece.push(p)
    else if(piece.length>1){shadows.push(strip(piece,[[-1.79,-.116,0],[1.79,-.116,1]]));piece=[]}
  }
  if(piece.length>1)shadows.push(strip(piece,[[-1.79,-.116,0],[1.79,-.116,1]]))
  mesh(mergeGeometries(shadows),shadowMat,false)

  const batches=new Map()
  function part(geometry,mat,point,quaternion){
    if(quaternion) geometry.applyQuaternion(quaternion)
    geometry.translate(...point)
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat).push(geometry.index?geometry.toNonIndexed():geometry)
  }
  function post(a,b,r,mat) {
    const axis=b.clone().sub(a)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize())
    part(new T.CylinderGeometry(r,r,axis.length(),12),mat,a.clone().lerp(b,.5),q)
  }
  for(const p of path){
    if(p.jump==null || p.jump>.001)continue
    // Broad yellow side plates support the launch and landing ramps.
    for(const side of [-1,1])for(const end of [-1,1]){
      for(let j=0;j<20;j++){
        const x=(j+.5)/10,h=.12+.15*x*x
        const at=offset(p,side*1.436,h/2-GROUND,end>0?x:7.2-x)
        const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(p.fx,p.fz))
        part(new T.BoxGeometry(.115,h,.103),j%6<3?yellow:dark,at,q)
      }
    }
  }
  // Raised red sidewalls and narrow white caps follow both sides of the loop.
  const lips=[],caps=[],metal=[],rails=[]
  const loopPaths=[], bends=[]
  let loop=[],bend=[]
  for(const p of path){
    if(p.loop>=0) loop.push(p)
    else if(loop.length){loopPaths.push(loop);loop=[]}
    if(p.curvature>.15 && !p.ramp && !track.open) bend.push(p)
    else if(bend.length){bends.push(bend);bend=[]}
  }
  for(const points of loopPaths){
    for(const s of [-1,1]){
      const edge=s*HALF
      const wall=[[edge-s*.04,-.005,0],[edge-s*.04,.115,.35],[edge+s*.035,.115,.55],[edge+s*.035,-.104,1]]
      lips.push(strip(points,s>0?wall:wall.reverse()))
      caps.push(strip(points,[[edge-.038,.12,0],[edge+.038,.12,1]]))
    }
    for(const [f,s] of [[.27,-1],[.73,1]]){
      const high=points[Math.floor(points.length*f)]
      const apex=offset(high,s*1.425,-.075)
      const foot=apex.clone();foot.y=.035
      const dir=new T.Vector3(-high.ux,0,-high.uz).normalize()
      post(apex,foot,.065,red)
      for(const sign of [-1,1]){
        const to=foot.clone().addScaledVector(dir,sign*.77)
        post(to,apex,.052,red)
        post(to,foot,.057,dark)
      }
    }
  }
  if(lips.length) {
    mesh(mergeGeometries(lips),red)
    mesh(mergeGeometries(caps),silver)
  }
  for(const points of bends){
    if(points.length<20)continue
    const a=points[0], b=points[points.length-1]
    const s=Math.sign(a.fx*b.fz-a.fz*b.fx)
    const edge=s*(HALF+.026)
    for (const y of [.105,.27]){
      const band=[[edge,y-.047,0],[edge-s*.015,y-.015,.25],[edge-s*.015,y+.015,.75],[edge,y+.047,1]]
      rails.push(strip(points,band))
    }
    for(let j=0;j<points.length;j+=10){
      const p=points[j]
      post(offset(p,edge+s*.033,-.11),offset(p,edge+s*.033,.325),.045,silver)
    }
  }
  if(rails.length) mesh(mergeGeometries(rails),standard({color:0xe3e4e6,side:T.DoubleSide,metalness:.47,roughness:.28}))
  // The slot and its two polished conductors are separate from the rubber.
  for(let i=0;i<4;i++)for(const s of [-1,1]){
    const x=(i-1.5)*LANE+s*.054
    metal.push(strip(path,[[x-.021,.003,0],[x+.021,.003,1]]))
  }
  mesh(mergeGeometries(metal),standard({color:0xb8b8b8,metalness:.5,roughness:.38}))

  for(const [mat,parts] of batches)mesh(mergeGeometries(parts),mat)
  batches.clear()
  if(track.open)return road
  const start=track.pose(0)
  const grid=new T.Group()
  orient(grid,start);grid.position.copy(offset(start,0,.008,.23))
  road.add(grid)
  const plane=mesh(new T.PlaneGeometry(2.57,1.35),standard({map:gridTexture(),transparent:true,depthWrite:false,side:T.DoubleSide}),false,grid)
  plane.rotation.x=-Math.PI/2
  plane.rotation.z=Math.PI
  const flagMat=standard({map:flagTexture(),side:T.DoubleSide})
  for(const s of [-1,1]){
    const base=offset(start,s*(HALF+.16),-GROUND,.8)
    post(base,base.clone().add(new T.Vector3(0,.12,0)),.19,dark)
    post(base,base.clone().add(new T.Vector3(0,1.43,0)),.035,silver)
    part(new T.SphereGeometry(.063,12,8),yellow,base.clone().add(new T.Vector3(0,1.43,0)))
    const geo=new T.PlaneGeometry(1,.58,20,4)
    const attr=geo.attributes.position
    for(let i=0;i<attr.count;i++){
      const u=attr.getX(i)+.5
      attr.setXYZ(i,u*.9,attr.getY(i)+1.09-.12*u*u,.104*Math.sin(u*8))
    }
    geo.computeVertexNormals()
    const flag=mesh(geo,flagMat)
    flag.position.copy(base);flag.rotation.y=-Math.atan2(start.fz,start.fx)-.28
  }
  for(const [mat,parts] of batches)mesh(mergeGeometries(parts),mat)
  return road
}
