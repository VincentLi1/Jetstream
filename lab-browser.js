// Black-box browser trials. The evaluator only inspects the visible UI and exported traces.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const url=process.env.LAB_URL||pathToFileURL(resolve('Lab.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const size={width:1060,height:860},record=process.env.RECORD
const ctx=await browser.newContext({viewport:size,...(record?{recordVideo:{dir:record,size}}:{})})
const page=await ctx.newPage()
page.setDefaultTimeout(10000)
page.on('pageerror',e=>console.error(e.message))
const wait=ms=>page.waitForTimeout(ms)
const data={chrome:browser.version(),model:process.env.MODEL_ID||'grammar',runs:[]}
const tasks=[
 ['Snake',['Seek food and stay upper','Chase tail','Patrol the perimeter','Seek food','Avoid food and stay left','Seek food and stay lower']],
 ['Prism rally',['Align orb','Stay left','Intercept orb','Stay center','Stay right','Intercept orb']],
 ['Courier',['Seek dock','Seek parcel and stay left','Avoid dock and stay upper','Seek parcel','Stay center','Seek dock']]
]
const variants=process.env.PARAPHRASES?JSON.parse(readFileSync('paraphrases.json')):null
if(variants)tasks.forEach((task,i)=>task[1]=variants[i].map(row=>row[0]))
async function getTrace(){
 const save=page.waitForEvent('download')
 await page.click('#export')
 return JSON.parse(readFileSync(await (await save).path()))
}
try{
 await page.goto(url)
 await page.locator('details').first().locator('summary').click()
 if(process.env.ENGINE)await page.selectOption('#engine',process.env.ENGINE)
 for(const [name,commands] of tasks){
  await page.getByRole('button',{name,exact:true}).click()
  await page.selectOption('#hz','10')
  await page.click('#start')
  await wait(record?2600:570)
  const submitted=[]
  for(const text of record?[commands[0],commands[2]]:commands){
    if(await page.isDisabled('#stop'))break
    if(record){await page.click('#text');await page.keyboard.type(text,{delay:55});await wait(300)}
    else await page.fill('#text',text)
    await page.click('form button');submitted.push(text)
    await page.waitForFunction(()=>document.getElementById('first').textContent!=='—'||/Kept/.test(document.getElementById('status').textContent)||document.getElementById('stop').disabled)
    if(await page.isDisabled('#stop'))break
    await wait(record?3100:430)
  }
  await page.keyboard.press('Escape')
  const run=await getTrace()
  run.changes.forEach((c,i)=>{
    c.instruction=submitted[i]
    if(variants)c.expected=variants[data.runs.length][i][1]
  })
  data.runs.push(run)
  console.error(name,run.frames.length,run.misses,run.end,run.changes.map(c=>[c.instruction,c.plan?.rules.map(r=>r.op+' '+r.target).join('+'),c.rewrite?.toFixed(1),c.first?.toFixed(1),c.error]))
  if(process.env.TRACE)writeFileSync(process.env.TRACE,JSON.stringify(data))
  if(record)await wait(600)
 }
}finally{
 await ctx.close()
 if(record)await page.video().saveAs(resolve(record,'lab.webm'))
 await browser.close()
}
