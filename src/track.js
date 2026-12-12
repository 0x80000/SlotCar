// All dimensions in model metres. A design is a closed polygon whose corners
// are filleted. Loops are attached to the outgoing edge of a control point.
export const presets = [
  {
    name: 'Spielzimmer GP',
    points: [[-10.65,5.25],[-.1,5.25],[4.3,.55],[10.75,.55],[10.75,-4.8],[6.9,-4.8],[-10.65,-3.55]],
    loops: [5], radius: 2.85
  },
  {
    name: 'Kissenkurve',
    points: [[-10.5,5.35],[10.5,5.35],[10.5,-5.5],[3.3,-5.5],[.5,.1],[-3.4,.1],[-4.7,-5.5],[-10.5,-5.5]],
    loops: [], radius: 2.7
  },
  {
    name: 'Doppelwirbel',
    points: [[-10.7,3.8],[10.7,3.8],[10.7,-3.8],[-10.7,-3.8]],
    loops: [0,2], radius: 2.9
  },
  {
    name: 'Flitzer-Oval',
    points: [[-10,5],[10,5],[10,-5],[-10,-5]],
    loops: [], radius: 4.7
  }
]

export const LANE = .64
export const HALF = 1.44
export const GROUND = .124
export const LOOP_SPAN = 10.6
const RADIUS = 2.3, SHIFT = 1.8, LEAD = .52
const PI = Math.PI
const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1])
const dir = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0])
const move = (a,angle,s) => [a[0]+Math.cos(angle)*s,a[1]+Math.sin(angle)*s]
const mix = (a,b,f) => a+(b-a)*f
const wrap = (t,len) => ((t%len)+len)%len

export function corners({points, radius = 2.8}) {
  const n = points.length
  return points.map((p,i) => {
    const a=points[(i+n-1)%n], b=points[(i+1)%n]
    const start=dir(a,p), end=dir(p,b)
    const angle=wrap(end-start+PI,2*PI)-PI
    const factor=Math.tan(Math.abs(angle)/2)
    const r=Math.min(radius, .49*Math.min(dist(a,p),dist(p,b))/Math.max(.0001,factor))
    const cut=r*factor
    const entry=move(p,start,-cut), exit=move(p,end,cut)
    const center=move(entry,start+Math.sign(angle)*PI/2,r)
    return {entry,exit,center,angle,start,end,r}
  })
}

export function segments(design) {
  const c=corners(design)
  return c.map((turn,i) => {
    const from=turn.exit, to=c[(i+1)%c.length].entry
    const len=dist(from,to)
    return {turn,from,to,len,mid:move(from,turn.end,len/2),i,loop:design.loops.includes(i)}
  })
}

function frame(x,z,theta,curvature=0,loop=-1) {
  const a=Math.cos(theta), b=Math.sin(theta)
  let y=GROUND, c=1, s=0, k=0
  if(loop>=0){
    c=Math.cos(loop*2*PI)
    s=Math.sin(loop*2*PI)
    y+=RADIUS*(1-c)
    const drift=(1-c)/PI, arc=Math.hypot(c*RADIUS+LEAD*drift,s*RADIUS)
    s=s*RADIUS/arc
    c=(c*RADIUS+LEAD*drift)/arc
    k=SHIFT*drift/arc
  }
  const d=1/Math.hypot(1,k)
  return {x,y,z,curvature,loop,slope:s*d,
    fx:(a*c+b*k)*d, fy:s*d, fz:(b*c-a*k)*d,
    rx:(b-a*c*k)*d, ry:-s*k*d, rz:(-a-b*c*k)*d,
    ux:-a*s, uy:c, uz:-b*s}
}

