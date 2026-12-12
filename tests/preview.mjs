import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.on('console',m=>console.log(m.type(),m.text().slice(0,400)))
  page.on('pageerror',e=>console.error(e.message,e.stack?.slice(0,500)))
  await page.goto(pathToFileURL(resolve('SlotClub.html')).href,{timeout:60000})
  const snap=async name=>{
    await page.waitForTimeout(400)
    await page.screenshot({path:'tests/screenshots/'+name+'.jpg',quality:94})
  }
  await page.waitForSelector('#loading',{state:'hidden',timeout:45000})
  await snap('preview')
  if(process.argv.includes('--layouts')){
    await page.setViewportSize({width:390,height:844})
    await snap('phone')
    await page.setViewportSize({width:844,height:390})
    await snap('short')
    await page.setViewportSize({width:1152,height:648})
    await page.click('#next')
    await snap('course2')
    await page.click('#next')
    await snap('course3')
    await page.click('#prev')
    await page.click('#players')
    await page.click('#list button:nth-child(4)')
    await page.click('#play')
    await page.waitForSelector('#countdown',{state:'hidden'})
    await snap('four')
  }
} finally { await browser.close() }
