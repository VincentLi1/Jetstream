import {readFileSync} from 'node:fs'
import {compile,validatePlan} from './src/lab/core.js'
const read=p=>JSON.parse(readFileSync(p))
const items=[]
for(const split of ['transfer','challenge','paraphrases']){
 const cases=read(split+'.json')
 for(const [i,{scene,environment}] of read('results/switch-grammar.json').runs.entries()){
  const labels=Object.keys(scene.colors).filter(k=>k!==scene.actor)
  for(const [text,expected] of cases[i])items.push({split,environment,scene,request:{text,labels,axis:scene.keys.includes('ArrowUp')?'xy':'x'},truth:compile(scene,expected)})
 }
}
if(!process.argv[2])for(const x of items)console.log(JSON.stringify(x.request))
else{
 const answers=readFileSync(process.argv[2],'utf8').trim().split('\n').map(s=>JSON.parse(s))
 if(answers.length!==items.length)throw Error('Incomplete run')
 const rows=items.map(({split,environment,scene,request,truth},i)=>{
  const a=answers[i],plan=validatePlan(scene,a.plan)
  return {split,environment,text:request.text,truth,...a,correct:JSON.stringify(plan)===JSON.stringify(truth)}
 })
 console.log(JSON.stringify(rows,null,2))
}