function buildPath(edges) {
  const nodes=[]
  function line(from,length,theta) {
    const count=Math.ceil(length/.085)
    for(let i=0;i<count;i++) nodes.push(frame(...move(from,theta,length*i/count),theta))
  }
  for(const {turn,from,len,mid,loop} of edges){
    const {angle,center,start,end,r}=turn
    const count=Math.ceil(r*Math.abs(angle)/.07)
    for(let j=0;j<count;j++){
      const theta=start+angle*j/count
      nodes.push(frame(...move(center,theta-Math.sign(angle)*PI/2,r),theta,1/r))
    }
    if(!loop || len<LOOP_SPAN) {
      line(from,len,end)
      continue
    }
    const offset=(s,t)=>move(move(mid,end,s),end-PI/2,t)
    line(from,(len-LOOP_SPAN)/2,end)
    // Two smooth approaches connect to the opposite sides of a helical
    // loop. The lateral drift vanishes at the joints to avoid any kink.
    function ramp(side) {
      const span=LOOP_SPAN/2-LEAD
      for(let j=0;j<90;j++){
        const t=side<0 ? 1-j/90 : j/90
        const pos=side*(LEAD+span*t)
        const delta=side*SHIFT*(.5+.5*Math.cos(t*PI))
        const slope=-(SHIFT*PI/(2*span))*Math.sin(t*PI)
        const bend=SHIFT*PI*PI/(2*span*span)*Math.abs(Math.cos(t*PI))/(1+slope*slope)**1.5
        nodes.push({...frame(...offset(pos,delta),end-Math.atan(slope),bend),ramp:true})
      }
    }
    ramp(-1)
    for(let j=0;j<244;j++) {
      const t=j/244, drift=2*t-1-Math.sin(t*2*PI)/PI
      const p=offset(RADIUS*Math.sin(t*2*PI)+LEAD*drift,SHIFT*drift)
      nodes.push(frame(...p,end,0,t))
    }
    ramp(1)
    line(offset(LOOP_SPAN/2,0),(len-LOOP_SPAN)/2,end)
  }
  return nodes
}

export function buildTrack(design) {
  if(design.parts)return assemble(design.parts,design.size)
  const n=design.points.length
  if(n<3) throw Error('Setze mindestens drei Punkte.')
  const edges=segments(design)
  let start=null
  for(const edge of edges) {
    if(edge.turn.r<1.7) throw Error('Kurve '+(edge.i+1)+' ist zu eng. Ziehe die Punkte weiter auseinander.')
    if(edge.loop && edge.len<LOOP_SPAN) throw Error('Für den Looping ab Punkt '+(edge.i+1)+' ist die Gerade zu kurz.')
    if(!edge.loop && (!start || edge.len>start.len)) start=edge
  }
  if(!start || start.len<1.5) throw Error('Lass eine freie Gerade für den Start.')
  if(!edges[0].loop && edges[0].len>=2.6) start=edges[0]
  const nodes=buildPath(edges)
  // Start close to the middle of the first long enough straight.
  const target=move(start.from,start.turn.end,start.len*.52)
  let nearest=Infinity, at=0
  nodes.forEach(({x,z},i)=>{
    const distance=dist([x,z],target)
    if(distance<nearest) {nearest=distance;at=i}
  })
  nodes.push(...nodes.splice(0,at))
  return measure(nodes,edges)
}

