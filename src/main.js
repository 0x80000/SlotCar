import { Bedroom, colors } from './scene.js'
import { presets, buildTrack } from './track.js'
import { icon } from './icons.js'
import { Race } from './race.js'
import { editTrack } from './editor.js'
import { workshop } from './parts.js'
import { AudioEngine } from './audio.js'
import { pads,trigger,bumper,learn,values } from './pads.js'
import { models } from './cars.js'
const el=id=>document.getElementById(id)
const all=s=>[...document.querySelectorAll(s)]
const difficulty=['Leicht','Mittel','Schwer']
const config={players:1,difficulty:0,laps:3}
const keys=[['KeyW','KeyS','KeyE'],['KeyR','KeyF','KeyT'],['KeyI','KeyK','KeyO'],['ArrowUp','ArrowDown','ArrowLeft']]
const labels=[['W','S','E'],['R','F','T'],['I','K','O'],['↑','↓','←']]
const audio=new AudioEngine()
const pad=n=>String(n).padStart(2,'0')
const time=t=>t==null?'–':pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+'.'+pad(Math.floor(t*100)%100)
const kmh=v=>Math.round(v*3.6)
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('slotclub.1.'+key))??fallback}catch{return fallback}}
const write=(key,v)=>{try{localStorage.setItem('slotclub.1.'+key,JSON.stringify(v));return true}catch{return false}}
const bindings=read('bindings',{})
const choices=colors.map((_,i)=>{const saved=read('cars',[])[i];return Number.isInteger(saved)&&models[saved]?saved:i})
let night=!!read('night',false)
function lightIcon(){
  const b=el('light')
  b.title=night?'Auf Tag umschalten':'Auf Nacht umschalten'
  b.setAttribute('aria-label',b.title)
  b.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+(night?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>':'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>')+'</svg>'
}
lightIcon()
function toggleNight(){
  night=!night;lightIcon();room.light(night);write('night',night)
}
el('light').onclick=toggleNight
const garage=[...presets]
const custom=read('tracks',[])
if(Array.isArray(custom))for(const d of custom){
  if(typeof d?.name==='string' && Array.isArray(d.parts)){
    try{buildTrack(d);garage.push(d)}catch{}
    continue
  }
  if(typeof d?.name!=='string'||!Array.isArray(d.points)||d.points.length>40||!Array.isArray(d.loops))continue
  if(!d.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<13)))continue
  if(!(d.radius>=1.7&&d.radius<=5))continue
  try{buildTrack(d);garage.push(d)}catch{}
}
let selection=garage[read('selection',0)]?Number(read('selection',0)):0
let sound=!!read('audio',true), race=null, paused=false, modalClose=null
let track=buildTrack(garage[selection]), room
const settings=[
  {id:'players',symbol:'users',label:'Spieler',options:[1,2,3,4],format:n=>n+' Spieler',hint:n=>n<4?(4-n)+' CPU':'Lokal'},
  {id:'difficulty',symbol:'gauge',label:'Schwierigkeit',options:[0,1,2],format:n=>difficulty[n]},
  {id:'laps',symbol:'laps',label:'Runden',options:[1,2,3,4,5,7,9],format:n=>n+(n===1?' Runde':' Runden')}
]
for(const b of all('[data-icon]')) b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon))
function setIcon(button,id,label){
  button.innerHTML=icon(id)
  button.title=label
  button.setAttribute('aria-label',label)
}
function applySound(){
  setIcon(el('sound'),sound?'sound':'mute',sound?'Ton ausschalten':'Ton einschalten')
}
applySound()
document.addEventListener('click',e=>{
  if(!e.target.closest('button'))return
  if(sound&&!audio.enabled)audio.enable(true)
  audio.play('click')
},true)
el('sound').onclick=()=>{
  sound=!sound
  audio.enable(sound);applySound();write('audio',sound)
  if(sound)audio.play('click')
}
el('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Vollbild ist in diesem Browser nicht verfügbar.')}
}
document.addEventListener('fullscreenchange',()=>setIcon(el('fullscreen'),document.fullscreenElement?'exit':'full',document.fullscreenElement?'Vollbild verlassen':'Vollbild'))

