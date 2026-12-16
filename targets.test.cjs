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
