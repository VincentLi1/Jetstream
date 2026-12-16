// A latch shared by event counters and two-participant scoring. Unknown input
// breaks a run of confirmations but never rearms an already counted event.
export class Latch{
  constructor(required=2,release=2){
    if(![required,release].every(n=>Number.isInteger(n)&&n>0&&n<=12))throw Error('Invalid confirmation count')
    this.required=required;this.release=release;this.armed=true;this.n=0;this.clear=0
  }
  next(value){
    if(value===null){
      this.n=0
      if(++this.clear>=this.release)this.armed=true
      return false
    }
    this.clear=0
    if(value===undefined||!this.armed){this.n=0;return false}
    if(this.value!==value){this.n=0;this.value=value}
    if(++this.n<this.required)return false
    this.armed=false;this.n=0;return true
  }
}
export function scoreTimeline(samples,policy,changes=[]){
  if(!Array.isArray(samples)||samples.length>3000||!Array.isArray(changes)||changes.length>100)throw Error('Invalid timeline')
  const latch=new Latch(),wins=policy.wins
  const points=Object.fromEntries(Object.keys(wins).map(k=>[k,1]))
  const scores=[0,0],events=[]
  let last=-1,index=0
  for(const {t,a,b} of samples){
    if(!Number.isFinite(t)||t<0||t<=last||t>301)throw Error('Invalid timestamp')
    if(t-last>.35)latch.next(undefined)
    last=t
    while(index<changes.length&&changes[index].t<=t){
      const {label,multiplier}=changes[index++]
      if(!Object.hasOwn(points,label)||![1,2,3].includes(multiplier))throw Error('Invalid reward')
      points[label]=multiplier
    }
    const key=a==='absent'&&b==='absent'?null:
      Object.hasOwn(wins,a)&&Object.hasOwn(wins,b)?a+'|'+b:undefined
    if(!latch.next(key))continue
    const winner=a===b?null:wins[a]===b?0:1
    const award=winner===null?0:points[winner===0?a:b]
    if(winner!==null)scores[winner]+=award
    events.push({t,a,b,winner,award,scores:scores.slice()})
  }
  return {events,scores}
}
