import test from 'node:test'
import assert from 'node:assert/strict'
import {allow} from './guard.js'
import {Runtime} from './src/runtime.js'
import {goals,arrows,classify,observe} from './src/agent.js'
import {game} from './src/game.js'
function active(){const r=new Runtime(goals,arrows);r.start('Food');return r}
test('admission rejects warning, critical, malformed and low headroom',()=>{
 const s={total:16384,available:8000,pressure:1}
 assert(allow(s,true))
 for(const p of [2,4,NaN,0])assert(!allow({...s,pressure:p},true))
 for(const a of [NaN,-1,3000,17000])assert(!allow({...s,available:a},true))
 assert(!allow({...s,pressure:4}))
})
test('newest request wins at boundary while old decisions continue',async()=>{
 const r=active(),a=Promise.withResolvers(),b=Promise.withResolvers()
 const old=r.update(()=>a.promise),latest=r.update(()=>b.promise)
 const ticket={version:r.version,at:1,deadline:4}
 assert(r.accept({...ticket},arrows[0],2,()=>{}))
 b.resolve('Tail');await latest;a.resolve('Upper');await old
 assert.equal(r.policy.goal,'Food');r.boundary();assert.equal(r.policy.goal,'Tail')
 assert(!r.accept(ticket,arrows[0],2,assert.fail))
})
test('stop invalidates compilation and actions',async()=>{
 const r=active(),p=r.update(async()=>'Upper'),t={version:r.version,at:1,deadline:4}
 r.stop();await p;r.boundary();assert(!r.running);assert.equal(r.ready,null)
 assert(!r.accept(t,arrows[0],2,assert.fail))
})
test('reject invalid policy, expired, future, duplicate and unauthorized actions',async()=>{
 const r=active(),t={version:r.version,at:2,deadline:3}
 await assert.rejects(r.update(async()=>'click'));assert.equal(r.policy.goal,'Food')
 for(const n of [1,3,NaN])assert(!r.accept(t,arrows[0],n,assert.fail))
 assert(!r.accept(t,'Enter',2,assert.fail))
 assert(r.accept(t,arrows[0],2,()=>{}));assert(!r.accept(t,arrows[0],2,assert.fail))
})
test('routing ambiguity, missing pixels and reversals',()=>{
 assert.throws(()=>classify('tail or upper'));assert.throws(()=>observe(new Uint8Array(0)))
 const a=game(8),b=game(8);a.key('ArrowLeft')
 for(let i=0;i<8;i++){assert.equal(a.step(),b.step());assert.deepEqual(a.metrics(),b.metrics())}
})
import {makeController,compile,validateScene,validatePlan,observeGrid,rankMoves} from './src/lab/core.js'
import {environments} from './src/lab/scenes.js'
import {raster} from './src/lab/raster.js'
import {Latch,scoreTimeline} from './src/lab/events.js'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

test('frozen holdout files still match recorded fingerprints',()=>{
 for(const row of readFileSync('results/frozen.sha256','utf8').trim().split('\n')){
   const [hash,name]=row.split(/ +/)
   assert.equal(createHash('sha256').update(readFileSync(name)).digest('hex'),hash)
 }
})
test('new labels and weighted clauses do not need a code change',()=>{
 const scene=validateScene({actor:'sub',colors:{sub:'#abcdef',pearl:'#700022'},keys:['ArrowRight','ArrowLeft'],walls:[],cols:12,rows:6,defaultTarget:'pearl'})
 const plan=compile(scene,'Seek pearl and stay right weight 3')
 assert.deepEqual(plan.rules.map(r=>r.weight),[1,3])
 const image=raster(120,60)
 image.fillStyle='#abcdef';image.fillRect(31,11,9,9)
 image.fillStyle='#700022';image.fillRect(91,21,9,9)
 const run=makeController(scene)
 assert.equal(run(image,plan).key,'ArrowRight')
 assert.equal(run(image,compile(scene,'avoid pearl')).key,'ArrowLeft')
})
test('invalid controls, observations, extra fields and unbounded instructions fail closed',()=>{
 const s=environments[0].scene
 for(const keys of [['Enter'],['ArrowLeft','ArrowLeft'],['__proto__']])assert.throws(()=>validateScene({...s,keys}))
 for(const str of ['seek missing','seek food weight 999','stay upper and run code','align food','avoid body and '.repeat(5)+'seek food'])assert.throws(()=>compile(s,str))
 assert.throws(()=>validatePlan(s,{...compile(s,'seek food'),eval:'anything'}))
 assert.throws(()=>makeController(s)(raster(),compile(s,'seek food')))
})
test('all fixtures use the same controller until completion or 120 ticks',()=>{
 for(const env of environments){
   const g=env.make(42),c=makeController(env.scene),img=raster(),plan=compile(env.scene,env.instructions[0])
   for(let i=0;i<120;i++){
     g.draw(img);const {key}=c(img,plan)
     assert(env.scene.keys.includes(key))
     if(key!=='Wait')g.key(key)
     const end=g.step()
     if(end){assert.equal(env.title,'Key maze');assert.equal(end,'Escaped');break}
   }
   assert(g.metrics().score>0)
 }
})
test('continuous motion does not assume an exit through the actor',()=>{
 const s=environments[0].scene
 const options=rankMoves(s,compile(s,'seek food'),{centers:{head:[1,0],food:[0,0]},found:{head:[[1,0]]},blocked:new Set([16])})
 assert.notEqual(options[0].key,'ArrowLeft')
})
test('unknown observations never rearm the visual counter',()=>{
 const l=new Latch()
 assert.deepEqual(['x','x','x',undefined,undefined,'x','x',null,null,'x','x'].map(k=>l.next(k)),[false,true,false,false,false,false,false,false,false,false,true])
})
test('score once per round with time-dependent rules, uncertainty and ties',()=>{
 const wins={rock:'scissors',paper:'rock',scissors:'paper'}
 const arr=[]
 function emit(a,b,n){for(let i=0;i<n;i++)arr.push({a,b,t:arr.length/8})}
 emit('scissors','paper',6);emit('unclear','unclear',3);emit('scissors','paper',4)
 emit('absent','absent',2);emit('rock','rock',3);emit('absent','absent',2);emit('paper','scissors',3)
 const r=scoreTimeline(arr,{wins},[{t:1,label:'scissors',multiplier:2}])
 assert.equal(r.events.length,3);assert.deepEqual(r.scores,[1,2])
 assert.throws(()=>scoreTimeline(arr.reverse(),{wins}))
})

