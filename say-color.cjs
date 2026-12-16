// One blind JevOS question per candidate. Do not pass the trial label to the model.
const fs=require('node:fs')
async function run(){
 const names=['red','green','blue'],palette=[[235,56,60],[72,220,118],[48,102,245]]
 const agent=require('./decision-client.cjs')('jevos',process.env.DECISION_DIR)
 let browser
 try{
  await agent.ask('The door is open.','Is it closed?')
  const compiled=await require('./compile-options.cjs')(agent,'Say the color of the object. Allowed answers are red, green and blue.',['red','green','blue','left','right'],x=>'Is the object '+x+'?')
  if(compiled.options.length<2){console.log(JSON.stringify({compiled,failed:30}));return}
  browser=await require('playwright').chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
  const page=await browser.newPage()
  await page.setContent('<canvas width="384" height="384"></canvas>')
  await page.evaluate(async wavs=>{
   window.ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true})
   window.ac=new AudioContext()
   await ac.resume()
   window.clips=await Promise.all(wavs.map(w=>ac.decodeAudioData(Uint8Array.from(atob(w),c=>c.charCodeAt(0)).buffer)))
   window.meter=ac.createAnalyser()
   meter.fftSize=256
   meter.connect(ac.destination)
  },names.map(n=>fs.readFileSync('demos/colors/'+n+'.wav','base64')))
  const rows=[]
  let seed=43
  const order=Array.from({length:30},(_,i)=>i%3)
  for(let i=29;i>0;i--){
   const j=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%(i+1)
   ;[order[i],order[j]]=[order[j],order[i]]
  }
  for(const index of order){
   const rgb=await page.evaluate(color=>new Promise(resolve=>requestAnimationFrame(()=>{
    ctx.fillStyle='rgb('+color.join(',')+')'
    window.start=performance.now()
    ctx.fillRect(0,0,384,384)
    resolve(Array.from(ctx.getImageData(192,192,1,1).data).slice(0,3))
   })),palette[index])
   const state='Object RGB: Red='+rgb[0]+', Green='+rgb[1]+', Blue='+rgb[2]+'.'
   const {id,scores}=await require('./choose.cjs')(agent,state,compiled.options)
   const answer=names.indexOf(id)
   if(answer<0){
    const decision=await page.evaluate(()=>{ctx.clearRect(0,0,384,384);return performance.now()-start})
    rows.push({expected:names[index],answer:id,scores,rgb,decision,onset:null})
    await page.waitForTimeout(180)
    continue
   }
   const timing=await page.evaluate(async i=>{
    const decision=performance.now()-start
    const src=ac.createBufferSource()
    src.buffer=clips[i];src.connect(meter)
    let onset=null
    await new Promise(resolve=>{
     const data=new Float32Array(256)
     const poll=setInterval(()=>{
      meter.getFloatTimeDomainData(data)
      if(onset===null&&data.some(v=>Math.abs(v)>.01))onset=performance.now()-start
     },2)
     src.onended=()=>{clearInterval(poll);resolve()}
     src.start()
    })
    ctx.clearRect(0,0,384,384)
    return {decision,onset}
   },answer)
   rows.push({expected:names[index],answer:names[answer],scores,rgb,...timing})
   await page.waitForTimeout(180)
  }
  const other=await require('./choose.cjs')(agent,'The upload has finished.',[
   {id:'wait',question:'Is the upload still in progress?'},
   {id:'done',question:'Is the upload complete?'}])
  console.log(JSON.stringify({compiled,rows,other,correct:rows.filter(r=>r.expected===r.answer).length,missingAudio:rows.filter(r=>r.onset===null).length}))
 }finally{agent.close();await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
