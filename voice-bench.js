// Replays only sound. The expected program is read after the browser responds.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const url=new URL(process.env.VOICE_URL)
if(url.hostname!=='127.0.0.1'||!url.pathname.endsWith('/lab'))throw Error('Set VOICE_URL to the private voice lab link')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']})
try{
  const page=await browser.newPage({viewport:{width:1160,height:900}})
  page.setDefaultTimeout(8000)
  await page.goto(url.href)
  if(await page.textContent('#voiceLabel')!=='Talk')throw Error('Expected a Whisper session')
  const key=(await page.inputValue('#engine'))==='JevOS local'?'jevos':'grammar'
  const results=[]
  for(let i=0;i<3;i++){
    await page.locator('#tabs button').nth(i).click()
    await page.click('#start')
    await page.waitForTimeout(1200)
    const heard=[]
    for(let j=0;j<3;j++){
      if(await page.isDisabled('#stop'))break
      await page.setInputFiles('#audioFile',`demos/voice/${key}/${i}${j}.wav`)
      await page.waitForFunction(()=>document.querySelector('#voiceLabel').textContent==='Talk')
      heard.push(await page.textContent('#hint'))
      await page.waitForTimeout(2470)
    }
    if(await page.isEnabled('#stop'))await page.click('#stop')
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')])
    const trace=JSON.parse(readFileSync(await download.path()))
    results.push({heard,trace})
  }
  const refs=JSON.parse(readFileSync('results/voice-'+key+'.json')).commands
  const rows=refs.map((ref,i)=>{
    const {trace,heard}=results[Math.floor(i/3)]
    const c=trace.changes[i%3]
    const plan=c?.plan?.rules.map(r=>r.op+' '+r.target).join(' + ')
    return {clip:ref.clip,heard:heard[i%3],plan,expected:ref.expected,correct:plan===ref.expected,
      endToDecisionMs:Number.isFinite(c?.first)?c.at+c.first-c.audioEnd:null}
  })
  console.log(JSON.stringify({key,rows,results},null,2))
}finally{await browser.close()}
