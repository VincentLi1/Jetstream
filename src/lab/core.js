// Data-only visual control. No DOM, game objects, file or network APIs.
export const directions=Object.freeze({ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0],Wait:[0,0]})
const zones=['upper','lower','left','right','center','perimeter']
function check(ok,msg){if(!ok)throw Error(msg)}
function fields(value,names){
  check(value&&Object.getPrototypeOf(value)===Object.prototype&&
    Object.keys(value).every(k=>names.includes(k)),'Unexpected fields')
}
export function validateScene(input){
  const s=structuredClone(input)
  fields(s,['cols','rows','colors','actor','walls','keys','defaultTarget'])
  for(const n of [s.cols,s.rows])check(Number.isInteger(n)&&n>=4&&n<=64,'Invalid grid')
  fields(s.colors,Object.keys(s.colors))
  const names=Object.keys(s.colors)
  check(names.length>1&&names.length<=12,'Need 2–12 labels')
  for(const n of names){
    check(/^[a-z][a-z0-9]{0,15}$/.test(n)&&!zones.includes(n)&&!Object.hasOwn(Object.prototype,n),'Invalid label')
    check(/^#[a-f0-9]{6}$/i.test(s.colors[n]),'Use RGB hex')
  }
  check(new Set(Object.values(s.colors).map(v=>v.toLowerCase())).size===names.length,'Repeated colors')
  check(Array.isArray(s.walls)&&s.walls.length<=12&&s.walls.every(n=>names.includes(n)),'Unknown obstacle')
  check(names.includes(s.actor)&&!s.walls.includes(s.actor)&&names.includes(s.defaultTarget)&&s.defaultTarget!==s.actor,'Invalid roles')
  check(Array.isArray(s.keys)&&s.keys.length>0&&s.keys.length<=5&&s.keys.every(k=>Object.hasOwn(directions,k))&&new Set(s.keys).size===s.keys.length,'Invalid controls')
  return s
}
export function validatePlan(s,plan){
  fields(plan,['version','rules'])
  check(plan.version===1&&Array.isArray(plan.rules)&&plan.rules.length>=1&&plan.rules.length<=4,'Use 1–4 rules')
  const rules=plan.rules.map(r=>{
    fields(r,['op','target','weight'])
    check(['seek','avoid','align','intercept','stay'].includes(r.op),'Unknown operation')
    check(r.op==='stay'?zones.includes(r.target):Object.hasOwn(s.colors,r.target)&&r.target!==s.actor,'Unknown target')
    if(['align','intercept'].includes(r.op))check(!s.keys.includes('ArrowUp')&&!s.keys.includes('ArrowDown'),'Horizontal actuator required')
    check(Number.isInteger(r.weight)&&r.weight>=1&&r.weight<=100,'Invalid weight')
    return Object.freeze({...r})
  })
  return Object.freeze({version:1,rules:Object.freeze(rules)})
}
export function compile(s,instruction){
  check(typeof instruction==='string'&&instruction.length<=160,'Instruction too long')
  const clauses=instruction.toLowerCase().replace(/[.!]$/,'').split(/\s*(?:,|;|\band\b|\bwhile\b|\bbut\b)\s*/)
  const rules=clauses.map(part=>{
    const words=part.replace(/\b(?:please|now|your|own|the|to|in|near|of|a|outer|half|side|board|my|from|on)\b/g,' ').trim().replace(/\s+/g,' ')
    const [phrase,num]=words.split(/\s+weight\s+/)
    check(words===phrase||words===phrase+' weight '+num,'One weight per rule')
    const match=/^(seek|chase|follow|collect|eat|approach|avoid|align|track|intercept|stay|patrol|prefer|keep) ([a-z][a-z0-9]*)$/.exec(phrase)
    let op,target
    if(/^(resume normal play|play normally|maximize score|resume)$/.test(phrase)){
      op='seek';target=s.defaultTarget
    }else{
      check(match,'Use a verb and a visible label or zone')
      target=match[2]
      op=({chase:'seek',follow:'seek',collect:'seek',eat:'seek',approach:'seek',patrol:'stay',keep:'stay',prefer:'stay',track:'align'})[match[1]]||match[1]
    }
    return {op,target,weight:num===undefined?(op==='stay'?40:1):Number(num)}
  })
  return validatePlan(s,{version:1,rules})
}
export function describe(plan){
  return plan.rules.map(r=>r.op+' '+r.target+' ×'+r.weight).join(' + ')
}
export function observeGrid(s,rgba,width,height){
  check(rgba instanceof Uint8ClampedArray&&rgba.length===width*height*4&&width>=s.cols&&height>=s.rows&&width*height<=4194304,'Invalid frame')
  const labels=Object.keys(s.colors),palette=labels.map(k=>s.colors[k].slice(1).match(/../g).map(c=>parseInt(c,16)))
  const found=Object.fromEntries(labels.map(k=>[k,[]])),blocked=new Set()
  for(let y=0;y<s.rows;y++)for(let x=0;x<s.cols;x++){
    const i=4*(Math.floor((y+.5)*height/s.rows)*width+Math.floor((x+.5)*width/s.cols))
    if(rgba[i+3]<220)continue
    let best=34**2,win=-1
    for(let k=0;k<labels.length;k++){
      const [r,g,b]=palette[k],d=(r-rgba[i])**2+(g-rgba[i+1])**2+(b-rgba[i+2])**2
      if(d<best){best=d;win=k}
    }
    if(win<0)continue
    const key=labels[win]
    found[key].push([x,y])
    if(s.walls.includes(key))blocked.add(y*s.cols+x)
  }
  const centers={}
  for(const [name,ps] of Object.entries(found))if(ps.length){
    centers[name]=[0,1].map(i=>ps.reduce((acc,p)=>acc+p[i],0)/ps.length)
  }
  check(centers[s.actor],'Actor lost')
  return {centers,blocked,found}
}
function region(z,x,y,w,h){
  return {upper:Math.max(0,y-Math.floor((h-1)/2)),lower:Math.max(0,Math.floor(h/2)-y),
    left:Math.max(0,x-Math.floor((w-1)/2)),right:Math.max(0,Math.floor(w/2)-x),
    center:Math.abs(x-(w-1)/2)+Math.abs(y-(h-1)/2),perimeter:Math.min(x,w-1-x,y,h-1-y)}[z]
}
function fold(x,max){const t=((x%(2*max))+2*max)%(2*max);return Math.min(t,2*max-t)}
export function rankMoves(s,plan,view,previous){
  const {cols:w,rows:h,actor}=s,{centers,found,blocked}=view
  const [ax,ay]=centers[actor],options=[]
  // For continuously moving actors, do not count reversing through the current
  // footprint as an escape route. It otherwise hides one-cell dead ends.
  const excluded=new Set(blocked)
  if(!s.keys.includes('Wait'))for(const [a,b] of found[actor])excluded.add(b*w+a)
  for(const rule of plan.rules)check(rule.op==='stay'||centers[rule.target],'Target lost')
  // Manhattan shortest paths and reachable area share a single flood per candidate.
  for(const key of s.keys){
    const [dx,dy]=directions[key],x=ax+dx,y=ay+dy
    if(found[actor].some(([a,b])=>a+dx<0||a+dx>=w||b+dy<0||b+dy>=h||blocked.has((b+dy)*w+a+dx)))continue
    const start=Math.floor(y)*w+Math.floor(x),dist=new Int16Array(w*h).fill(-1)
    const queue=[start];dist[start]=0
    if(blocked.size){
      for(let j=0;j<queue.length;j++){
        const p=queue[j]
        for(const n of [p-w,p+w,p+1,p-1]){
          if(n<0||n>=w*h||dist[n]>=0||excluded.has(n)||Math.abs(n%w-p%w)>1)continue
          dist[n]=dist[p]+1;queue.push(n)
        }
      }
    }
    let cost=blocked.size&&queue.length<=blocked.size?1000000:0
    for(const {op,target,weight} of plan.rules){
      if(op==='stay'){cost+=weight*region(target,x,y,w,h);continue}
      let [tx,ty]=centers[target]
      if(op==='intercept'&&previous?.[target]){
        const [ox,oy]=previous[target],vy=ty-oy
        if(vy&&(ay-ty)/vy>0)tx=fold(tx+(tx-ox)*(ay-ty)/vy,w-1)
      }
      const direct=Math.abs(tx-x)+Math.abs(ty-y)
      const steps=dist[Math.floor(ty)*w+Math.floor(tx)]
      if(op==='seek')cost+=weight*(blocked.size&&!s.walls.includes(target)?(steps<0?4*w*h:steps)+direct*.01:direct)
      if(op==='avoid')cost-=weight*direct
      if(op==='align'||op==='intercept')cost+=weight*Math.abs(tx-x)
    }
    options.push({key,cost})
  }
  return options.sort((a,b)=>a.cost-b.cost)
}
export function makeController(input){
  const scene=validateScene(input)
  let prev=null
  return function decideFrame(frame,plan){
    plan=validatePlan(scene,plan)
    const t=performance.now(),view=observeGrid(scene,frame.pixels,frame.width,frame.height)
    const u=performance.now(),options=rankMoves(scene,plan,view,prev)
    prev=view.centers
    return {key:options[0]?.key??null,extract:u-t,rank:performance.now()-u,options}
  }
}
