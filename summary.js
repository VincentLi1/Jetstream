import {readFileSync} from 'node:fs'
import {compile} from './src/lab/core.js'
export function distribution(values){
  const a=values.filter(Number.isFinite).sort((a,b)=>a-b)
  const q=p=>a.length?Number(a[Math.ceil(a.length*p)-1].toFixed(3)):null
  return {n:a.length,p50:a.length?Number(((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2).toFixed(3)):null,p95:q(.95),max:q(1)}
}
for(const file of process.argv.slice(2)){
  const d=JSON.parse(readFileSync(file))
  const changes=d.runs.flatMap(r=>r.changes.map(c=>({...c,ok:JSON.stringify(c.plan)===JSON.stringify(compile(r.scene,c.expected||c.instruction))})))
  const correct=changes.filter(c=>c.ok)
  const warm=changes.slice(1)
  const summarize=a=>Object.fromEntries(['ack','inference','rewrite','activated','first','firstKey','diverged'].map(k=>[k,distribution(a.map(c=>c[k]))]))
  console.log(JSON.stringify({file,attempts:changes.length,correct:correct.length,failed:changes.filter(c=>!c.ok).map(c=>c.instruction),
    cold:changes[0]?.rewrite,all:summarize(changes),warm:summarize(warm),correctOnly:summarize(correct),
    frames:d.runs.map(r=>({task:r.environment,n:r.frames.length,misses:r.misses,ms:distribution(r.frames.map(f=>f.ms))})),
    input:changes.reduce((a,c)=>a+(c.inputTokens||0),0),output:changes.reduce((a,c)=>a+(c.programTokens||0),0)},null,2))
}