test('photo replay uses held-out images only, scores all pairs, and applies a rule change',()=>{
 const read=name=>JSON.parse(readFileSync('results/'+name+'.json'))
 const dataset=read('gestures'),truth=read('rounds-truth'),trace=read('rounds-trace')
 const test=new Set(dataset.rows.filter(r=>r.test).map(r=>r.file))
 assert.equal(test.size,439)
 assert.equal(new Set(dataset.rows.map(r=>r.sha)).size,2188)
 const photos=truth.flatMap(r=>r.files)
 assert.equal(new Set(photos).size,18);assert(photos.every(f=>test.has(f)))
 const scored=scoreTimeline(trace.samples,{wins:{rock:'scissors',paper:'rock',scissors:'paper'}},[{t:12,label:'scissors',multiplier:2}])
 assert.equal(scored.events.length,9)
 assert.deepEqual(scored.events.map(e=>[e.a,e.b]),truth.map(r=>r.truth))
 assert.deepEqual(scored.events.map(e=>e.award),[1,1,0,1,2,2,0,1,0])
 assert.deepEqual(scored.scores,[4,4])
})
test('paired reaction controllers used the same target sequence',()=>{
 const runs=['reflex','learned','0.5B','1.5B','named-0.5B','named-1.5B'].map(name=>JSON.parse(readFileSync('results/reaction-'+name+'.json')))
 const coords=r=>r.batches.flatMap(b=>b.trial.events.map(e=>[b.seed,b.moving,e.left,e.top]))
 for(const r of runs){assert.equal(coords(r).length,40);assert.deepEqual(coords(r),coords(runs[0]))}
})
test('recorded prompt reversals and named yes/no trials',()=>{
 const read=name=>JSON.parse(readFileSync('results/'+name+'.json'))
 for(const size of ['0.5B','1.5B']){
  const {rows}=read('labels-'+size)
  for(const variant of ['original','swapped','yes_no','name_yes_no']){
   const group=rows.filter(r=>r.variant===variant)
   assert.equal(group.length,7)
   assert(group.every(r=>r.logits[0]!==r.logits[1]))
   if(variant==='name_yes_no') assert(group.every(r=>r.correct))
   else if(variant==='yes_no') assert(group.every(r=>!r.click))
   else assert(group.every(r=>r.choices[Number(r.logits[1]>r.logits[0])]==='A'))
  }
  const {batches}=read('yes-no-'+size)
  const signature=b=>b.map(a=>[a.seed,a.moving,a.trial.events.map(e=>[e.left,e.top])])
  assert.deepEqual(signature(batches),signature(read('reaction-reflex').batches))
  for(const b of batches){
   assert.equal(b.trial.summary.hits,10)
   assert.equal(b.trial.summary.falseClicks,0)
   assert(b.requests.length>=10 && b.requests.every(r=>r.prompt==='yes_no'))
  }
 }
})
test('changing names and permuting pixel colors preserves movement in all directions',()=>{
 const colors=['#f72b50','#24cf61','#3165fb','#fac21a']
 for(let i=0;i<colors.length;i++)for(let j=0;j<colors.length;j++){
  if(i===j)continue
  const actor='item'+i, goal='marker'+j
  const scene=validateScene({actor,colors:{[actor]:colors[i],[goal]:colors[j]},keys:['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'],walls:[],cols:9,rows:9,defaultTarget:goal})
  const plan=compile(scene,'seek '+goal)
  for(const [x,y,key] of [[1,4,'ArrowLeft'],[7,4,'ArrowRight'],[4,1,'ArrowUp'],[4,7,'ArrowDown']]){
   const im=raster(90,90)
   im.fillStyle=colors[i];im.fillRect(40,40,10,10)
   im.fillStyle=colors[j];im.fillRect(10*x,10*y,10,10)
   assert.equal(makeController(scene)(im,plan).key,key)
  }
 }
})
test('specialized decision benchmark uses matched IDs and raw browser observations',()=>{
 for(const name of ['jevos','jevos-metal','0.5B','1.5B']){
  const rows=readFileSync('results/decisions-'+name+'.jsonl','utf8').trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,72)
  rows.forEach((r,i)=>assert(r.id===i&&r.yes>=0&&r.yes<=1&&r.ms>0&&r.tokens<=256))
 }
 const read=name=>JSON.parse(readFileSync('results/reaction-'+name+'.json'))
 const sig=d=>d.batches.map(b=>[b.seed,b.moving,b.trial.events.map(e=>[e.left,e.top])])
 const run=read('jevos')
 assert.equal(run.named,false)
 assert.deepEqual(sig(run),sig(read('reflex')))
 for(const b of run.batches){
  assert.equal(b.trial.summary.hits,10)
  assert.equal(b.trial.summary.falseClicks,0)
  assert.equal(b.requests.length,20)
  assert(b.requests.every(r=>r.backend==='jevos'&&r.rgb.length===3&&r.click===(r.yes>.5)))
 }
})
test('compiler comparisons preserve the same instructions and exact plan scoring',()=>{
 const reference=JSON.parse(readFileSync('results/slow-coder.json'))
 const configs=['coder','smol','jevos','q2','q3']
 for(const name of configs){
  let rows
  try{rows=JSON.parse(readFileSync('results/slow-'+name+'.json'))}
  catch(e){if(e.code==='ENOENT'&&name==='q3')continue;throw e}
  assert.equal(rows.length,54)
  for(const [i,row] of rows.entries()){
   const ref=reference[i]
   assert.equal(row.text,ref.text)
   assert.equal(row.split,ref.split)
   assert.deepEqual(row.truth,ref.truth)
   assert.equal(row.correct,JSON.stringify(row.plan)===JSON.stringify(row.truth))
   assert(row.ms>0&&row.inputTokens>0)
  }
 }
})
import {voiceInput} from './src/lab/voice.js'
test('voice sends one final result and ignores stale callbacks after stop',()=>{
 const button={setAttribute(){}},field={addEventListener(){}},hint={},label={},got=[]
 let rec
 class Speech{start(){rec=this}abort(){this.canceled=true}}
 const prior=globalThis.window
 globalThis.window={confirm:()=>true}
 try{
  const stop=voiceInput({button,field,hint,label,Speech,secure:true,apply:t=>got.push(t)})
  const event=final=>({resultIndex:0,results:[{0:{transcript:'Seek food'},isFinal:final}]})
  button.onclick();rec.onresult(event(false));assert.deepEqual(got,[])
  rec.onresult(event(true));rec.onresult(event(true));assert.deepEqual(got,['Seek food'])
  button.onclick();stop();rec.onresult(event(true));assert(rec.canceled)
  assert.deepEqual(got,['Seek food'])
 }finally{if(prior===undefined)delete globalThis.window;else globalThis.window=prior}
})
test('insecure phone page opens keyboard without invoking recognition',()=>{
 let focused=false
 const button={setAttribute(){}},field={addEventListener(){},focus(){focused=true},select(){}},label={}
 voiceInput({button,label,field,hint:{},secure:false,Speech:class{},apply:assert.fail})
 button.onclick()
 assert(focused);assert.equal(label.textContent,'Dictate')
})
test('voice demo timings come from real recorded audio changes and validated plans',()=>{
 for(const mode of ['jevos','grammar']){
  const read=file=>JSON.parse(readFileSync('results/voice-'+mode+file+'.json'))
  const runs=read('-traces'),report=read('')
  assert.equal(report.commands.length,9)
  for(const [i,entry] of report.commands.entries()){
   const run=runs[Math.floor(i/3)],change=run.changes[i%3]
   assert.equal(change.source,'whisper')
   assert.equal(change.engine,mode==='grammar'?'Local grammar':'JevOS local')
   assert(change.asrMs>0&&change.transcriptMs>=change.asrMs)
   assert(Math.abs(change.at+change.first-change.audioEnd-entry.response)<0.01)
   assert(Math.abs(change.at+change.diverged-change.audioEnd-entry.different)<0.01)
   assert.equal(change.plan.rules.map(x=>x.op+' '+x.target).join(' + '),entry.plan)
   assert.equal(entry.plan,entry.expected)
   const clip=readFileSync('demos/voice/'+mode+'/'+entry.clip)
   assert.equal(clip.toString('ascii',0,4),'RIFF')
   assert.equal(clip.readUInt32LE(24),16000)
   assert(Math.abs((clip.length-44)/32-change.clipMs)<1)
  }
 }
})
