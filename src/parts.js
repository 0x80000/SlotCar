import * as T from 'three'
import {CELL,types,shape,connections,checkParts,buildTrack,sectionNodes,grid} from './track.js'
import {createRoad} from './road.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const labels=['Gerade','Doppelgerade','Kurve','Weite Kurve','Looping','Schanze']
const part=(kind,x,z,r=0)=>({kind,x,z,r})
export const kit=()=>[
  part('straight',3,3),part('double',1,3),part('double',4,3),
  part('curve',0,3,1),part('curve',6,3),part('curve',0,0,2),part('curve',6,0,3),
  part('double',0,1,1),part('double',6,1,1),part('straight',1,0),part('straight',5,0),part('loop',2,0)
]
const drawings=['M16 20H64','M4 20H76','M23 35Q23 6 54 6','M14 36Q16 3 66 3','M4 32C74 32 58 4 40 4C22 4 6 32 76 32','M4 31 Q18 28 31 12 M49 12 Q62 28 76 31']
function card(kind,i){
  return `<button data-kind="${kind}" title="${labels[i]} auf den Boden ziehen"><svg viewBox="0 0 80 40" fill="none">
    ${[16,13,9,6,2].map((w,j)=>`<path stroke="${['#0b111c','#e4e6ed','#373e4c','#89909c','#222735'][j]}" stroke-width="${w}" d="${drawings[i]}"/>`).join('')}
    </svg>${labels[i]}</button>`
}
const inside=(p,x,z)=>shape(p).cells.some(([a,b])=>a===x&&b===z)
export function snap(parts,kind,x,z,r,auto=true,size=0){
  const {cols,rows}=grid(size)
  let best=null,high=-Infinity
  const sockets=connections(parts)
  for(let i=0;i<(auto?4:1);i++){
    const p=part(kind,x,z,(r+i)%4)
    const {w,h}=shape(p)
    for(let a=0;a<w;a++)for(let b=0;b<h;b++){
      const q=part(kind,x-a,z-b,p.r)
      try{checkParts([...parts,q],size)}catch{continue}
      const {ports,x:cx,z:cz}=shape(q)
      let score=-Math.hypot(cx-x,cz-z)-i*.04
      for(const [u,v] of ports){
        if(sockets.has([u,v].join(',')))score+=10
        if(u<0||u>=cols-.5||v<0||v>=rows-.5)score-=4
      }
      if(score>high){best=q;high=score}
    }
  }
  return best
}

