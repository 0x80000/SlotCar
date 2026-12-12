import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('console',m=>{ if(m.type()==='error')errors.push(m.text()); console.log(m.type(),m.text().slice(0,200)) })
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,250))})
  const click=s=>page.locator(s).click({timeout:15000})
  const snap=name=>page.screenshot({path:'tests/screenshots/'+name+'.jpg',quality:94})
  const load=()=>page.waitForSelector('#loading',{state:'hidden',timeout:45000})
  await page.goto(pathToFileURL(resolve('SlotClub.html')).href,{timeout:60000})
  await load()
  await snap('toys')
  await page.mouse.move(955,480)
  await page.mouse.down()
  await page.mouse.move(800,375,{steps:6})
  await snap('held')
  await page.mouse.move(640,342,{steps:3})
  await page.mouse.up()
  await page.waitForTimeout(2100)
  await snap('thrown')
  assert.ok(await page.isVisible('#tidy'))
  await click('#tidy')
  await page.mouse.move(1183,328)
  await page.mouse.down()
  await page.mouse.move(760,350,{steps:10})
  await page.mouse.up()
  assert.ok(await page.isVisible('#tidy'))
  await page.waitForTimeout(600)
  await snap('ball')
  await click('#tidy')
  await click('#build')
  await snap('pieces')
  async function drag(source,target){
    const center=async s=>{const r=await page.locator(s).boundingBox();return [r.x+r.width/2,r.y+r.height/2]}
    await page.mouse.move(...await center(source))
    await page.mouse.down()
    await page.mouse.move(...await center(target),{steps:6})
    await page.mouse.up()
  }
  const cell=(x,z)=>'[data-cell="'+x+'-'+z+'"]'
  await drag('[data-kind="straight"]',cell(3,3))
  await snap('ready')
  console.log(await page.innerText('#condition'))
  assert.ok(await page.isEnabled('#storeKit'))
  await drag(cell(3,3),cell(3,2))
  assert.ok(await page.isDisabled('#storeKit'))
  await click('#rewind')
  await click('#storeKit')
  await snap('assembled')
  await page.reload()
  await load()
  assert.equal(await page.innerText('#trackName strong'),'Meine Rennbahn')
  await click('#build')
  await click('#blank')
  await drag('[data-kind="wide"]',cell(0,0))
  await click('#rotate')
  await click('#drop')
  assert.equal(await page.innerText('#condition'),'Leeres Baufeld')
  for(const [kind,x,z] of [['curve',0,0],['curve',6,0],['curve',6,3],['curve',0,3],
    ['straight',1,0],['straight',5,0],['loop',3,0],['double',0,1],['double',6,1],
    ['double',1,3],['double',5,3],['straight',3,3]]){
    await drag('[data-kind="'+kind+'"]',cell(x,z))
  }
  await snap('new')
  console.log('from scratch',await page.innerText('#condition'))
  assert.ok(await page.isEnabled('#storeKit'))
  await click('#storeKit')
  await click('#play')
  await page.keyboard.down('w')
  await page.waitForSelector('.results',{timeout:60000})
  console.log(await page.innerText('.results'))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
