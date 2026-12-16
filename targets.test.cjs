const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const locate=require('./locate.cjs')
test('locator uses screenshot colors and abstains on blank boards',()=>{
 const data=Buffer.alloc(128*128*4),img={width:128,height:128,data}
 const bright=(r,g,b)=>Math.max(r,g,b)>155
 assert.equal(locate(img,bright),null)
 for(let y=20;y<55;y++)for(let x=60;x<95;x++)data.set([67,154,255,255],(y*128+x)*4)
 assert.deepEqual(locate(img,bright),{x:78,y:38,rgb:[67,154,255]})
 assert.equal(locate(img,(r,g,b)=>r>155),null)
})
test('miss, repeated click and cutoff cannot inflate hits',()=>{
 let time=0,callback
 const board={clientWidth:560,clientHeight:560,getContext:()=>({fillRect(){},strokeRect(){}})}
 const els={start:{},save:{},clock:{},stats:{}}
 const context=vm.createContext({URLSearchParams,location:{search:'?seed=42'},performance:{now:()=>time},
  document:{querySelector:()=>board,getElementById:id=>els[id]},requestAnimationFrame:f=>{callback=f}})
 vm.runInContext(fs.readFileSync('Targets.html','utf8').split('<script>')[1].split('</script>')[0],context)
 els.start.onclick();callback()
 const click=(offsetX,offsetY)=>board.onclick({offsetX,offsetY})
 time=5;click(2,2)
 time=15;click(17,157);click(17,157)
 time=20;callback()
 time=60000;click(227,52);callback()
 const result=vm.runInContext('run',context)
 assert.equal(result.hits,1);assert.equal(result.misses,2);assert.equal(result.meanMs,15)
 assert.equal(els.save.disabled,false)
})
for(const filename of fs.readdirSync('results').filter(f=>/^targets-.*\.json$/.test(f))){
 test(filename+' matches the seeded target sequence and browser clock',()=>{
  const run=JSON.parse(fs.readFileSync('results/'+filename))
  if(run.mode==='compiled'){
   assert.equal(run.compilation.results.length,1)
   const [result]=run.compilation.results
   assert.deepEqual(visual.parse(result.rule),{color:'blue',shape:'square'})
   assert.equal(run.compilation.policy.center,240)
   assert.equal(run.compilation.policy.radius,30)
   assert.equal(result.checkpoint,JSON.parse(fs.readFileSync('results/qwen-0.5B.json')).sha256)
   assert.ok(run.compilation.processMs>=result.loadMs+result.compileMs)
   assert.ok(run.measures.every(m=>!('modelMs' in m)))
  }
  let state=run.seed,hits=0,total=0,cell=-1,prior=0,advance=true
  for(const event of run.events){
   if(advance){
    const old=cell
    do{state=(Math.imul(state,1664525)+1013904223)>>>0;cell=state>>>24}while(cell===old)
    assert.ok(event.shown>=prior)
   }
   assert.equal(event.cell,cell)
   assert.ok(event.t>=event.shown&&event.t>=prior&&event.t<60000)
   assert.equal(event.ok,Math.floor(event.y/35)*16+Math.floor(event.x/35)===cell)
   if(event.ok){hits++;total+=event.t-event.shown}
   advance=event.ok;prior=event.t
  }
  assert.ok(run.events.length>0&&run.measures.length>=run.events.length)
  let clicked=0
  for(const measure of run.measures){
   if(run.mode==='jevos'){
    assert.ok(Number.isFinite(measure.modelMs)&&Number.isFinite(measure.yes))
    if(measure.yes<=.5)continue
   }
   if(clicked>=run.events.length)break
   const {x,y}=run.events[clicked++]
   assert.ok(Math.abs(measure.x-x)<1&&Math.abs(measure.y-y)<1)
  }
  assert.equal(clicked,run.events.length)
  assert.equal(run.durationMs,60000);assert.equal(hits,run.hits);assert.equal(run.events.length-hits,run.misses)
  assert.ok(Math.abs(run.meanMs-total/hits)<.001)
 })
}
const visual=require('./visual.cjs')
test('compiled detector selects by both hue and shape, never by grid position',()=>{
 const width=360,height=160,data=Buffer.alloc(width*height*4)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=4*(y*width+x)
  if(Math.abs(x-51)<=16&&Math.abs(y-85)<=16)data[k]=255
  if(Math.abs(x-152)<=15&&Math.abs(y-44)<=15)data[k+2]=255
  if((x-267)**2+(y-91)**2<=22**2)data[k+2]=255
 }
 const find=(center,shape)=>visual.select({width,height,data},{center,shape,radius:30})
 assert.ok(Math.abs(find(0,'square').x-51)<=1)
 assert.equal(find(240,'square').x,152)
 assert.ok(Math.abs(find(240,'circle').x-267)<=1)
 assert.equal(find(240,'rectangle'),null)
 assert.equal(find(120,'square'),null)
})
test('visual compiler accepts only one bounded selection action',()=>{
 for(const rule of ['STOP','CLICK red square; alert(1)','CLICK red square\nCLICK blue circle','CLICK #00FF00 square','drag green square'])assert.throws(()=>visual.parse(rule))
 assert.deepEqual(visual.parse('CLICK gold circle'),{color:'gold',shape:'circle'})
})
test('recorded mixed-scene controls selected only the matching shape',()=>{
 const controls=JSON.parse(fs.readFileSync('results/visual-controls.json'))
 assert.equal(controls.results.length,6)
 for(const [i,r] of controls.results.entries()){
  assert.ok(r.correct&&r.abstained)
  assert.ok(Math.abs(r.mixed.x-[70,260,440][i%3])<3)
  assert.ok(Math.abs(r.mixed.y-(i<3?70:220))<3)
 }
})
test('JevOS changes commands on the same observation, including negative cases',()=>{
 const {rows,warmup}=JSON.parse(fs.readFileSync('results/jevos-target-decisions.json'))
 assert.equal(warmup.metal,true)
 assert.equal(rows.length,336)
 const groups=new Map()
 for(const row of rows){
  const key=[row.color,row.i,row.x,row.y,row.kind,row.task].join('/')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(row)
  assert.equal(row.click,row.yes>.5)
  assert.ok(Number.isFinite(row.ms)&&row.ms>0)
  const matchColor=row.question.includes('is '+row.color)
  const matchSide=row.question.includes(row.x<280?'left side':'right side')
  assert.equal(row.expected,row.task==='both'?matchColor&&matchSide:row.task==='color'?matchColor:matchSide)
 }
 assert.equal(groups.size,120)
 for(const trials of groups.values()){
  assert.equal(new Set(trials.map(r=>r.state)).size,1)
  assert.equal(new Set(trials.map(r=>r.question)).size,trials.length)
  assert.equal(trials.filter(r=>r.expected).length,1)
 }
 const both=rows.filter(r=>r.task==='both')
 for(const [kind,correct] of [['named',96],['rgb',74]]){
  const a=both.filter(r=>r.kind===kind)
  assert.equal(a.length,96)
  assert.equal(a.filter(r=>r.expected===r.click).length,correct)
 }
})
