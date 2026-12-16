import {readFileSync} from 'node:fs'
import {compile,validatePlan} from './src/lab/core.js'
const url=process.env.LAB_URL
const cases=JSON.parse(readFileSync(process.env.CASES||'paraphrases.json'))
const base=JSON.parse(readFileSync('results/switch-grammar.json'))
const rows=[]
for(const [i,r] of base.runs.entries()){
  const labels=Object.keys(r.scene.colors).filter(k=>k!==r.scene.actor)
  for(const [text,expected] of cases[i]){
    const before=performance.now()
    const res=await fetch(url,{method:'POST',headers:{Origin:new URL(url).origin},body:JSON.stringify({text,labels,axis:process.env.AXIS?(r.scene.keys.includes("ArrowUp")?"xy":"x"):undefined,format:process.env.FORMAT})})
    if(!res.ok)throw Error('HTTP '+res.status)
    const result=await res.json()
    const plan=validatePlan(r.scene,result.plan)
    const truth=compile(r.scene,expected)
    rows.push({task:r.environment,text,truth,correct:JSON.stringify(plan)===JSON.stringify(truth),...result,elapsed:performance.now()-before})
  }
}
console.log(JSON.stringify({format:process.env.FORMAT||'revised',correct:rows.filter(r=>r.correct).length,rows},null,2))
