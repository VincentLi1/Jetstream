// Counterfactual instructions over identical screenshot bytes, before the timed game.
const {infer,compile,select}=require('./visual.cjs')
const instructions=['Click every blue square as fast as you can.','Click every red square.','Click the green circle.','Click the yellow square.','Click the blue circle.','Click the purple rectangle.']
async function check(){
 const run=infer(instructions)
 const browser=await require('playwright').chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:560,height:300}})
  await page.setContent('<style>body{margin:0;background:#182732}</style><canvas width=560 height=300></canvas>')
  const shapes=[[70,70,'#439aff','square'],[260,70,'#ef3432','square'],[440,70,'#36dc45','circle'],[70,220,'#efe02b','square'],[260,220,'#439aff','circle'],[440,220,'#a326b0','rectangle']]
  const read=async items=>{
   await page.evaluate(items=>{
    const ctx=document.querySelector('canvas').getContext('2d')
    ctx.clearRect(0,0,560,300)
    for(const [x,y,c,s] of items){
     ctx.fillStyle=c
     if(s==='circle'){ctx.beginPath();ctx.arc(x,y,20,0,2*Math.PI);ctx.fill()}
     else ctx.fillRect(x-(s==='square'?20:36),y-20,s==='square'?40:72,40)
    }
   },items)
   return require('pngjs').PNG.sync.read(await page.screenshot())
  }
  const screen=await read(shapes)
  for(const [i,result] of run.results.entries()){
   try{
    const policy=await compile(page,result.rule)
    const p=select(screen,policy)
    result.mixed=p||null
    result.correct=!!p&&Math.hypot(p.x-shapes[i][0],p.y-shapes[i][1])<3
    result.abstained=!select(await read(shapes.filter((_,n)=>n!==i)),policy)
   }catch(e){result.error=e.message}
  }
  console.log(JSON.stringify(run,null,2))
  if(!run.results.every(x=>x.correct&&x.abstained))process.exitCode=1
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
