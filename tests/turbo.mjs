import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    window.turbo=[true,false,false,true]
    navigator.getGamepads=()=>[0,1].map(j=>({
      connected:true,id:'Pad '+j,axes:[],
      buttons:Array.from({length:16},(_,i)=>({value:Number(
        i===6||i===7||((i===4||i===5)&&window.turbo[j*2+i-4])
      )}))
    }))
  })
  await page.goto(pathToFileURL(resolve('SlotClub.html')).href,{timeout:60000})
  await page.waitForSelector('#loading',{state:'hidden',timeout:45000})
  await page.click('#help')
  const outputs=page.locator('.bumper output')
  assert.deepEqual(await outputs.allTextContents(),['AN','AUS','AUS','AN'])
  await page.evaluate(()=>window.turbo=[false,true,true,false])
  await page.waitForFunction(()=>document.querySelector('.bumper output').textContent==='AUS')
  assert.deepEqual(await outputs.allTextContents(),['AUS','AN','AN','AUS'])
  await page.click('#ok')
  await page.click('#players')
  await page.click('#list button:nth-child(4)')
  await page.click('#play')
  const sample=()=>page.evaluate(()=>Array.from(document.querySelectorAll('.pedal:nth-child(3)'),b=>parseInt(b.style.getPropertyValue('--charge'))))
  await page.waitForSelector('.pedal:nth-child(3).pressed')
  const charge=await sample()
  console.log('After launch',charge)
  assert.equal(charge[0],100)
  assert.equal(charge[3],100)
  assert.ok(charge[1]<100 && charge[1]===charge[2])
  await page.screenshot({path:'tests/screenshots/turbo.jpg',quality:94})
  await page.evaluate(()=>window.turbo=[true,true,false,false])
  await page.waitForFunction(()=>document.querySelectorAll('.pedal:nth-child(3).pressed').length===2)
  await page.waitForFunction(()=>parseInt(document.querySelector('.pedal:nth-child(3)').style.getPropertyValue('--charge'))<100)
  const later=await sample()
  console.log('Both sides on pad 1',later)
  assert.ok(later[0]<100 && later[1]<later[2] && later[3]===100)
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(()=>parseInt(document.querySelectorAll('.pedal:nth-child(3)')[3].style.getPropertyValue('--charge'))<100)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
