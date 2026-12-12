import * as C from 'cannon-es'
import * as T from 'three'
import {flight} from './track.js'

const vec=(x,y,z)=>new C.Vec3(x,y,z)
const box=([w,h,d])=>new C.Box(vec(w/2,h/2,d/2))

export class Toys {
  constructor(room,items) {
    this.room=room
    this.ray=new T.Raycaster()
    this.ray.layers.enableAll()
    this.world=new C.World({gravity:vec(0,-29,0),allowSleep:true})
    this.world.broadphase=new C.SAPBroadphase(this.world)
    this.world.defaultContactMaterial.friction=.43
    this.world.defaultContactMaterial.restitution=.26
    const solid=(size,x,y,z)=>this.world.addBody(new C.Body({shape:box(size),position:vec(x,y,z)}))
    solid([40,1,34],0,-.5,0)
    solid([40,20,1],0,10,11.6)
    solid([40,20,1],0,10,-13.6)
    for(const s of [-1,1])solid([1,20,30],s*16.9,10,0)
    solid([5.6,3,14.4],-16.3,1.5,-6.8)
    solid([15,3.55,2.4],0,1.775,-13.85)
    solid([4.3,2.5,2.8],16.3,1.25,-7.5)
    solid([17,.1,10],6.9,.05,14.2)
    this.furniture=this.world.bodies.map(body=>({body,pos:body.position.clone(),half:body.shapes[0].halfExtents.clone()}))
    this.layout=[]
    this.size=0
    const rubber=new C.Material('rubber')
    this.world.addContactMaterial(new C.ContactMaterial(rubber,this.world.defaultMaterial,{restitution:.72,friction:.25}))
    for(const b of this.world.bodies)b.material=this.world.defaultMaterial
    this.pieces=items.map(group=>{
      const size=group.userData.size
      const ball=group.name==='Ball'
      const height=group.name==='Buntstift'?0:size[1]/2
      const body=new C.Body({
        shape:ball?new C.Sphere(size[0]/2):box(size),
        mass:ball ? .82 : Math.min(3,.35+size[0]*size[1]*size[2]*.32),
        material:ball?rubber:this.world.defaultMaterial,
        linearDamping:ball ? .39 : .18,angularDamping:.55,
        sleepTimeLimit:.45,sleepSpeedLimit:.24
      })
      const start=group.position.clone(),rotation=group.quaternion.clone()
      this.world.addBody(body)
      const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
        color:0x321500,transparent:true,opacity:.22,depthWrite:false
      }))
      shadow.rotation.x=-Math.PI/2
      shadow.scale.set(size[0]*.58,size[2]*.6,1)
      shadow.visible=false
      room.scene.add(shadow)
      return {group,body,start,rotation,height,shadow,ball}
    })
    this.reset(false)
    const canvas=room.renderer.domElement
    canvas.style.touchAction='none'
    canvas.addEventListener('pointerdown',e=>this.grab(e))
    canvas.addEventListener('pointermove',e=>this.move(e))
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      canvas.addEventListener(event,e=>this.release(e))
  }
  resize(size){
    this.size=size
    const sx=this.sx=1+size*.25,sz=this.sz=1+size*.32
    for(const {body,pos,half} of this.furniture){
      body.position.set(pos.x*sx,pos.y,pos.z*sz)
      const shape=body.shapes[0]
      shape.halfExtents.set(half.x*sx,half.y,half.z*sz)
      shape.updateConvexPolyhedronRepresentation()
      shape.updateBoundingSphereRadius()
      body.updateBoundingRadius()
      body.aabbNeedsUpdate=true
    }
    this.world.broadphase.dirty=true
  }
  snapshot(){
    return this.pieces.map(({moved,body})=>moved?[...body.position.toArray(),...body.quaternion.toArray()]:null)
  }
  restore(data=[]){
    this.reset(false)
    for(const [i,p] of this.pieces.entries()){
      const record=data?.[i]
      if(!Array.isArray(record)||record.length!==7||!record.every(Number.isFinite))continue
      p.moved=true
      p.body.position.set(...record.slice(0,3))
      p.body.quaternion.set(...record.slice(3))
      p.body.aabbNeedsUpdate=true
      this.sync(p)
    }
    this.robotVisibility()
    this.world.broadphase.dirty=true
    this.layer(this.room.editing?1:0)
    document.getElementById('tidy').hidden=!this.pieces.some(p=>p.moved)
  }
  restart(){
    if(this.pieces.some(p=>p.moved)||this.layout?.some(Boolean)){
      this.restore(this.layout)
      this.room.refresh()
    }
  }
  layer(n){
    for(const p of this.pieces){
      p.group.traverse(o=>o.layers.set(n))
      p.shadow.layers.set(n)
    }
  }
  sync(p){
    const {body,group,height,shadow}=p
    group.quaternion.copy(body.quaternion)
    group.position.set(0,-height,0).applyQuaternion(group.quaternion).add(body.position)
    for(const c of group.children)if(c.material?.isMeshBasicMaterial&&c.material.transparent)c.visible=false
    shadow.position.set(body.position.x,.014,body.position.z)
    shadow.material.opacity=.26/(1+Math.max(0,body.position.y-height))
    shadow.visible=group.visible
  }
  contact(car,p){
    if(car.impact>0 || car.speed<.5)return
    const lane=(car.index-1.5)*.64
    p=flight(p,car.launch)
    const h=.16
    const x=p.x+lane*p.rx+h*p.ux,z=p.z+lane*p.rz+h*p.uz,y=p.y+lane*p.ry+h*p.uy
    for(const item of this.pieces){
      const {body,group,ball}=item
      if(!group.visible||this.drag?.piece===item)continue
      const dx=x-body.position.x,dy=y-body.position.y,dz=z-body.position.z
      if(dx*dx+dy*dy+dz*dz>(body.boundingRadius+.6)**2)continue
      const local=body.quaternion.conjugate().vmult(vec(dx,dy,dz))
      const [w,b,d]=group.userData.size
      if(ball?local.length()>w/2+.31:
        Math.abs(local.x)>w/2+.31||Math.abs(local.y)>b/2+.16||Math.abs(local.z)>d/2+.31)continue
      item.moved=true
      body.wakeUp()
      const kick=Math.min(16,car.speed*1.6/(body.mass+.6))
      body.velocity.set(p.fx*kick+dx*.5,2+kick*.45,p.fz*kick+dz*.5)
      body.angularVelocity.set(p.fz*kick,dx-dz,-p.fx*kick)
      body.aabbNeedsUpdate=true
      car.impact=.38;car.crashes++
      car.speed*=Math.max(.45,.83-.13*body.mass)
      car.boost=0
      document.getElementById('tidy').hidden=false
      this.run()
      break
    }
  }
  // Short sleepers approximate the swept plastic surface, including the
  // upright and inverted stretches.
  setRoad(track){
    for(const segment of this.rails??[])this.world.removeBody(segment)
    this.rails=[]
    if(!track)return
    const count=Math.ceil(track.length/.63)
    for(let i=0;i<count;i++){
      const p=track.pose(track.length*i/count)
      const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
        new T.Vector3(p.rx,p.ry,p.rz),new T.Vector3(p.ux,p.uy,p.uz),new T.Vector3(p.fx,p.fy,p.fz)
      )).normalize()
      const segment=new C.Body({shape:box([2.87,.12,p.curvature>0?1.03:.7]),
        position:vec(p.x-.06*p.ux,p.y-.06*p.uy,p.z-.06*p.uz),
        quaternion:new C.Quaternion(q.x,q.y,q.z,q.w)})
      this.rails.push(segment)
      this.world.addBody(segment)
    }
  }
  reset(render=true){
    cancelAnimationFrame(this.animation)
    this.drag=null;this.active=false
    for(const p of this.pieces){
      p.moved=false
      const {body,group,height,start,rotation,shadow}=p
      group.position.copy(start);group.quaternion.copy(rotation)
      if(group===this.room.robot && (this.room.editing||this.room.track?.edges.length===0))
        group.position.set(14.1,0,5.15)
      group.position.x*=this.sx||1;group.position.z*=this.sz||1
      group.traverse(o=>{o.layers.set(0);o.visible=true})
      shadow.layers.set(0);shadow.visible=false
      body.type=C.Body.DYNAMIC
      body.position.copy(group.position);body.position.y+=height
      body.quaternion.copy(rotation)
      body.aabbNeedsUpdate=true
      body.sleep()
      body.force.setZero();body.torque.setZero()
    }
    this.robotVisibility()
    document.getElementById('tidy').hidden=true
    if(render)this.room.refresh()
  }
  robotVisibility(){
    const robot=this.pieces.at(-1)
    robot.group.visible=robot.moved || !!this.room.editing || !this.room.track?.nodes.some(p=>Math.hypot(p.x-robot.group.position.x,p.z-robot.group.position.z)<3.15)
    robot.body.collisionResponse=robot.group.visible
  }
  point(e,y){
    this.ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},this.room.camera)
    return this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())
  }
  hit(e){
    this.point(e,0)
    const pick=this.ray.intersectObjects(this.pieces.filter(p=>p.group.visible).map(p=>p.group),true)
      .find(h=>h.object.visible&&!h.object.material.transparent)
    if(!pick)return null
    return {piece:this.pieces.find(p=>p.group===pick.object.parent),height:pick.point.y}
  }
  grab(e,surface=e.target){
    if(this.drag||e.button!==0)return
    const pick=this.hit(e)
    if(!pick?.piece)return
    const {piece,height}=pick
    const {body}=piece
    const point=this.point(e,height)
    this.drag={piece,height,point,offset:new T.Vector3().subVectors(body.position,point),
      id:e.pointerId,time:e.timeStamp,v:new T.Vector3()}
    surface.setPointerCapture(e.pointerId)
    surface.style.cursor='grabbing'
    body.type=C.Body.KINEMATIC
    body.velocity.setZero();body.angularVelocity.setZero();body.wakeUp()
    body.position.y+=.75
    piece.moved=true
    document.getElementById('tidy').hidden=false
    if(this.room.editing){
      this.drag.height=.14
      this.drag.offset.set(0,0,0)
      return
    }
    this.run()
  }
  run(){
    if(!this.active){
      this.active=true
      this.layer(1)
      this.room.renderer.shadowMap.needsUpdate=true
      this.room.bake()
      this.last=performance.now()
      this.animation=requestAnimationFrame(t=>this.tick(t))
    }
  }
  move(e){
    const d=this.drag
    if(!d){
      e.target.style.cursor=!this.room.editing&&this.hit(e)?'grab':''
      return
    }
    if(d.id!==e.pointerId)return
    const point=this.point(e,d.height)
    const dt=Math.max(.012,(e.timeStamp-d.time)/1000)
    d.v.lerp(point.clone().sub(d.point).multiplyScalar(1/dt),Math.min(1,dt*22)).clampLength(0,33)
    d.point=point;d.time=e.timeStamp
    const {body,height}=d.piece
    body.position.x=T.MathUtils.clamp(point.x+d.offset.x,-14.5*this.sx,14.5*this.sx)
    body.position.z=T.MathUtils.clamp(point.z+d.offset.z,-11*this.sz,9.5*this.sz)
    body.position.y=height+1.25+Math.min(1,d.v.length()*.04)
    body.aabbNeedsUpdate=true
    if(this.room.editing){
      body.position.y=height+.36
      this.sync(d.piece);this.room.redraw()
    }
  }
  release(e){
    const d=this.drag
    if(!d||d.id!==e.pointerId)return
    this.drag=null
    e.target.style.cursor=''
    const {body}=d.piece
    const v=d.v.multiplyScalar(Math.max(0,1-(e.timeStamp-d.time)/135))
    body.type=C.Body.DYNAMIC
    if(this.room.editing){
      body.position.y=d.piece.height+this.room.editing.floor(body.position)
      body.sleep()
      this.sync(d.piece);this.room.redraw()
      return
    }
    body.velocity.set(v.x,Math.min(9,v.length()*.4),v.z)
    body.angularVelocity.set(v.z*.47,(v.x-v.z)*.18,-v.x*.47)
    body.wakeUp()
  }
  tick(t){
    const dt=Math.min(.09,Math.max(0,(t-this.last)/1000))
    this.last=t
    this.world.step(1/120,dt,12)
    let active=!!this.drag
    for(const p of this.pieces){
      const {body,group,height,shadow}=p
      if(body.sleepState!==C.Body.SLEEPING){active=true;p.moved=true}
      if(!p.moved)continue
      this.sync(p)
    }
    if(active){
      this.room.redraw()
      this.animation=requestAnimationFrame(t=>this.tick(t))
    }else{
      this.active=false
      for(const p of this.pieces){
        p.group.traverse(o=>o.layers.set(0));p.shadow.layers.set(0)
      }
      this.room.refresh()
    }
  }
}
