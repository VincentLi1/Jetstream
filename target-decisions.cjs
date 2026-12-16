// Counterfactual click/wait probes. Identical pixel arrays, different instructions.
// The worker receives descriptions only. Test expectations stay in this process.
const locate=require('./locate.cjs')
const open=require('./decision-client.cjs')
const assert=require('node:assert/strict')
const colors={red:[[235,56,60],[219,43,64],[246,70,84]],blue:[[67,154,255],[45,89,216],[63,121,234]]}
function frame(rgb,x,y){
 const width=560,height=560,data=Buffer.alloc(width*height*4)
 for(let i=y;i<y+35;i++)for(let j=x;j<x+35;j++){
  const k=(i*width+j)*4
  data[k]=rgb[0];data[k+1]=rgb[1];data[k+2]=rgb[2];data[k+3]=255
 }
 return {width,height,data}
}
function describe(p,kind){
 const [r,g,b]=p.rgb
 const side=p.x<280?'left':'right'
 const name=['red','green','blue'][p.rgb.indexOf(Math.max(...p.rgb))]
 const color=kind==='rgb'?'Object RGB: Red='+r+', Green='+g+', Blue='+b+'.':'The object is '+name+'.'
 return {color,side:'The object is on the '+side+' side.',both:color+' The object is on the '+side+' side.'}
}
async function run(){
 process.env.SLIPSTREAM_TIMED_RUN='1'
 const agent=open('jevos',process.env.DECISION_DIR)
 const rows=[]
 try{
  const warmup=await agent.ask('The door is open.','Is it closed?')
  for(const [color,shades] of Object.entries(colors))for(const [i,rgb] of shades.entries())
   for(const x of [70,420])for(const y of [105,350]){
    const img=frame(rgb,x,y)
    const p=locate(img,(r,g,b)=>Math.max(r,g,b)>155)
    assert.deepEqual(p.rgb,rgb)
    const side=x<280?'left':'right'
    for(const kind of ['rgb','named']){
     const s=describe(p,kind)
     for(const [task,state,conditions] of [
      ['color',s.color,['blue','red']],
      ['side',s.side,['on the left side','on the right side']],
      ['both',s.both,['blue and on the left side','red and on the right side','blue and on the right side','red and on the left side']]
     ]){
      if(task==='side'&&kind==='named')continue
      for(const condition of conditions){
       const question='Click only if the object is '+condition+'. Should you click?'
       const a=await agent.ask(state,question)
       const expected=task==='color'?condition===color:task==='side'?condition==='on the '+side+' side':condition===color+' and on the '+side+' side'
       rows.push({color,i,x,y,kind:task==='side'?'named':kind,task,state,question,expected,click:a.yes>.5,yes:a.yes,ms:a.ms})
      }
     }
    }
   }
  console.log(JSON.stringify({warmup,rows}))
 }finally{agent.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