let toastId
function toast(text){
  clearTimeout(toastId)
  el('toast').textContent=text;el('toast').hidden=false
  toastId=setTimeout(()=>el('toast').hidden=true,2500)
}
let listTarget
function closeList(){
  el('list').hidden=true
  listTarget?.setAttribute('aria-expanded','false')
  listTarget=null
}
function list(target,items,selected,change,below=false){
  if(target===listTarget)return closeList()
  closeList()
  listTarget=target;target.setAttribute('aria-expanded','true')
  const menu=el('list')
  menu.replaceChildren()
  items.forEach((item,i)=>{
    const b=document.createElement('button')
    const title=document.createElement('b')
    title.textContent=item.title;b.append(title)
    if(item.hint){const tag=document.createElement('em');tag.textContent=item.hint;b.append(tag)}
    if(i===selected){b.className='selected';b.insertAdjacentHTML('beforeend',icon('check',18))}
    b.onclick=()=>{closeList();change(i)}
    menu.append(b)
  })
  const r=target.getBoundingClientRect()
  menu.hidden=false
  menu.style.top=below?r.bottom+12+'px':'auto'
  menu.style.bottom=below?'auto':innerHeight-r.top+22+'px'
  menu.style.left=Math.max(9,Math.min(innerWidth-menu.offsetWidth-9,r.left+(r.width-menu.offsetWidth)/2))+'px'
  menu.children[selected]?.focus({preventScroll:true})
  if(menu.children[selected])menu.scrollTop=menu.children[selected].offsetTop-menu.clientHeight/2
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#list')&&!listTarget?.contains(e.target))closeList()
})
const saved=read('config',{})
for(const s of settings)if(s.options.includes(saved[s.id]))config[s.id]=saved[s.id]
function showSettings(){
  el('settings').innerHTML=settings.map(s=>`<button id="${s.id}" class="opt" aria-haspopup="true" aria-expanded="false">
    ${icon(s.symbol)}<span><small>${s.label}</small><b>${s.format(config[s.id])}</b></span>${icon('down')}</button>`).join('')
  for(const s of settings){
    el(s.id).onclick=()=>list(el(s.id),s.options.map(v=>({title:s.format(v),hint:s.hint?.(v)})),s.options.indexOf(config[s.id]),i=>{
      config[s.id]=s.options[i]
      write('config',config);showSettings();el(s.id).focus()
    })
  }
}
showSettings()
function title(){
  el('trackName').innerHTML='<small>Strecke '+pad(selection+1)+' / '+pad(garage.length)+'</small><strong></strong>'
  el('trackName').lastChild.textContent=garage[selection].name
  el('raceName').textContent=garage[selection].name
}
function choose(n){
  closeList()
  selection=(n+garage.length)%garage.length
  title()
  track=buildTrack(garage[selection])
  room.load(track,garage[selection])
  write('selection',selection)
}
el('prev').onclick=()=>choose(selection-1)
el('next').onclick=()=>choose(selection+1)
el('trackName').onclick=()=>list(el('trackName'),garage.map((d,i)=>({title:d.name,hint:i<presets.length?null:'Eigene'})),selection,choose,true)
title()