function prototypeFor(kind){
  const p=part(kind,0,0),s=shape(p)
  const nodes=sectionNodes(p)
  let length=0
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i],b=nodes[i-1]
    a.x-=(s.x-3)*CELL;a.z-=(s.z-1.5)*CELL
    if(b)length+=Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y)
    a.d=length
  }
  const g=createRoad({nodes,length,open:true})
  g.traverse(o=>{o.layers.set(1);o.castShadow=false})
  return g
}
export function workshop(room,source,custom,actions){
  const root=$('editor')
  let draft=!source.parts||!custom
  let size=source.size||0
  const xy=(x,z)=>[(x-3-size)*CELL,(z-1.5-size)*CELL]
  const shifted=(list,n)=>list.map(p=>({...p,x:p.x+n,z:p.z+n}))
  let parts=source.parts?.slice()||shifted(kit().slice(1),size)
  const prior=room.toys.snapshot(),previous=room.size
  let selection=-1,drag=null,valid=false
  const undo=[]
  const group=new T.Group()
  const models=room.models??=new Map()
  const camera=room.camera
  root.hidden=false
  root.classList.add('building')
  root.innerHTML=`
    <div id="partsTop" class="plate">
      <button id="leave" aria-label="Zurück" title="Zurück">${icon('left')}</button>
      <input id="kitName" aria-label="Streckenname" maxlength="28" placeholder="Streckenname">
      <select id="roomSize" title="Zimmergröße" aria-label="Zimmergröße"><option value="0">Zimmer · 7 × 4</option><option value="1">Groß · 9 × 6</option><option value="2">XL · 11 × 8</option></select>
      <button id="kitLight" title="Tag / Nacht"></button>
      <button id="rotate" title="Drehen (R)">${icon('laps')}<span>Drehen</span></button>
      <button id="drop" title="Entfernen (Entf)">${icon('trash')}</button>
      <button id="rewind" title="Rückgängig">${icon('undo')}</button>
      <button id="blank">${icon('plus')}Neu</button>
      <button id="example">Vorlage</button>
      <button id="free">${icon('pen')}Freiform</button>
      <button id="deleteKit" title="Gespeicherte Strecke löschen">Löschen</button>
    </div>
    <svg id="area" width="100%" height="100%"></svg>
    <div id="shelf" class="plate">
      <div id="stock">${types.map(card).join('')}</div>
      <div class="buildInfo"><b id="condition"></b><span id="how"></span></div>
      <button id="storeKit" class="action primary">${icon('check')} Speichern</button>
    </div>`
  const name=$('kitName'),area=$('area')
  name.value=draft?'Meine Rennbahn':source.name
  const signal=new AbortController()
  const fit=()=>{
    const w=innerWidth,h=innerHeight
    const top=$('partsTop').getBoundingClientRect().bottom+10
    const bottom=$('shelf').getBoundingClientRect().top-10
    camera.aspect=w/h;camera.zoom=1;camera.fov=36
    camera.position.set(0,29+size*10,18+size*4);camera.lookAt(0,0,0)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const far=new T.Vector3(0,4.96,-7.1-size*CELL).project(camera)
    const near=new T.Vector3(12.85+size*CELL,0,8.85+size*CELL).project(camera)
    camera.zoom=Math.max(.25,Math.min(.88/near.x,2*(bottom-top)/((far.y-near.y)*h)))
    camera.setViewOffset(w,h,0,(1-camera.zoom*near.y)*h/2-bottom,w,h)
  }
  function project(x,z,y=.16){
    const [u,v]=xy(x,z)
    const p=new T.Vector3(u,y,v).project(camera)
    return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  function cell(e){
    const p=room.toys.point(e,.16)
    return [Math.floor(p.x/CELL+3.5+size),Math.floor(p.z/CELL+2+size)]
  }
  function render(){
    group.clear()
    const rest=parts.filter((p,i)=>i!==drag?.index)
    const list=drag?.preview?[...rest,drag.preview]:rest
    const poly=(x,z,w,h,cls,attrs='')=>`<polygon points="${[project(x,z),project(x+w,z),project(x+w,z+h),project(x,z+h)].join(' ')}" class="${cls}" ${attrs}/>`
    let art=''
    const {cols,rows}=grid(size)
    for(let x=0;x<cols;x++)for(let z=0;z<rows;z++){
      art+=poly(x-.49,z-.49,.98,.98,'tile','data-cell="'+x+'-'+z+'"')
    }
    for(const p of list){
      if(!models.has(p.kind))models.set(p.kind,prototypeFor(p.kind))
      const obj=models.get(p.kind).clone()
      const {x,z,w,h}=shape(p)
      const [u,v]=xy(x,z)
      const held=p===drag?.preview
      obj.position.set(u,held ? .22 : 0,v)
      obj.rotation.y=-p.r*Math.PI/2
      group.add(obj)
      if(held||(!drag&&p===parts[selection]))art+=poly(p.x-.49,p.z-.49,w-.02,h-.02,'picked')
    }
    if(drag?.invalid)art+=poly(drag.x-.49,drag.z-.49,.98,.98,'wrong')
    for(const ends of connections(list).values()){
      const [x,y]=project(...ends[0].pos)
      art+=`<circle class="${ends.length===1?'socket':'joint'}" cx="${x}" cy="${y}" r="${ends.length===1?7:3}"/>`
    }
    area.innerHTML=art
    room.composite()
  }
  function update(message){
    valid=false
    let status='Leeres Baufeld'
    if(parts.length)try{
      const t=buildTrack({parts,size})
      valid=true;status='Fahrbereit · '+Math.round(t.length)+' m'
    }catch(e){status=e.message}
    $('condition').textContent=status
    $('condition').className=valid?'good':'gold'
    $('how').textContent=message||(selection>=0?'Ziehen zum Verschieben. Klick oder R dreht das Teil.':valid?'Speichern und im Zimmer Rennen fahren.':'Ziehe Schienen ins Raster. Verbinde die gelben Enden.')
    $('storeKit').disabled=!valid
    $('deleteKit').hidden=draft
    $('rewind').disabled=!undo.length
    $('rotate').disabled=$('drop').disabled=selection<0
    render()
  }
  function remember(){
    undo.push({parts:parts.slice(),draft,name:name.value,size,toys:room.toys.snapshot()})
    if(undo.length>60)undo.shift()
  }
  function rotate(){
    if(selection<0)return
    const p=parts[selection]
    const q={...p,r:(p.r+1)%4}
    const next=parts.slice()
    next[selection]=q
    try{checkParts(next,size)}catch{return update('Zum Drehen braucht dieses Teil mehr Platz.')}
    remember();parts=next;update()
  }
  function remove(){
    if(selection<0)return
    remember();parts.splice(selection,1);selection=-1;update()
  }
  function preview(e){
    if(!drag||drag.id!==e.pointerId)return
    if(Math.hypot(e.clientX-drag.downX,e.clientY-drag.downY)<4&&!drag.moved)return
    const [x,z]=cell(e)
    if(x===drag.x&&z===drag.z)return
    drag.x=x;drag.z=z;drag.moved=true
    const {cols,rows}=grid(size)
    const outside=x<0||x>=cols||z<0||z>=rows
    const rest=parts.filter((_,i)=>i!==drag.index)
    drag.preview=outside?null:snap(rest,drag.kind,x,z,drag.r,!drag.manual,size)
    drag.invalid=!outside&&!drag.preview
    $('how').textContent=drag.invalid?'Hier fehlt Platz.':outside?'Ins Baufeld ziehen · R dreht':'Loslassen zum Einrasten · R dreht'
    render()
  }
  function down(e){
    if(drag||e.button!==0)return
    const kind=e.target.closest('[data-kind]')?.dataset.kind
    const index=kind?-1:parts.findIndex(p=>inside(p,...cell(e)))
    if(!kind&&room.toys.hit(e)){remember();$('rewind').disabled=false;return room.toys.grab(e,area)}
    if(index<0&&!kind){selection=-1;update();return}
    drag={kind:kind||parts[index].kind,index,id:e.pointerId,r:parts[index]?.r||0,downX:e.clientX,downY:e.clientY}
    root.setPointerCapture(e.pointerId)
    root.classList.add('dragging')
  }
  function up(e){
    if(!drag||e.pointerId!==drag.id)return
    if(e.type==='pointerup')preview(e)
    const d=drag
    drag=null;root.classList.remove('dragging')
    if(e.type==='pointerup'){
      if(d.preview){
        remember();selection=d.index<0?parts.length:d.index
        parts[selection]=d.preview
        actions.click()
      }else if(!d.moved&&d.index>=0){
        if(d.index===selection)return rotate()
        selection=d.index
      }else if(d.moved&&d.index>=0&&e.clientY>=$('shelf').getBoundingClientRect().top){
        selection=d.index;return remove()
      }
    }
    update(d.invalid?'Hier fehlt Platz. Versuche ein freies Feld.':undefined)
  }
  area.onpointerdown=$('stock').onpointerdown=down
  area.oncontextmenu=e=>{
    e.preventDefault()
    if(!drag){selection=parts.findIndex(p=>inside(p,...cell(e)));rotate()}
  }
  root.onpointermove=e=>room.toys.drag?room.toys.move(e):preview(e)
  root.onpointerup=root.onpointercancel=root.onlostpointercapture=e=>room.toys.drag?room.toys.release(e):up(e)
  $('rotate').onclick=rotate
  $('drop').onclick=remove
  $('leave').onclick=actions.discard
  $('free').onclick=actions.free
  $('blank').onclick=$('example').onclick=e=>{
    remember();parts=e.currentTarget.id==='blank'?[]:shifted(kit(),size)
    if(parts.length)parts[2].kind='jump'
    selection=-1;draft=true;name.value='Meine Rennbahn';update()
  }
  $('rewind').onclick=()=>{
    const last=undo.pop()
    if(last){parts=last.parts;draft=last.draft;name.value=last.name;selection=-1;resize(last.size,last.toys)}
  }
  $('storeKit').onclick=()=>{if(valid)actions.save({parts,size,toys:room.toys.snapshot(),name:name.value.trim()||'Meine Rennbahn'},draft)}
  $('deleteKit').onclick=actions.remove
  window.addEventListener('keydown',e=>{
    if(e.target===name||root.inert||e.repeat)return
    if(e.code==='KeyR'){
      if(!drag)return rotate()
      drag.manual=true;drag.r=(drag.r+1)%4
      if(drag.moved){
        const [clientX,clientY]=project(drag.x,drag.z)
        drag.x=null;preview({pointerId:drag.id,clientX,clientY})
      }
    }
    if(drag)return
    if(e.code==='Delete'||e.code==='Backspace')remove()
    if(e.ctrlKey&&e.code==='KeyZ')$('rewind').click()
  },{signal:signal.signal})
  function floor(v){
    let best=1.45,y=0
    for(const piece of parts){
      for(const p of sectionNodes(piece,false,size)){
        const distance=Math.hypot(p.x-v.x,p.z-v.z)
        if(p.y<1 && distance<best){best=distance;y=p.y}
      }
    }
    return y
  }
  function resize(s,toys){
    size=s
    $('roomSize').value=String(size)
    room.setSize(size)
    room.toys.restore(toys)
    room.fit();room.refresh();update()
  }
  $('roomSize').onchange=e=>{
    const s=+e.target.value,next=shifted(parts,s-size)
    try{checkParts(next,s)}catch{
      e.target.value=String(size);return update('Entferne zuerst Schienen am äußeren Rand.')
    }
    const toys=room.toys.snapshot()
    if(toys.some(p=>p&&(Math.abs(p[0])>14.5*(1+s*.25)||Math.abs(p[2])>11*(1+s*.32)))){
      e.target.value=String(size);return update('Verschiebe zuerst das Spielzeug am Rand.')
    }
    remember();parts=next;resize(s,toys)
  }
  const light=()=>$('kitLight').textContent=room.night?'Nacht':'Tag'
  $('kitLight').onclick=()=>{actions.light();light()}
  light()
  room.editing={fit,render,floor}
  room.toys.setRoad(null)
  room.road.visible=false
  room.cars.forEach(c=>c.visible=false)
  room.scene.add(group)
  resize(size,source.toys||prior)
  return ()=>{
    signal.abort()
    root.classList.remove('building','dragging')
    root.onpointermove=root.onpointerup=root.onpointercancel=root.onlostpointercapture=null
    group.removeFromParent()
    room.editing=null
    room.setSize(previous)
    room.toys.restore(prior)
    room.toys.setRoad(room.track)
    room.road.visible=true
    room.toys.robotVisibility()
    room.fit();room.refresh()
  }
}
