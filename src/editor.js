import { buildTrack, segments, LOOP_SPAN, withLoop } from './track.js'
import { icon } from './icons.js'

const $=id=>document.getElementById(id)
const round=n=>Math.round(n*100)/100
const copy=design=>JSON.parse(JSON.stringify(design))
const mark=(x,z,r,cls,text,attr='')=>`<g class="handle ${cls}" transform="translate(${x} ${z})" ${attr}><circle r="${r}"/><text y=".02">${text}</text></g>`
const tool=(id,image,title)=>`<button id="${id}" title="${title}">${icon(image,19)}<span>${title}</span></button>`
const tools=['move','loop','remove']
export function editTrack(source,custom,{save,discard,remove}) {
  const root=$('editor')
  let design=copy(source), valid=null, mode='move', drag=null, open=false, draft=!custom
  const history=[]
  root.innerHTML=`<article id="workshop" class="plate">
    <div class="edTitle"><h2>Strecke bauen</h2><input aria-label="Streckenname" id="designName" maxlength="28" placeholder="Streckenname"><button class="round" id="back" title="Zurück" aria-label="Zurück">${icon('close')}</button></div>
    <div class="toolbar">
      ${tool('move','pointer','Punkte')}${tool('loop','loop','Looping')}${tool('remove','trash','Punkt entfernen')}
      <i></i>${tool('undo','undo','Zurück')}${tool('empty','plus','Neu')}
    </div>
    <div class="board"><svg id="map" viewBox="-13.3 -7.9 26.6 15.8" role="img" aria-label="Streckenplan aus der Vogelperspektive">
      <defs><pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse"><circle cx=".5" cy=".5" r=".027" fill="#758195"/></pattern></defs>
      <rect x="-13.2" y="-7.8" width="26.4" height="15.6" rx=".4" fill="url(#grid)" stroke="#54637a" stroke-width=".04" stroke-dasharray=".1 .12"/>
      <g id="drawing"></g>
    </svg></div>
    <div id="advice"></div>
    <div class="edFooter"><span id="validation" role="status"></span>
    <div class="buttons"><button id="deleteTrack" title="Strecke löschen" aria-label="Strecke löschen">${icon('trash')}</button>
    <button class="action primary" id="save">${icon('check')} Speichern</button></div></div>
  </article>`
  root.hidden=false
  const name=$('designName'), map=$('map')
  name.value=custom?design.name:('Mein '+design.name).slice(0,28)
  $('back').onclick=discard
  function remember(){
    history.push({design:copy(design),open,draft,name:name.value})
    if(history.length>60)history.shift()
  }
  function hint(){
    if(mode==='remove')return 'Wähle einen nummerierten Punkt zum Entfernen.'
    if(mode==='loop')return 'Mit + setzt du einen Looping. Am Rand rückt die Gerade bei Bedarf nach innen. Mit − entfernst du ihn.'
    if(open)return design.points.length>=3?'Setze weitere Punkte oder klicke auf Punkt 1, um die Runde zu schließen.':'Klicke ins Raster, um die Kurven deiner Strecke festzulegen.'
    return 'Ziehe die Punkte zum Verschieben. Mit + fügst du einen Punkt zwischen zwei Kurven ein.'
  }
  function paint() {
    const pts=design.points, n=pts.length
    valid=null
    let message=''
    if(!open)try{valid=buildTrack(design)}catch(e){message=e.message}
    let art=''
    const edges=n>1?segments(design):[]
    const instructions=hint()
    if(valid){
      const path=valid.nodes.filter((p,i)=>i%3===0)
      const line=(w)=>'M'+path.map(p=>round(p.x+p.rx*w)+' '+round(p.z+p.rz*w)).join('L')+'Z'
      const d=line(0)
      art+=`<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="#0a1120" stroke-width="3"/><path d="${d}" stroke="#4b5567" stroke-width="2.86"/>`
      for(const w of [-.96,-.32,.32,.96])art+=`<path d="${line(w)}" stroke="#1b2635" stroke-width=".13"/><path d="${line(w)}" stroke="#a2afbf" stroke-width=".042"/>`
      const p=valid.nodes[0]
      art+=`</g><g transform="translate(${p.x} ${p.z}) rotate(${Math.atan2(p.fz,p.fx)*180/Math.PI})"><path d="M0 -1.4V1.4" stroke="white" stroke-width=".19" stroke-dasharray=".2 .2"/><path d="M.37 -.32L.72 0 .37 .32" fill="none" stroke="white" stroke-width=".1"/></g>`
      message='Fahrbereit · '+Math.round(valid.length)+' m · '+design.loops.length+(design.loops.length===1?' Looping':' Loopings')
    }else if(n>1){
      art+=`<${open?'polyline':'polygon'} points="${pts.join(' ')}" stroke="${open?'#7186a1':'#ff716a'}" stroke-linejoin="round" stroke-width=".17" stroke-dasharray=".34 .19" fill="none"/>`
    }
    let options=0
    if(!open)for(const e of edges) {
      const {mid:[x,z],i,loop}=e
      if(mode==='loop' && (loop||e.len>=LOOP_SPAN)){
        art+=mark(x,z,.64,loop?'on':'add',loop?'−':'+','data-loop="'+i+'"')
        options++
      } else if(mode==='move' && !loop && e.len>.75 && n<32) {
        art+=mark(x,z,.415,'add','+','data-new="'+i+'"')
      } else if(loop) {
        art+=`<g transform="translate(${x} ${z})"><circle r=".51" fill="#ffcc19"/><path d="M-.33 .27C.13 .27 .27 .04 .27 -.1A.27 .27 0 0 0 -.27 -.1Q-.27 .27 .33 .27" fill="none" stroke="#141b25" stroke-width=".084"/></g>`
      }
    }
    for(let i=0;i<n;i++)art+=mark(...pts[i],.5,mode==='remove'?'delete':(open&&i===0||drag?.index===i?'on':''),i+1,'data-point="'+i+'"')
    $('drawing').innerHTML=art
    $('advice').textContent=mode==='loop' && !options?'Keine Gerade ist lang genug. Plane mindestens 10,6 m zwischen zwei Kurven.':instructions
    $('validation').textContent=open?(n+' Punkte'):message
    $('validation').className=valid?'good':open?'':'bad'
    $('undo').disabled=!history.length
    $('loop').disabled=open
    $('save').disabled=!valid
    $('deleteTrack').hidden=draft
    for(const id of tools)$(id).setAttribute('aria-pressed',mode===id)
  }
  for(const id of tools)$(id).onclick=()=>{mode=id;paint()}
  $('undo').onclick=()=>{
    const prior=history.pop()
    if(!prior)return
    design=prior.design
    open=prior.open
    if(draft!==prior.draft)name.value=prior.name
    draft=prior.draft
    mode='move'
    paint()
  }
  $('empty').onclick=()=>{
    remember()
    design={points:[],loops:[],radius:2.7}
    name.value='Meine Strecke'
    draft=true;open=true;mode='move'
    paint()
  }
  $('save').onclick=()=>{
    if(!valid)return
    design.name=name.value.trim()||'Meine Strecke'
    save(design,draft)
  }
  $('deleteTrack').onclick=remove
  const pos=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse())
    return [Math.max(-11.5,Math.min(11.5,round(p.x))),Math.max(-6.1,Math.min(6.1,round(p.y)))]
  }
  map.onpointerdown=e=>{
    if(e.button!==0||drag)return
    const g=e.target.closest('.handle')?.dataset??{}
    const pts=design.points
    if(g.point!==undefined){
      const i=+g.point
      if(mode==='remove'){
        remember()
        pts.splice(i,1)
        design.loops=design.loops.filter(j=>j!==i).map(j=>j>i?j-1:j)
        if(pts.length<3){open=true;design.loops=[];mode='move'}
      }else if(mode==='move'){
        if(open&&i===0&&pts.length>=3){remember();open=false}
        else{
          drag={id:e.pointerId,index:i,old:pts[i],down:pos(e)}
          map.setPointerCapture(e.pointerId)
        }
      }
    } else if(g.loop!==undefined){
      remember()
      const i=+g.loop
      if(design.loops.includes(i))design.loops=design.loops.filter(j=>j!==i)
      else design=withLoop(design,i)
    } else if(g.new!==undefined){
      remember()
      const i=+g.new, p=segments(design)[i].mid
      pts.splice(i+1,0,p)
      design.loops=design.loops.map(j=>j>i?j+1:j)
      drag={id:e.pointerId,index:i+1,old:p,down:pos(e),recorded:true}
      map.setPointerCapture(e.pointerId)
    } else if(mode==='move'&&open&&pts.length<32){
      remember()
      pts.push(pos(e))
    }
    paint()
  }
  map.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const pt=pos(e)
    if(!drag.recorded){remember();drag.recorded=true}
    design.points[drag.index]=pt.map((v,i)=>{
      const bound=i===0?11.5:6.1
      return round(Math.max(-bound,Math.min(bound,drag.old[i]+v-drag.down[i])))
    })
    paint()
  }
  map.onlostpointercapture=()=>{drag=null;paint()}
  paint()
}