function measure(nodes,edges,modular=false,size=0) {
  const N=nodes.length
  let length=0
  for(let i=0;i<N;i++) {
    const a=nodes[i], b=nodes[(i+1)%N]
    a.d=length
    a.index=i
    length+=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  }
  // Reject intersections and approaches too close to fit all four lanes.
  const ground=nodes.filter((p,i)=>i%3===0 && p.loop<0)
  for(let i=0;i<ground.length;i++){
    const a=ground[i]
    if(Math.abs(a.x)>(modular?12.62:11.53)+size*CELL || Math.abs(a.z)>(modular?7.25:6.18)+size*CELL) {
      const e=Error('Verschiebe die Strecke weiter in die Mitte.')
      e.code='BOUNDS'
      throw e
    }
    for(let j=i+1;j<ground.length;j++){
      const b=ground[j], span=b.d-a.d
      if(span<4.2||length-span<4.2) continue
      if((a.x-b.x)**2+(a.z-b.z)**2<2.94**2) throw Error('Die Fahrbahnen überlappen sich. Lass mehr Platz.')
    }
  }
  function sample(distance) {
    const d=wrap(distance,length)
    let l=0,h=N
    while(l+1<h) {
      const m=(l+h)>>1
      if(nodes[m].d<=d) l=m
      else h=m
    }
    return nodes[l]
  }
  function pose(distance) {
    const a=sample(distance)
    const b=nodes[(a.index+1)%N]
    const t=(wrap(distance,length)-a.d)/((b.d||length)-a.d)
    const p={...a}
    if(a.jump!=null)p.jump=mix(a.jump,b.jump??7.2,t)
    for(const k of ['x','y','z','fx','fy','fz','rx','ry','rz','ux','uy','uz']) p[k]=mix(a[k],b[k],t)
    return p
  }
  return {nodes,edges,length,sample,pose,size}
}

