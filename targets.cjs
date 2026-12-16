const {pathToFileURL}=require('node:url'),{resolve}=require('node:path'),fs=require('node:fs')
const locate=require('./locate.cjs')
const [mode='palette',seed='42',out='targets-run.json',instruction]=process.argv.slice(2)
if(!['palette','jevos','compiled'].includes(mode)||!/^\d+$/.test(seed))throw Error('Expected palette, compiled or jevos and a numeric seed')
async function run(){
 if(mode==="jevos")process.env.SLIPSTREAM_TIMED_RUN="1"
 const agent=mode==='jevos'?require('./decision-client.cjs')('jevos',process.env.DECISION_DIR):null
 const visual=require('./visual.cjs')
 const compilation=mode==='compiled'?visual.infer([instruction]):undefined
 let browser
 try{
  const warmup=agent?await agent.ask('The door is open.','Is it closed?'):undefined
  const {PNG}=require('pngjs')
  browser=await require('playwright').chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:920,height:820}})
  await page.goto(pathToFileURL(resolve('Targets.html')).href+'?seed='+seed)
  if(compilation)compilation.policy=await visual.compile(page,compilation.results[0].rule)
  const clip=await page.locator('canvas').boundingBox()
  const measures=[],accept=agent?(r,g,b)=>Math.max(r,g,b)>155:(r,g,b)=>b>155&&b>1.25*g&&b>1.25*r
  let done=false
  await page.click('#start')
  const finish=page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:72000}).then(()=>{done=true})
  const start=performance.now()
  while(!done&&performance.now()-start<68000){
   const t=performance.now(),png=await page.screenshot({clip,timeout:4000})
   const image=PNG.sync.read(png)
   const p=compilation?visual.select(image,compilation.policy):locate(image,accept)
   if(!p||done)continue
   const proposal={x:p.x,y:p.y,rgb:p.rgb,visionMs:performance.now()-t}
   if(agent){
    const [r,g,b]=p.rgb
    const a=await agent.ask('Object RGB: Red='+r+', Green='+g+', Blue='+b+'.','Click only if the object is blue. Should you click?')
    proposal.modelMs=a.ms;proposal.yes=a.yes
   }
   measures.push(proposal)
   if(!agent||proposal.yes>.5)await page.mouse.click(clip.x+p.x,clip.y+p.y)
  }
  await finish
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const result=JSON.parse(fs.readFileSync(await file.path()))
  fs.writeFileSync(out,JSON.stringify({...result,mode,compilation,warmup,chrome:browser.version(),measures}))
  console.log(result.hits,result.misses,result.meanMs)
 }finally{agent?.close();await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
