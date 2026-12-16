const $=id=>document.getElementById(id), canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d',{willReadFrequently:true}),runtime=new Runtime(goals,arrows)
const clock=()=>performance.now(),mlx=location.protocol==='http:'&&location.pathname.startsWith('/session/')
let board=game(42),goal='Food',timer,worker,run,frame,busy=0,seq=0,miss=0,period
const blob=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}))
board.draw(ctx)
$('note').textContent=(mlx?'MLX instruction routing':'Offline word matching · 600 ms simulated compilation')+'. Arrow keys take over. Switching tabs stops play. Timing ends at canvas key dispatch.'
function show(message=''){
  for(const b of $('choices').children)b.classList.toggle('active',b.textContent===goal)
  $('status').textContent=message||(runtime.running?'Active · '+goal+' · v'+runtime.version:'Ready · '+goal)
}
function stop(reason='Stopped'){
  abort?.abort();clearTimeout(timer);worker?.terminate();worker=null;busy=0
  runtime.stop();if(run&&!run.end){run.end=reason;run.duration=clock()-run.start}
  for(const id of ['start','seed','mode','speed'])$(id).disabled=false
  $('stop').disabled=true;$('badge').textContent='Local · Idle';show(reason+' · '+goal)
}
let abort
function delay(signal){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(resolve,600)
    signal.addEventListener('abort',()=>{clearTimeout(timer);reject(Error('Canceled'))},{once:true})
  })
}
async function request(text,explicit=false){
  if(/\b(stop|pause|cancel|halt|revoke|quit|freeze)\b/i.test(text)){stop();return}
  abort?.abort();abort=new AbortController()
  const active=runtime.running
  if(active&&$('mode').value==='Manual'){show('Manual control · stop to change mode');return}
  const stamp=clock(),entry={at:stamp,ack:0}
  if(active&&run.updates.length>=100){stop('Update limit');return}
  if(active){show('Preparing update · '+goal+' continues');run.updates.push(entry)}
  entry.ack=clock()-stamp
  try{
    const compile=async()=>{
      if(!active||explicit){
        if(active&&!mlx)await delay(abort.signal)
        return explicit?text:classify(text)
      }
      if(mlx){
        const res=await fetch(location.pathname,{method:'POST',body:text,signal:AbortSignal.any([abort.signal,AbortSignal.timeout(5000)])})
        if(!res.ok)throw Error()
        const data=await res.json();entry.inputTokens=data.inputTokens;return data.prediction
      }
      await delay(abort.signal);return classify(text)
    }
    if(active){await runtime.update(compile);entry.compile=clock()-stamp}
    else{goal=await compile();show()}
  }catch{show('Update declined · '+goal+' retained')}
}
for(const g of goals){
  const b=document.createElement('button');b.textContent=g;b.onclick=()=>request(g,true);$('choices').append(b)
}
show()
document.querySelector('form').onsubmit=e=>{e.preventDefault();request($('instruction').value);$('instruction').value=''}
canvas.addEventListener('keydown',e=>{if(!e.isTrusted&&runtime.running&&arrows.includes(e.key))board.key(e.key)})
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')stop()
  if(!runtime.running||!e.isTrusted||!arrows.includes(e.key))return
  e.preventDefault();abort?.abort();runtime.stop();runtime.start(goal);$('mode').value='Manual';worker?.terminate();busy=0;board.key(e.key)
  run.manualAt=run.frames.length;show('Manual control')
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&runtime.running)stop('Tab hidden')})
function tick(){
  if(!runtime.running)return
  if(frame){
    if(!frame.done&&$('mode').value!=='Manual'){miss++;frame.missed=true}
    const end=board.step()
    if(end){stop(end);return}
  }
  if(run.frames.length>=3000){stop('Tick limit');return}
  if(runtime.ready)run.updates.at(-1).activated=clock()-run.updates.at(-1).at
  runtime.boundary();goal=runtime.policy.goal
  if(!runtime.pending&&run.manualAt===undefined)show()
  const at=clock()
  board.draw(ctx)
  frame={id:++seq,version:runtime.version,goal,at,deadline:at+period,draw:clock()-at,...board.metrics()}
  run.frames.push(frame)
  $('score').textContent=frame.score;$('ticks').textContent=run.frames.length
  $('stats').textContent=miss+' missed deadlines · $0 cloud fees'
  if(busy&&frame.id-busy>=3){stop('Worker timeout');return}
  if(!busy&&$('mode').value!=='Manual'){
    busy=frame.id
    const t=clock(),pixels=ctx.getImageData(0,0,384,384).data
    frame.capture=clock()-t
    worker.postMessage({id:busy,pixels,goal},[pixels.buffer])
  }
  timer=setTimeout(tick,Math.max(0,frame.deadline-clock()))
}
$('start').onclick=()=>{
  if(!$('seed').checkValidity())return
  board=game(Number($('seed').value));period=1000/Number($('speed').value)
  runtime.start(goal);frame=null;miss=0
  run={start:clock(),seed:Number($('seed').value),hz:1000/period,mode:$('mode').value,frames:[],updates:[],mlx}
  $('latency').textContent='—'
  worker=new Worker(blob)
  worker.onerror=()=>stop('Worker error')
  worker.onmessage=({data})=>{
    if(data.id!==busy)return
    busy=0
    if(data.error){stop('Invalid crop');return}
    if(data.id!==frame.id)return
    frame.extract=data.extract;frame.decision=data.decide;frame.key=data.key
    if(data.key===null){frame.noMove=true;frame.done=clock()<frame.deadline;return}
    frame.done=runtime.accept(frame,data.key,clock(),key=>{
      if(run.mode==='Agent')canvas.dispatchEvent(new KeyboardEvent('keydown',{key}))
    })
    if(frame.done){
      frame.ms=clock()-frame.at
      const a=run.frames.slice(-100).map(f=>f.ms).filter(Number.isFinite).sort((a,b)=>a-b)
      $('latency').textContent=a[Math.ceil(a.length*.95)-1].toFixed(1)
    }
  }
  for(const id of ['start','seed','mode','speed'])$(id).disabled=true
  $('stop').disabled=false;$('badge').textContent='Local · '+run.mode;tick()
}
$('stop').onclick=()=>stop()
$('save').onclick=()=>{
  if(!run)return
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(run)],{type:'application/json'}))
  a.download='snake-'+run.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