// Each piece is addressed by the top-left cell of its footprint. Ports
// live on cell edges, so a connection has an exact position and tangent.
export const CELL=3.6
export function flight(p,speed){
  if(!(p.jump>2 && p.jump<5.2))return p
  const t=(p.jump-2)/3.2,height=Math.min(1.16,.065*speed)
  const pitch=Math.atan(4*height*(1-2*t)/3.2)
  return {...p,y:GROUND+.6+4*height*t*(1-t),airborne:true,
    fx:-p.rz*Math.cos(pitch),fy:Math.sin(pitch),fz:p.rx*Math.cos(pitch),
    ux:p.rz*Math.sin(pitch),uy:Math.cos(pitch),uz:-p.rx*Math.sin(pitch)}
}
export const types=['straight','double','curve','wide','loop','jump']
export function grid(size=0){
  if(![0,1,2].includes(size))throw Error('Ungültige Zimmergröße')
  return {cols:7+size*2,rows:4+size*2}
}
export function shape(p){
  const bend=p.kind==='curve'||p.kind==='wide'
  const span=p.kind==='loop'?3:['double','wide','jump'].includes(p.kind)?2:1
  const w=bend||!(p.r%2)?span:1,h=bend||p.r%2?span:1
  const x=p.x+(w-1)/2,z=p.z+(h-1)/2
  const turn=(u,v)=>[[u,v],[-v,u],[-u,-v],[v,-u]][p.r]
  const ports=[[-span/2,bend?(span-1)/2:0],bend?[(span-1)/2,-span/2]:[span/2,0]]
    .map(([u,v])=>{const [a,b]=turn(u,v);return [x+a,z+b]})
  const cells=[]
  for(let i=p.x;i<p.x+w;i++)for(let j=p.z;j<p.z+h;j++)cells.push([i,j])
  return {x,z,w,h,bend,span,ports,cells}
}
export function checkParts(parts,size=0){
  const {cols,rows}=grid(size)
  if(!Array.isArray(parts)||parts.length>cols*rows)throw Error('Ungültiger Bauplan')
  const taken=new Set()
  for(const p of parts){
    if(!types.includes(p.kind)||![p.r,p.x,p.z].every(Number.isInteger)||p.r<0||p.r>3)throw Error('Ungültiges Teil')
    for(const [x,z] of shape(p).cells){
      if(x<0||x>=cols||z<0||z>=rows)throw Error('Teil liegt außerhalb des Baufelds.')
      if(taken.has(x+cols*z))throw Error('Hier liegt schon eine Schiene.')
      taken.add(x+cols*z)
    }
  }
}
export function connections(parts){
  const sockets=new Map()
  parts.forEach((p,i)=>shape(p).ports.forEach((pos,end)=>{
    const key=pos.join(',')
    if(!sockets.has(key))sockets.set(key,[])
    sockets.get(key).push({i,end,pos})
  }))
  return sockets
}
export function sectionNodes(p,reverse=false,size=0){
  const {ports,span,bend}=shape(p)
  const world=([x,z])=>[(x-3-size)*CELL,(z-1.5-size)*CELL]
  const from=world(ports[+reverse]),to=world(ports[+!reverse])
  const theta=dir(from,to),len=span*CELL
  if(p.kind==='jump'){
    // Two opposing launch lips with a recessed safety rail in between.
    return Array.from({length:145},(_,i)=>{
      const d=i*.05,edge=Math.min(d,len-d)
      const f=frame(...move(from,theta,d),theta)
      const side=d<len/2?1:-1
      const height=edge<=2?.15*edge*edge:Math.max(.025,.6-2.3*(edge-2))
      const slope=edge<=2?.3*edge:height>.025?-2.3:0
      const pitch=Math.atan(slope*side),c=Math.cos(pitch),s=Math.sin(pitch)
      return {...f,y:GROUND+height,fx:f.fx*c,fy:s,fz:f.fz*c,
        ux:-f.fx*s,uy:c,uz:-f.fz*s,slope:s,jump:d}
    })
  }
  if(!bend){
    const turn={angle:0,end:theta,r:1}
    return [...buildPath([{turn,from,len,mid:move(from,theta,len/2),loop:p.kind==='loop'}]),frame(...to,theta)]
  }
  const sign=reverse?1:-1,r=(span-.5)*CELL
  const start=theta-sign*PI/4,center=move(from,start+sign*PI/2,r)
  const count=Math.ceil(r*PI/.14)
  return Array.from({length:count+1},(_,i)=>{
    const angle=start+sign*i/count*PI/2
    return frame(...move(center,angle-sign*PI/2,r),angle,1/r)
  })
}
function assemble(parts,size=0){
  checkParts(parts,size)
  const sockets=connections(parts)
  const open=[...sockets.values()].filter(s=>s.length!==2)
  if(open.length)throw Error(open.length+' offene Enden')
  const start=parts.findIndex(p=>['straight','double'].includes(p.kind))
  if(start<0)throw Error('Eine Gerade für den Start fehlt.')
  const seen=new Set(),nodes=[]
  let i=start,end=0,offset=0
  while(!seen.has(i)){
    seen.add(i)
    const p=parts[i],section=sectionNodes(p,!!end,size)
    section.pop()
    if(i===start)offset=Math.floor(section.length/2)
    nodes.push(...section)
    const key=shape(p).ports[1-end].join(',')
    const next=sockets.get(key).find(s=>s.i!==i)
    i=next.i;end=next.end
  }
  if(seen.size!==parts.length)throw Error('Verbinde alle Teile zu einer einzigen Runde.')
  nodes.push(...nodes.splice(0,offset))
  return measure(nodes,[],true,size)
}

// If the loop's S-bend would overhang the build area, try drawing the
// two ends of this straight closer to the centre, preserving its direction.
export function withLoop(design,index) {
  const updated={...design,loops:[...design.loops,index]}
  try { buildTrack(updated);return updated }
  catch(e) { if(e.code!=='BOUNDS')return updated }
  const edge=segments(updated)[index]
  const [x,z]=edge.mid
  const size=Math.hypot(x,z)
  if(!size)return updated
  const next=(index+1)%design.points.length
  for(let i=1;i<=21;i++) {
    const points=design.points.map((p,j)=>j===index||j===next?[p[0]-.1*i*x/size,p[1]-.1*i*z/size]:p)
    if(points.some(([x,z])=>Math.abs(x)>11.51||Math.abs(z)>6.15))continue
    const candidate={...updated,points}
    try {buildTrack(candidate);return candidate}catch{}
  }
  return updated
}
