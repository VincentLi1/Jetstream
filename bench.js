import {game} from './src/game.js'
import {classify,observe,decide,goals,arrows} from './src/agent.js'
import {readFileSync} from 'node:fs'
import {performance} from 'node:perf_hooks'
const now=()=>performance.now(),cases=JSON.parse(readFileSync(new URL('cases.json',import.meta.url)))
const rows=cases.map(([text,truth])=>{
  const start=now();let prediction=null
  try{prediction=classify(text)}catch{}
  return {text,truth,prediction,ms:now()-start}
})
// Minimal software raster for headless regression. The browser is the primary benchmark.
const pixels=new Uint8ClampedArray(384*384*4)
const ctx={beginPath(){},roundRect(a,b,w,h){this.box=[a,b,w,h]},fill(){this.fillRect(...this.box)},
 fillRect(a,b,w,h){
  const c=parseInt(this.fillStyle.slice(1),16)
  for(let y=b;y<b+h;y++)for(let x=a;x<a+w;x++){
    const i=(y*384+x)*4;pixels[i]=c>>16;pixels[i+1]=(c>>8)&255;pixels[i+2]=c&255;pixels[i+3]=255
  }
 }}
const runs=[]
for(const goal of goals)for(const seed of [1,2,3,42,99]){
 const g=game(seed),times=[]
 let end='',upper=0,perimeter=0,tailDistance=0
 for(let i=0;i<200&&!end;i++){
  g.draw(ctx);const t=now(),key=decide(observe(pixels),goal)
  if(arrows.includes(key))g.key(key)
  times.push(now()-t)
  const m=g.metrics();upper+=m.upper;perimeter+=m.perimeter;tailDistance+=m.tailDistance
  end=g.step()
 }
 const n=times.length
 times.sort((a,b)=>a-b)
 runs.push({seed,goal,ticks:n,end:end||'limit',score:g.metrics().score,upper:upper/n,perimeter:perimeter/n,tailDistance:tailDistance/n,p95:times[Math.ceil(.95*n)-1]})
}
console.log(JSON.stringify({node:process.version,rows,runs,peakKiB:process.resourceUsage().maxRSS},null,2))