const shade=el('shade'), dialog=el('dialog')
function dismiss(){
  shade.hidden=true;modalClose=null
  el('editor').inert=false
  for(const node of all('header,#menu,#racing'))node.inert=!el('editor').hidden
}
function modal(html,close,wide=false){
  closeList()
  modalClose=close
  shade.hidden=false
  dialog.classList.toggle('wide',wide)
  dialog.innerHTML=html+(close?`<button id="modalX" class="x round" aria-label="Schließen">${icon('close')}</button>`:'')
  if(close)el('modalX').onclick=close
  for(const node of all('header,#menu,#racing,#editor'))node.inert=true
  dialog.querySelector('.primary,button')?.focus()
}
shade.onclick=e=>{if(e.target===shade)modalClose?.()}
const nameOf=c=>(c.ai?'CPU ':'Spieler ')+(c.index+1)
const dot=i=>`<span class="dot" style="--car:${colors[i]}"></span>`
const btn=(id,symbol,label,main=false)=>`<button id="${id}" class="action${main?' primary':''}">${icon(symbol)}${label}</button>`
const keyline=([gas,brake,turbo],i)=>`<div class="keyline">${dot(i)}<strong>Spieler ${i+1}</strong><span><kbd>${gas}</kbd> Gas</span><span><kbd>${brake}</kbd> Bremse</span><span><kbd>${turbo}</kbd> Turbo</span></div>`
const turboTip='<p><b class="cyan">Turbo</b> · Bei Vollgas zusätzlich <b>L1</b> (Spieler 1 und 3) oder <b>R1</b> (Spieler 2 und 4) halten. Der blaue Balken reicht für 1,2 Sekunden. Loslassen lädt ihn in 4 Sekunden wieder auf.</p>'
function help(){
  modal(`<h2>Steuerung</h2>
    <p>Wählt „2 Spieler“ und teilt einen Controller. Spieler 1 fährt mit <b class="gold">L2</b>, Spieler 2 mit <b class="gold">R2</b>. Drücken gibt Gas, Nachlassen bremst. Spieler 3 und 4 teilen sich den zweiten Controller.</p>
    ${turboTip}
    <div id="triggers"></div><p id="padNote">Drückt eine Taste am Controller, um ihn zu aktivieren.</p>
    ${labels.map(keyline).join('')}
    <p><b class="gold">Kurven</b> · Bei Gelb den Trigger auf etwa zwei Drittel zurücknehmen oder die Gastaste kurz loslassen. Bei Grün wieder beschleunigen. Dauerhaftes Vollgas kostet Grip. Der Wagen bleibt auf der Bahn.</p>
    <p><b class="gold">Looping und Schanze</b> · Mit Schwung anfahren. Mehr Tempo bringt mehr Sprunghöhe. <kbd>Esc</kbd> pausiert das Rennen.</p>
    <p><b class="gold">Spielzeug</b> · Mit der Maus greifen und mit Schwung loslassen. Im Baukasten könnt ihr Hindernisse direkt auf die Bahn legen und mit der Strecke speichern.</p>
    <div class="buttons">${btn('ok','check','Verstanden',true)}</div>`,dismiss,true)
  el('ok').onclick=dismiss
  let indices='',capture=null
  const panel=el('triggers')
  const names=['L2','R2','L1','R1']
  function monitor(){
    if(shade.hidden||!panel.isConnected)return
    const devices=pads().slice(0,2)
    const ids=JSON.stringify(devices.map(p=>p.id))
    if(ids!==indices){
      indices=ids;capture=null
      panel.innerHTML=devices.map((_,j)=>names.map((name,k)=>`<div class="padInput ${k<2?'trigger':'bumper'}"><b>${j+1} · ${name}</b><meter min="0" max="1"></meter><output></output><button>Anlernen</button></div>`).join('')).join('')
      if(devices.length)panel.insertAdjacentHTML('beforeend','<button id="padDefault">Standardbelegung</button>')
      panel.querySelectorAll('.padInput button').forEach((b,i)=>b.onclick=()=>{
        const index=Math.floor(i/4)
        capture={index,side:i%4,rest:values(pads()[index]),id:devices[index].id}
        el('padNote').textContent='Jetzt '+names[i%4]+' vollständig drücken. Andere Tasten dabei loslassen.'
      })
      if(el('padDefault'))el('padDefault').onclick=()=>{
        for(const p of devices)delete bindings[p.id]
        write('bindings',bindings);capture=null
        el('padNote').textContent='Standardbelegung aktiv.'
      }
      el('padNote').textContent=devices.length?'Bei falscher Anzeige alle Tasten loslassen und „Anlernen“ wählen.':'Drückt eine Taste am Controller, um ihn zu aktivieren.'
    }
    if(capture){
      const m=learn(capture.rest,values(devices[capture.index]))
      if(m){
        const map=bindings[capture.id]??={}
        map[capture.side]=m;write('bindings',bindings);capture=null
        el('padNote').textContent='Gespeichert. Prüft den Ausschlag von 0 bis 100 %.'
      }
    }
    panel.querySelectorAll('meter').forEach((meter,i)=>{
      const pad=devices[Math.floor(i/4)],turbo=i%4>=2
      const value=turbo?Number(bumper(pad,i%2,bindings)):trigger(pad,i%2,bindings)??0
      meter.value=value;meter.nextElementSibling.textContent=turbo?(value?'AN':'AUS'):Math.round(value*100)+' %'
    })
    requestAnimationFrame(monitor)
  }
  monitor()
}
el('help').onclick=help
el('garage').onclick=()=>{
  const pending=choices.slice()
  let lane=0
  modal(`<h2>Garage</h2><p>Wählt eine Spur und dann das Auto. Alle Modelle fahren gleich schnell.</p>
    <div class="lanes">${colors.map((c,i)=>`<button style="--car:${c}">${dot(i)} Spur ${i+1}</button>`).join('')}</div>
    <div class="models">${models.map(n=>`<button><canvas width="320" height="177"></canvas><b>${n}</b></button>`).join('')}</div>
    <p id="chosen"></p><div class="buttons">${btn('useCars','check','Übernehmen',true)}</div>`,dismiss,true)
  const lanes=all('.lanes button'),cars=all('.models button')
  const update=()=>{
    lanes.forEach((b,i)=>b.setAttribute('aria-pressed',i===lane))
    cars.forEach((b,i)=>b.setAttribute('aria-pressed',pending[lane]===i))
    el('chosen').innerHTML=pending.map((m,i)=>dot(i)+' '+models[m]).join(' &nbsp; ')
  }
  lanes.forEach((b,i)=>b.onclick=()=>{lane=i;update()})
  cars.forEach((b,i)=>b.onclick=()=>{pending[lane]=i;update()})
  el('useCars').onclick=()=>{
    choices.splice(0,4,...pending);write('cars',choices)
    room.setCars(choices);room.draw();dismiss()
  }
  update()
  room.thumbnails(all('.models canvas'))
}
el('tidy').onclick=()=>room.toys.restart()
let closeWorkshop
function exitEditor(){
  closeWorkshop?.();closeWorkshop=null
  el('editor').hidden=true
  el('editor').replaceChildren()
  dismiss()
}
function saveGarage(index,msg){
  const stored=write('tracks',garage.slice(presets.length))
  exitEditor()
  choose(index)
  toast(stored?msg:'Speicher gesperrt. Änderungen gelten nur bis zum Schließen.')
  audio.play('save')
}
el('build').onclick=()=>{
  closeList()
  for(const node of all('header,#menu'))node.inert=true
  const actions={
    light:toggleNight,
    click:()=>audio.play('save'),
    free(){
      closeWorkshop?.();closeWorkshop=null
      const current=garage[selection]
      editTrack(current.parts?presets[0]:current,!current.parts&&selection>=presets.length,actions)
    },
    discard:exitEditor,
    save(design,draft){
      const idx=draft?garage.length:selection
      garage[idx]=design
      saveGarage(idx,'Strecke gespeichert')
    },
    remove(){
      modal(`<h2>Strecke löschen?</h2><p>Die eigene Strecke wird aus diesem Browser gelöscht.</p><div class="buttons">${btn('keep','left','Abbrechen')}${btn('confirm','trash','Löschen',true)}</div>`,dismiss)
      el('keep').onclick=dismiss
      el('confirm').onclick=()=>{garage.splice(selection,1);saveGarage(0,'Strecke gelöscht')}
    }
  }
  closeWorkshop=workshop(room,garage[selection],selection>=presets.length,actions)
}

