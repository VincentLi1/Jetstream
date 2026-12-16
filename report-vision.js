import {readFileSync,readdirSync} from 'node:fs'
import {scoreTimeline} from './src/lab/events.js'
const read=file=>JSON.parse(readFileSync('results/'+file))
function stats(nums){
 const a=nums.slice().sort((a,b)=>a-b)
 if(!a.length)return null
 return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,median:(a[(a.length-1)>>1]+a[a.length>>1])/2,
   p90:a[Math.ceil(a.length*.90)-1],p95:a[Math.ceil(a.length*.95)-1],p99:a[Math.ceil(a.length*.99)-1]}
}
const reaction={}
for(const file of readdirSync('results').filter(x=>x.startsWith('reaction-')&&x.endsWith('.json'))){
 const data=read(file),batches=data.batches
 reaction[file]={}
 for(const movement of [false,true,null]){
  const rows=batches.filter(b=>movement===null||b.moving===movement)
  const times=rows.flatMap(b=>b.trial.events.map(e=>e.ms)).filter(Number.isFinite)
  const requests=rows.flatMap(b=>b.requests)
  reaction[file][movement===null?'all':movement?'random':'fixed']={
   attempts:rows.reduce((n,b)=>n+b.trial.events.length,0),hits:times.length,
   earlyOrExtra:rows.reduce((s,b)=>s+b.trial.falseClicks,0),timing:stats(times),
   decisions:requests.length,clickResponses:requests.filter(r=>r.click).length,
   inference:stats(requests.map(r=>r.ms)),inputTokens:requests.reduce((n,r)=>n+r.tokens,0)
  }
 }
}
const rounds={}
const truth=read('rounds-truth.json')
for(const file of ['rounds-trace','paired-pose','paired-split']){
 const {samples}=read(file+'.json')
 const score=scoreTimeline(samples,{wins:{rock:'scissors',scissors:'paper',paper:'rock'}},[{t:12,label:'scissors',multiplier:2}])
 let missed=0,correct=0,duplicates=0
 for(const pair of truth){
    const matches=score.events.filter(e=>e.t>=pair.t&&e.t<pair.t+2.25)
    if(!matches.length)missed++
    if(matches.length>1)duplicates+=matches.length-1
    if(matches[0]&&matches[0].a===pair.truth[0]&&matches[0].b===pair.truth[1])correct++
 }
 rounds[file]={...score,correct,missed,duplicates,processing:stats(samples.map(s=>s.ms))}
}
console.log(JSON.stringify({reaction,rounds},null,2))
