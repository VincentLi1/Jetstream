import {webkit,chromium} from 'playwright'
import {share} from './phone.js'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const live=process.argv.includes('--live')
const wifi=live||process.argv.includes('--wifi')
const phone=await share(live?{}:wifi?{model:false}:{ip:'127.0.0.1',model:false})
const folder=process.env.PREVIEW
try{
  assert.equal(phone.model,live,'Guard declined or model missing')
  const origin=new URL(phone.url).origin
  assert.equal((await fetch(origin+'/')).status,404)
  assert.equal((await fetch(phone.url,{method:'POST',body:'{}'})).status,403)
  assert.equal((await fetch(phone.url,{method:'POST',headers:{Origin:origin},body:'{}'})).status,live?400:503)
  const html=await (await fetch(phone.pairUrl)).text()
  assert(html.includes('<svg')&&html.includes(phone.url))
  const browser=await webkit.launch()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
    page.setDefaultTimeout(6000)
    await page.goto(phone.url)
    assert.equal(await page.inputValue('#engine'),live?'JevOS local':'Local grammar')
    await page.tap('#start')
    if(wifi){
      assert.equal(await page.textContent('#voiceLabel'),'Dictate')
      await page.tap('#voice')
      assert(await page.locator('#text').evaluate(el=>el===document.activeElement))
    }
    await page.fill('#text',live?'Move closer to the tail.':'Chase tail.')
    await page.tap('form button')
    await page.waitForFunction(()=>document.querySelector('#rules').textContent.includes('seek tail')&&document.querySelector('#first').textContent!=='—')
    console.log('WebKit phone, end-to-end rewrite',await page.textContent('#rewrite'))
    if(folder){
      await page.screenshot({path:folder+'/phone.png',fullPage:true})
      const pairing=await browser.newPage()
      await pairing.goto(phone.pairUrl)
      await pairing.locator('svg').screenshot({path:folder+'/qr.png'})
    }
    await page.tap('#stop')
    await page.tap('#tabs button:last-child')
    for(const width of [320,375,390,430,768]){
      await page.setViewportSize({width,height:width===320?568:844})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#voice').getBoundingClientRect().bottom<=innerHeight))
    }
  }finally{await browser.close()}
}finally{phone.close()}
const browser=await chromium.launch()
try{
 const p=await browser.newPage({viewport:{width:1100,height:815}})
 p.on('dialog',d=>d.accept())
 await p.addInitScript(()=>{
   window.SpeechRecognition=class{
    start(){window.rec=this}
    abort(){this.aborted=true}
    say(transcript,isFinal=true){this.onresult({resultIndex:0,results:[{0:{transcript},isFinal}]})}
   }
 })
 await p.goto(pathToFileURL(resolve('Lab.html')).href)
 await p.click('#start');await p.click('#voice')
 await p.evaluate(()=>rec.say('Chase tail',false))
 assert.match(await p.textContent('#rules'),/seek food/)
 await p.evaluate(()=>rec.say('Chase tail.'))
 await p.waitForFunction(()=>document.querySelector('#rules').textContent.includes('seek tail'))
 await p.click('#voice');await p.click('#stop');await p.evaluate(()=>rec.say('Seek food'))
 assert.match(await p.textContent('#rules'),/seek tail/)
 await p.click('#voice');await p.evaluate(()=>rec.onerror({error:'not-allowed'}))
 assert.match(await p.textContent('#hint'),/denied/)
 await p.click('#start');await p.click('#voice');await p.evaluate(()=>rec.say('Stop.'))
 assert(await p.isDisabled('#stop'))
 console.log('Mock recognition, interim, final, stop, stale result and permission denial OK')
}finally{await browser.close()}