const held=new Set(), touch=new Map()
const padActive=new Set()
const clearControls=()=>{held.clear();touch.clear()}
function readControls(){
  const devices=pads()
  const pressed=new Set([...held,...touch.values()])
  return keys.map(([gas,brake,turboKey],i)=>{
    const v=trigger(devices[i>>1],i%2,bindings)
    if(v>0)padActive.add(i)
    if(pressed.has(gas)||pressed.has(brake)||v==null)padActive.delete(i)
    const turbo=pressed.has(turboKey)||bumper(devices[i>>1],i%2,bindings)
    return {gas:pressed.has(gas)||v>0,brake:pressed.has(brake),trigger:padActive.has(i)?v:null,turbo}
  })
}
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){
    if(e.repeat)return
    if(!el('list').hidden)closeList()
    else if(!shade.hidden)modalClose?.()
    else if(!el('editor').hidden)exitEditor()
    else if(race)pause()
    return
  }
  if(!shade.hidden||!el('editor').hidden||!el('list').hidden)return
  if(race&&!paused){
    if(keys.flat().includes(e.code)){
      e.preventDefault();held.add(e.code)
    }else if(e.code==='KeyP'&&!e.repeat)pause()
  }else if(!race&&room){
    if(e.code==='ArrowRight')choose(selection+1)
    if(e.code==='ArrowLeft')choose(selection-1)
  }
})
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('blur',()=>{clearControls();if(race&&!paused)pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&race&&!paused)pause()})
let driverEls=[],markerEls=[],lastUpdate=0,frameRequest
function raceView(active){
  for(const id of ['menu','picker','help','garage'])el(id).hidden=active
  for(const id of ['timing','pause','racing'])el(id).hidden=!active
  el('toast').hidden=true
  el('last').hidden=true
  dismiss();closeList();clearControls()
  paused=false
}
function home(){
  cancelAnimationFrame(frameRequest)
  audio.update(null)
  race=null;raceView(false)
  room.draw()
}
function pause(){
  if(!race||paused||race.state==='finished')return
  paused=true;touch.clear()
  cancelAnimationFrame(frameRequest)
  audio.update(null)
  const resume=()=>{
    dismiss();paused=false
    lastUpdate=performance.now()
    frameRequest=requestAnimationFrame(animate)
  }
  modal(`<h2>Rennpause</h2><p>${config.players} Spieler · ${difficulty[config.difficulty]} · ${config.laps} ${config.laps===1?'Runde':'Runden'}</p>
    ${labels.slice(0,config.players).map(keyline).join('')}
    ${turboTip}
    <p>L2 für Spieler 1, R2 für Spieler 2. Bei Gelb den Druck verringern, bei Grün wieder Gas geben. Loopings und Schanzen mit Schwung nehmen.</p>
    <div class="buttons">${btn('toMenu','home','Menü')}${btn('retry','laps','Neustart')}${btn('resume','play','Weiter',true)}</div>`,resume)
  el('resume').onclick=resume;el('toMenu').onclick=home;el('retry').onclick=start
}
el('pause').onclick=pause
function result(){
  audio.update(null);audio.play('finish')
  paused=true;clearControls()
  const rows=race.cars.slice().sort((a,b)=>a.rank-b.rank)
  const win=rows[1].rank===1?'Geteilter Sieg!':nameOf(rows[0])+' gewinnt!'
  modal(`<div class="winner">${icon('trophy',40)}<h2>${win}</h2></div>
    <div class="results">
      <div><small>Platz</small><small>Fahrer</small><small>Beste Runde</small><small>Gesamtzeit</small></div>
      ${rows.map(c=>`<div><b>${c.rank}.</b><strong>${dot(c.index)} ${nameOf(c)}</strong><span>${time(c.bestLap)}</span><b>${c.finished?time(c.finishTime):c.lapTimes.length+' / '+race.laps+' R.'}</b></div>`).join('')}
    </div>
    ${rows.some(c=>!c.finished)?'<p>Für Fahrer ohne Zieleinlauf werden die abgeschlossenen Runden angezeigt.</p>':''}
    <div class="buttons">${btn('toMenu','home','Hauptmenü')}${btn('retry','laps','Noch einmal',true)}</div>`,home,true)
  el('toMenu').onclick=home;el('retry').onclick=start
}
function driver(c){
  const i=c.index
  const pedal=(k,title)=>`<button class="pedal" data-key="${keys[i][k]}"><kbd>${labels[i][k]}</kbd>${title}</button>`
  return `<article class="driver plate${c.ai?' cpu':''}" style="--car:${colors[i]}">
    <div class="who"><b class="position"></b><strong>${nameOf(c)}</strong><small class="lap"></small></div>
    <div class="meter"><div></div></div>
    <div class="telemetry"><strong></strong><span></span></div>
    ${c.ai?'':`<div class="controls">${pedal(0,'Gas')}${pedal(1,'Bremse')}${pedal(2,'Turbo')}</div>`}
  </article>`
}
function start(){
  cancelAnimationFrame(frameRequest)
  audio.update(null)
  raceView(true)
  padActive.clear()
  room.toys.restart()
  race=new Race(track,config)
  race.contact=(car,p)=>room.toys.contact(car,p)
  el('drivers').innerHTML=race.cars.map(driver).join('')
  el('markers').innerHTML=race.cars.map(c=>`<div class="marker ${c.ai?'bot':''}" style="--car:${colors[c.index]}"><b>${c.index+1}</b></div>`).join('')
  markerEls=all('.marker')
  for(const pedal of all('.pedal')){
    pedal.onpointerdown=e=>{
      e.preventDefault()
      touch.set(e.pointerId,pedal.dataset.key)
      pedal.setPointerCapture(e.pointerId)
    }
    pedal.onlostpointercapture=pedal.onpointercancel=pedal.onpointerup=e=>touch.delete(e.pointerId)
    pedal.oncontextmenu=e=>e.preventDefault()
  }
  driverEls=all('.driver').map(node=>({
    position:node.querySelector('.position'),lap:node.querySelector('.lap'),bar:node.querySelector('.meter div'),
    speed:node.querySelector('.telemetry strong'),status:node.querySelector('.telemetry span'),
    pedals:node.querySelectorAll('.pedal'),crashes:0,laps:0
  }))
  const count=el('countdown')
  count.dataset.value=''
  drawUI(readControls())
  room.draw(race,markerEls)
  lastUpdate=performance.now()
  frameRequest=requestAnimationFrame(animate)
}
el('play').onclick=start
function drawUI(inputs){
  const n=Math.ceil(race.countdown)
  const count=el('countdown')
  const cue=n?String(n):race.time<.72?'Los!':''
  if(count.dataset.value!==cue){
    if(cue)audio.play(n?'count':'go')
    count.dataset.value=cue
    count.hidden=!cue
    count.innerHTML=`<b>${cue}</b>${n?'<span>Bei Gelb Gas reduzieren · L2 / R2</span>':''}`
  }
  el('time').textContent=time(race.time)
  if(race.remaining!==null){
    el('last').hidden=false
    el('last').textContent='Noch '+Math.ceil(race.remaining)+' s'
  }
  for(const c of race.cars){
    const i=c.index,d=driverEls[i],marker=markerEls[i]
    if(c.crashes!==d.crashes&&!c.ai)audio.play('crash')
    if(c.lapTimes.length!==d.laps&&!c.ai&&!c.finished)audio.play('lap')
    d.crashes=c.crashes;d.laps=c.lapTimes.length
    d.position.textContent=c.rank+'.'
    d.lap.textContent=c.finished?'Ziel':'Runde '+(c.lapTimes.length+1)+'/'+race.laps
    const loop=c.inLoop||track.sample(c.dist+3.4).loop>=0
    const warn=c.warning>=.87?'#ffcd24':null
    const good=c.clean||c.prepared||c.boost
    let status=''
    if(c.finished)status='Im Ziel'
    else if(c.impact)status='Kontakt!'
    else if(c.launch)status='Sprung!'
    else if(c.ai)status='Computer'
    else if(n)status='Bereit'
    else if(c.turbo&&!warn)status='Turbo!'
    else if(loop)status='Looping · Gas!'
    else if(c.slide)status='Rutscht'
    else if(warn)status='Gas senken!'
    else if(c.clean||c.prepared)status='Jetzt Gas!'
    else if(c.boost && inputs[i].gas)status='Schub!'
    else if(inputs[i].trigger!=null)status=(i%2?'R2 ':'L2 ')+Math.round(c.power*100)+' %'
    else if(c.braking)status='Bremse'
    else if(inputs[i].gas)status='Gas'
    else if(c.speed<.1)status='Gas halten'
    else status='Rollt'
    d.bar.style.transform='scaleX('+Math.min(1,c.speed/race.maxSpeed)+')'
    d.bar.style.background=warn||(good?'#61f7cc':colors[i])
    d.speed.textContent=c.finished?time(c.finishTime):kmh(c.speed)+' km/h'
    d.status.textContent=status
    d.status.style.color=c.crash||c.slide?'#ff786c':loop?'#6deaff':warn||(good?'#61f7cc':'')
    d.pedals[0]?.classList.toggle('pressed',inputs[i].gas&&!inputs[i].brake)
    d.pedals[1]?.classList.toggle('pressed',c.braking)
    if(!c.ai){
      const button=d.pedals[2]
      if(c.turbo&&!d.turbo)audio.play('turbo')
      d.turbo=c.turbo
      button.classList.toggle('pressed',c.turbo)
      button.style.setProperty('--charge',Math.round(c.charge*100)+'%')
      if(c.turbo&&!warn&&!c.impact)d.status.style.color='#60eaff'
    }
    marker.style.setProperty('--warn',c.crash?'#ff5448':warn||(good?'#61f7cc':'transparent'))
    marker.classList.toggle('warning',!!warn||!!c.crash||!!good)
    marker.firstChild.textContent=c.crash?'!':String(i+1)
    marker.hidden=c.finished
  }
}
function animate(now){
  if(paused||!race)return
  const dt=Math.max(0,Math.min(.18,(now-lastUpdate)/1000))
  lastUpdate=now
  const inputs=readControls()
  race.update(dt,inputs)
  drawUI(inputs)
  if(!race.countdown && race.cars.some(c=>c.speed || c.crash || c.braking || c.finished))room.draw(race,markerEls)
  audio.update(race)
  if(race.state==='finished') result()
  else frameRequest=requestAnimationFrame(animate)
}
window.addEventListener('resize',()=>{
  closeList()
  room?.resize()
  if(room&&race)room.draw(race,markerEls)
})
async function init(){
  try{
    await document.fonts.ready
    room=new Bedroom(el('world'),track,garage[selection],choices,night)
    el('loading').hidden=true
  }catch(error){
    console.error(error)
    el('loading').textContent='3D-Ansicht konnte nicht starten. Bitte im aktuellen Chrome, Edge oder Firefox mit aktiver Grafikbeschleunigung öffnen.'
  }
}
init()
