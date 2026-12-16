// Optional external evaluator. Only the harness reads the exported trace.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1060,height:810}})
 page.setDefaultTimeout(18000)
 page.on('pageerror',e=>console.error(e))
 await page.goto(process.argv[2]||pathToFileURL(resolve('Snake.html')).href)
 const runs=[]
 for(const hz of [1,2,5,10,15]){
  await page.getByRole('button',{name:'Food',exact:true}).click();await page.selectOption('#speed',String(hz))
  await page.click('#start')
  const wait=n=>page.waitForFunction(n=>+document.querySelector('#ticks').textContent>=n||document.querySelector('#stop').disabled,n)
  await wait(4)
  await page.fill('#instruction','Patrol the outer perimeter')
  await page.click('form button')
  await wait(15)
  if(hz===5&&process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW})
  await page.keyboard.press('Escape')
  const download=page.waitForEvent('download')
  await page.click('#save')
  const run=JSON.parse(readFileSync(await (await download).path()))
  const a=run.frames.map(f=>f.ms).filter(Number.isFinite).sort((a,b)=>a-b)
  const quantile=p=>a[Math.ceil(a.length*p)-1]
  const after=run.frames.filter(f=>f.goal==='Perimeter')
  runs.push({hz,ticks:run.frames.length,score:run.frames.at(-1).score,end:run.end,
    missed:run.frames.filter(f=>f.missed).length,dispatches:a.length,p50:quantile(.5),p95:quantile(.95),
    change:run.updates[0],perimeterFrames:after.length,onEdge:after.filter(f=>f.perimeter).length,
    oldDecisionsDuringUpdate:run.frames.filter(f=>f.goal==='Food'&&f.at>run.updates[0].at&&f.done).length})
 }
 console.log(JSON.stringify({chrome:browser.version(),runs},null,2))
 assert(runs.every(r=>r.perimeterFrames&&r.dispatches&&r.ticks>=15))
} finally {await browser.close()}
