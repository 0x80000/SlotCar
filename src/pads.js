// One controller serves two drivers. Non-standard devices can learn
// either a button or an axis, including its resting value and polarity.
export function pads(){
  try{return Array.from(navigator.getGamepads?.()??[]).filter(p=>p?.connected!==false&&p)}
  catch{return []}
}
export function values(pad){
  if(!pad)return {}
  const out={}
  Array.from(pad.buttons).forEach((b,i)=>out['b'+i]=b.value)
  Array.from(pad.axes).forEach((a,i)=>out['a'+i]=a)
  return out
}
export function trigger(pad,side,bindings={}){
  if(!pad)return null
  const map=bindings[pad.id]?.[side]
  const v=map?(values(pad)[map.key]-map.rest)/map.span:pad.buttons[6+side]?.value
  return Number.isFinite(v)?Math.max(0,Math.min(1,(v-.035)/.945)):null
}
export function bumper(pad,side,bindings={}){
  if(!pad)return false
  const map=bindings[pad.id]?.[side+2]
  if(map)return (values(pad)[map.key]-map.rest)/map.span>.5
  const button=pad.buttons[4+side]
  return !!button?.pressed || button?.value>.5
}
export function learn(rest,current){
  const candidates=Object.keys(rest).map(key=>({key,rest:rest[key],span:current[key]-rest[key]}))
    .filter(x=>Math.abs(x.span)>.55)
  candidates.sort((a,b)=>Math.abs(b.span)-Math.abs(a.span))
  const best=candidates[0]
  if(!best)return null
  best.span=(best.span>0?1:best.key.startsWith('a')?-1:0)-best.rest
  return best
}
