// Only data crosses the model boundary. No generated code runs.
const {spawnSync}=require('node:child_process')
const {join}=require('node:path')
function infer(instructions){
 if(!process.env.POLICY_DIR||!Array.isArray(instructions)||!instructions.length||instructions.length>16||
    instructions.some(s=>typeof s!=='string'||!s.trim()||s.length>200||/[\r\n<>]/.test(s)))throw Error('Invalid instruction or missing POLICY_DIR')
 const t=performance.now()
 const p=spawnSync(process.execPath,[join(__dirname,'guard.js'),'visual',process.env.POLICY_DIR],{
  input:instructions.join('\n')+'\n',encoding:'utf8',timeout:70000})
 if(p.status!==0)throw Error(p.stderr||'Visual compiler failed')
 const results=p.stdout.trim().split('\n').map(s=>JSON.parse(s))
 if(results.length!==instructions.length||results.some((r,i)=>r.instruction!==instructions[i].trim()))throw Error('Incomplete compilation')
 return {results,processMs:performance.now()-t}
}
function parse(rule){
 if(typeof rule!=='string')throw Error('Bad rule')
 const m=/^CLICK ([a-z]+) (square|rectangle|circle)$/i.exec(rule)
 if(!m)throw Error('Unsupported visual rule')
 return {color:m[1].toLowerCase(),shape:m[2].toLowerCase()}
}
function hue(r,g,b){
 const hi=Math.max(r,g,b),d=hi-Math.min(r,g,b)
 if(hi<64||d<hi*.35)return NaN
 return ((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360
}
async function compile(page,rule){
 const {color,shape}=parse(rule)
 const hex=await page.evaluate(name=>{
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.fillStyle='#010101';ctx.fillStyle=name
  return ctx.fillStyle
 },color)
 if(!/^#[a-f0-9]{6}$/i.test(hex))throw Error('Unsupported CSS color')
 const center=hue(...hex.slice(1).match(/../g).map(s=>parseInt(s,16)))
 if(!Number.isFinite(center))throw Error('Expected a saturated CSS color')
 return Object.freeze({color,shape,center,radius:30})
}
function select({width,height,data},policy){
 // 2-pixel sampling, then 4-connected components. Keep the largest matching shape.
 const w=Math.ceil(width/2),h=Math.ceil(height/2),mask=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=(y*width+x)*8
  const delta=Math.abs(hue(data[k],data[k+1],data[k+2])-policy.center)
  if(delta<=policy.radius||delta>=360-policy.radius)mask[y*w+x]=1
 }
 let best=null
 for(let p=0;p<mask.length;p++){
  if(!mask[p])continue
  const q=[p];mask[p]=0
  let l=w,r=0,t=h,b=0,sx=0,sy=0
  const add=n=>{if(mask[n]){mask[n]=0;q.push(n)}}
  for(let i=0;i<q.length;i++){
   const j=q[i],x=j%w,y=Math.floor(j/w)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);sx+=x;sy+=y
   if(x)add(j-1)
   if(x+1<w)add(j+1)
   add(j-w);add(j+w)
  }
  const dx=r-l+1,dy=b-t+1,fill=q.length/(dx*dy),equal=Math.min(dx,dy)/Math.max(dx,dy)>.85
  if(Math.min(dx,dy)<6||q.length<=(best?.area||0))continue
  if(policy.shape==='circle'?!(equal&&fill>.66&&fill<.89):!(fill>=.93&&equal===(policy.shape==='square')))continue
  const x=Math.round(sx*2/q.length),y=Math.round(sy*2/q.length),k=4*(y*width+x)
  best={x,y,rgb:Array.from(data.subarray(k,k+3)),area:q.length}
 }
 return best
}
module.exports={infer,parse,compile,select}
