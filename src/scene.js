import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createRoom } from './room.js'
import { createCar } from './cars.js'
import { createRobot } from './robot.js'
import { createRoad, orient, offset } from './road.js'
import { LANE, flight } from './track.js'
import { Toys } from './toys.js'

export const colors=['#ff342c','#2682ff','#ffbf08','#17bc79']

function dispose(obj) {
  const materials=new Set()
  obj.traverse(m=>{
    if(!m.geometry)return
    m.geometry.dispose()
    materials.add(m.material)
  })
  for(const mat of materials){mat.map?.dispose();mat.dispose()}
  obj.removeFromParent()
}

export class Bedroom {
  constructor(canvas,track,design,choices,night) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1
    this.camera=new T.PerspectiveCamera(36,1,.4,260)
    const scene=this.scene=new T.Scene()
    scene.background=new T.Color('#9c8873')
    const pmrem=new T.PMREMGenerator(renderer)
    const env=new RoomEnvironment()
    scene.environment=pmrem.fromScene(env,.04,.1,80,{size:128}).texture
    scene.environmentIntensity=.43
    env.dispose();pmrem.dispose()
    const sun=this.sun=new T.DirectionalLight('#fff0da',2.85)
    sun.position.set(-12,18,-7)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:1,far:52})
    sun.shadow.bias=-.00018
    sun.shadow.normalBias=.018
    const fill=this.fill=new T.HemisphereLight('#e2efff','#c7ae9e',.95)
    sun.layers.enable(1);fill.layers.enable(1)
    const bedroom=createRoom()
    scene.add(sun,fill,bedroom)
    this.furniture=bedroom.children.filter(o=>o.isMesh)
    this.glows=[['#668eff',-11,6,-6],['#ff9944',11,5,-10],['#558cff',6,5,7]].map(([color,x,y,z])=>{
      const light=new T.PointLight(color,64,18,1.9)
      light.userData.origin={x,z}
      light.position.set(x,y,z);light.layers.enable(1);scene.add(light)
      return light
    })
    this.cars=[]
    this.setCars(choices)
    this.robot=createRobot()
    this.robot.position.set(8.15,0,4.52)
    this.robot.rotation.y=-.63
    scene.add(this.robot)
    this.robot.userData.size=[1.93,2.83,1.3]
    this.toys=new Toys(this,[...bedroom.userData.toys,this.robot])
    // The camera is fixed. Keep the fully lit room as a framebuffer copy.
    // Replay only the track's depth and the moving cars on each race frame.
    this.background=new T.Scene()
    this.screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{image:{value:null}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 v;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,v);}',
      depthWrite:false,depthTest:false
    }))
    this.screen.frustumCulled=false
    this.background.add(this.screen)
    this.occlusion=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
    this.light(night,false)
    this.load(track,design,false)
    this.resize()
  }
  setCars(choices){
    for(const car of this.cars)dispose(car)
    this.cars=colors.map((c,i)=>{
      const car=createCar(c,i+1,choices[i])
      const geo=new T.PlaneGeometry(1.17,1.75)
      const beam=new T.Mesh(geo,new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 v;void main(){float t=1.-v.y;float u=abs(v.x-.5)-.12;float a=exp(-pow(abs(u)/(.055+.19*t),2.))*pow(1.-t,1.55);gl_FragColor=vec4(1.,.91,.61,a*.93);}'
      }))
      beam.rotation.x=-Math.PI/2;beam.position.set(0,.026,1.31)
      car.userData.beam=beam;car.add(beam)
      const jets=new T.Mesh(new T.PlaneGeometry(.6,1.22),new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 v;
          void main(){
            float t=v.y;
            float x=abs(v.x-.5)-.21;
            float core=exp(-pow(abs(x)/(.055+.09*t),2.));
            vec3 color=mix(vec3(.02,.4,1.),vec3(.48,1.,1.),t);
            gl_FragColor=vec4(color,core*t*t);
          }`
      }))
      jets.rotation.x=-Math.PI/2; jets.position.set(0,.1,-1.02)
      car.userData.jets=jets;car.add(jets)
      car.traverse(o=>{o.castShadow=false;o.layers.set(1)})
      car.scale.setScalar(1.13)
      this.scene.add(car)
      return car
    })
  }
  thumbnails(canvases){
    const r=this.renderer,scene=new T.Scene()
    scene.background=new T.Color('#262f40');scene.environment=this.scene.environment
    const cam=new T.OrthographicCamera(-.65,.65,.36,-.36,.1,12)
    cam.position.set(-2.8,1.85,1.65);cam.lookAt(0,.16,0)
    const sun=new T.DirectionalLight(0xfff2d9,3)
    sun.position.set(-1,4,3);scene.add(sun,new T.HemisphereLight(0xffffff,0x596068,1.3))
    const ratio=r.getPixelRatio()
    r.autoClear=true
    r.setViewport(0,0,320/ratio,177/ratio)
    canvases.forEach((canvas,i)=>{
      const car=createCar(colors[i],i+1,i)
      scene.add(car);r.render(scene,cam)
      canvas.getContext('2d').drawImage(r.domElement,0,r.domElement.height-177,320,177,0,0,320,177)
      dispose(car)
    })
    r.setViewport(0,0,innerWidth,innerHeight)
    this.redraw()
  }
  light(night,render=true){
    this.night=night
    this.sun.color.set(night?'#5086ff':'#fff0da')
    this.sun.intensity=night ? .76 : 2.85
    this.fill.color.set(night?'#688dff':'#e2efff')
    this.fill.intensity=night ? .32 : .95
    this.scene.environmentIntensity=night ? .066 : .43
    for(const l of this.glows)l.visible=night
    if(render)this.refresh()
  }
  setSize(size){
    this.size=size
    this.toys.resize(size)
    for(const light of this.glows){
      const {x,z}=light.userData.origin
      light.position.set(x*this.toys.sx,light.position.y,z*this.toys.sz)
    }
    for(const m of this.furniture)m.scale.set(this.toys.sx,1,this.toys.sz)
    const r=21+size*8
    Object.assign(this.sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:90})
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.position.set(-12,18,-7).multiplyScalar(1+size*.35)
  }
  load(track,design={},render=true){
    if(this.road)dispose(this.road)
    this.track=track
    this.setSize(track.size)
    this.toys.layout=design.toys||[]
    this.toys.restore(this.toys.layout)
    this.toys.setRoad(track)
    this.toys.robotVisibility()
    this.road=createRoad(track)
    this.road.children[0].layers.enable(2)
    this.road.children[1].layers.enable(2)
    this.scene.add(this.road)
    this.renderer.shadowMap.needsUpdate=true
    if(render){this.fit();this.bake();this.draw()}
  }
  resize(){
    const w=innerWidth,h=innerHeight
    this.renderer.setPixelRatio(Math.min(1.7,devicePixelRatio,2100/w))
    this.renderer.setSize(w,h,false)
    this.fit()
    this.bake()
    this.redraw()
  }
  fit(){
    const w=innerWidth,h=innerHeight,a=w/h
    const cam=this.camera
    cam.clearViewOffset()
    if(this.editing){this.editing.fit();return}
    cam.zoom=1
    cam.aspect=a
    cam.fov=36
    const f=Math.max(1,1.49/a)*(1+.305*this.size)
    cam.position.set(2.4*f,20*f,23*f)
    cam.lookAt(0,0,-.52)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()
    // Fit the outer edges of every custom track between the two HUD rows.
    let up=0,down=0,across=0
    for(const p of this.track.nodes)for(const edge of [-1.52,1.52]){
      const v=offset(p,edge,p.loop<0?.06:.22).project(cam)
      up=Math.max(up,v.y);down=Math.max(down,-v.y);across=Math.max(across,Math.abs(v.x))
    }
    const small=w<=960||h<=620
    const scale=small?T.MathUtils.clamp(.0145*w,10,13):T.MathUtils.clamp(.0115*w,14,19)
    const top=w<=610?118:(h<=570?52:w<=820?72:Math.max(84,w*.068))
    const bottom=a<1 && w<=620?201:h<=520?84:w<=820?145:Math.ceil(scale*(small?8.2:9.9))
    const zoom=Math.max(.5,Math.min(1,.958/across,2*(h-bottom-top)/(h*(up+down))))
    cam.zoom=zoom
    const shift=T.MathUtils.clamp(0,down*zoom*h/2-h/2+bottom,h/2-up*zoom*h/2-top)
    cam.setViewOffset(w,h,0,Math.round(shift),w,h)
  }
  redraw(){
    if(this.editing)this.editing.render()
    else this.draw(this.race,this.markers)
  }
  refresh(){
    this.renderer.shadowMap.needsUpdate=true
    this.bake()
    this.redraw()
  }
  bake(){
    const {renderer,camera,scene}=this
    const size=renderer.getDrawingBufferSize(new T.Vector2())
    const sampler=this.screen.material.uniforms.image
    sampler.value?.dispose()
    sampler.value=new T.FramebufferTexture(size.x,size.y)
    camera.layers.set(0)
    renderer.autoClear=true
    scene.background=new T.Color('#9c8873')
    renderer.render(scene,camera)
    renderer.copyFramebufferToTexture(sampler.value)
    scene.background=null
  }
  draw(race,markers){
    this.race=race;this.markers=markers
    for(let i=0;i<4;i++){
      const car=this.cars[i], c=race?.cars[i]
      const p=flight(this.track.pose(c?.dist??0),c?.launch||0)
      car.userData.beam.visible=this.night&&!p.airborne&&p.loop<0
      car.userData.jets.visible=!!c?.turbo
      const lane=(i-1.5)*LANE
      car.position.copy(offset(p,lane,.012))
      orient(car,p)
      if(c?.slide)car.rotateY(.31*Math.sin(c.slide*Math.PI/.4))
      car.userData.setBraking(!!c?.braking)
      car.visible=true
      car.userData.contactShadow.visible=!p.airborne
      if(c?.impact)car.rotateY(.15*Math.sin(c.impact*23))
      if(markers){
        const pt=car.position.clone().project(this.camera)
        const back=offset(p,lane,.12,-.91).project(this.camera)
        const dx=(back.x-pt.x)*innerWidth/2,dy=(pt.y-back.y)*innerHeight/2
        const f=Math.max(1,17/Math.max(1,Math.hypot(dx,dy)))
        const x=(pt.x+1)*innerWidth/2+dx*f,y=(1-pt.y)*innerHeight/2+dy*f
        markers[i].style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
      }
    }
    this.composite()
  }
  composite(){
    const {renderer,camera,scene}=this
    renderer.autoClear=true
    camera.layers.set(0)
    renderer.render(this.background,camera)
    renderer.autoClear=false
    camera.layers.set(2)
    scene.overrideMaterial=this.occlusion
    renderer.render(scene,camera)
    scene.overrideMaterial=null
    camera.layers.set(1)
    renderer.render(scene,camera)
  }
}
