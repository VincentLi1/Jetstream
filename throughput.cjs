// Serial, closed-loop throughput. Each new frame waits for the previous answer.
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
async function main(){
 const model=process.argv[2]==='jevos'
 if(!model&&process.argv[2]!=='snake')throw Error('Choose snake or jevos')
 const agent=model?require('./decision-client.cjs')('jevos',process.env.DECISION_DIR):null
 let b
 try{
  if(agent)await agent.ask('The door is open.','Is it closed?')
  b=await require('playwright').chromium.launch({channel:'chrome',headless:true})
  const page=await b.newPage()
  if(!model){
   await page.goto(pathToFileURL(resolve('Lab.html')).href)
   await page.selectOption('#hz','30',{force:true})
   await page.click('#start')
   await page.waitForFunction(()=>Number(document.querySelector('#ticks').textContent)>=300||document.querySelector('#stop').disabled)
   if(await page.isEnabled('#stop'))await page.click('#stop')
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('#export')])
   const trace=JSON.parse(fs.readFileSync(await file.path()))
   const complete=trace.frames.filter(f=>f.done)
   console.log(JSON.stringify({fps:complete.length*1000/trace.duration,completed:complete.length,trace}))
   return
  }
  await page.setContent('<canvas width="384" height="384"></canvas>')
  let seed=42
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const rows=[],start=performance.now()
  for(let i=0;i<200;i++){
   const t=performance.now(),green=random()<.5
   const rgb=await page.evaluate(({green,x,y})=>{
    const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#122231';ctx.fillRect(0,0,384,384)
    ctx.fillStyle=green?'rgb(72,220,118)':'rgb(235,56,60)';ctx.fillRect(x,y,48,48)
    const p=ctx.getImageData(0,0,384,384).data
    let n=0,r=0,g=0,b=0
    for(let y=3;y<384;y+=5)for(let x=3;x<384;x+=5){
     const j=(y*384+x)*4
     if(Math.max(p[j],p[j+1],p[j+2])>155){n++;r+=p[j];g+=p[j+1];b+=p[j+2]}
    }
    return [r/n,g/n,b/n]
   },{green,x:Math.floor(random()*337),y:Math.floor(random()*337)})
   const [r,g,b]=rgb
   const a=await agent.ask('Object RGB: Red='+r+', Green='+g+', Blue='+b+'.','Click only if the object is green. Should you click?')
   rows.push({rgb,green,click:a.yes>.5,metal:a.metal,modelMs:a.ms,ms:performance.now()-t})
  }
  const elapsedMs=performance.now()-start
  console.log(JSON.stringify({frames:rows.length,elapsedMs,fps:1000*rows.length/elapsedMs,correct:rows.filter(x=>x.green===x.click).length,rows}))
 }finally{agent?.close();await b?.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
