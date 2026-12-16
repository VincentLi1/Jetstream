const $=id=>document.getElementById(id), canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d',{willReadFrequently:true}),now=()=>performance.now()
const blob=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}))
const ms=n=>n===undefined?'—':n.toFixed(n<10?1:0)+' ms'
const set=(id,value)=>$(id).textContent=value
const connected=/^https?:$/.test(location.protocol)&&location.pathname.endsWith('/lab')
const localName={jevos:'JevOS local',smol:'SmolLM2 1.7B',q2:'Qwen 3B IQ2',q3:'Qwen 3B Q3'}[document.documentElement.dataset.backend]
if(connected&&document.documentElement.dataset.backend==='grammar'){
  for(const option of [...$('engine').options].slice(1))option.remove()
}else if(connected&&localName){
  $('engine').add(new Option(localName,localName,true,true))
}else if(connected&&!document.documentElement.dataset.phone){
  for(const opt of $('engine').options)opt.disabled=false
  if(location.hash==='#grounded')$('engine').value='MLX grounded'
}
let env,scene,board,runtime,plan,run,timer,worker,busy,frame,period,latest,active,abort,seq=0
const cancelVoice=(document.documentElement.dataset.whisper?whisperInput:voiceInput)({file:$('audioFile'),button:$('voice'),label:$('voiceLabel'),field:$('text'),hint:$('hint'),apply:submit,
  Speech:window.SpeechRecognition||window.webkitSpeechRecognition,secure:window.isSecureContext})
if(document.documentElement.dataset.phone){
  set('scope',localName?'Wi-Fi · Mac model available':'Wi-Fi · Phone controls')
  if(!localName)for(const o of [...$('engine').options].slice(1))o.remove()
}
function display(){
  set('rules',describe(plan))
  for(const b of $('modes').children){
    try{b.classList.toggle('selected',describe(compile(scene,b.textContent))===describe(plan))}
    catch{b.classList.remove('selected')}
  }
}
function configure(input,instruction){
  const s=validateScene(input),p=compile(s,instruction)
  scene=s;plan=p;runtime=new Runtime([],scene.keys,value=>validatePlan(s,value))
  $('config').value=JSON.stringify(scene,null,2)
  $('legend').replaceChildren()
  for(const [name,color] of Object.entries(s.colors)){
    const label=document.createElement('small'),spot=document.createElement('i')
    spot.style.background=color;label.append(spot,name);$('legend').append(label)
  }
  display();set('status','Ready · '+s.cols+' × '+s.rows+' cells')
}
function select(item){
  cancelVoice()
  if(runtime?.running)return
  env=item;board=item.make(+$('seed').value);board.draw(ctx)
  for(const b of $('tabs').children)b.classList.toggle('selected',b.textContent===item.title)
  $('modes').replaceChildren()
  for(const str of item.instructions){
    const b=document.createElement('button');b.textContent=str;b.onclick=()=>submit(str);$('modes').append(b)
  }
  $('text').value='';$('text').placeholder=item.instructions.at(-1)
  configure(item.scene,item.instructions[0])
  for(const id of ['rewrite','active','first','fast'])set(id,'—')
  set('ticks',0);set('score',0);set('stats','No frames captured')
  $('export').disabled=true
}
for(const item of environments){
  const b=document.createElement('button');b.textContent=item.title;b.onclick=()=>select(item);$('tabs').append(b)
}
select(environments[0])
$('calibrate').onclick=()=>{
  try{configure(JSON.parse($('config').value),$('text').value||env.instructions[0])}
  catch(e){set('status',e.message)}
}
function controls(running){
  for(const b of [...$('tabs').children,...['seed','hz','start','mode','config','calibrate'].map($)])b.disabled=running
  $('stop').disabled=!running
  document.body.classList.toggle('running',running)
  set('badge',running?'Live · '+$('mode').value:'Ready')
}
function halt(reason){
  cancelVoice()
  if(!runtime.running)return
  clearTimeout(timer);abort?.abort();worker?.terminate();busy=null
  runtime.stop();run.end=reason;run.duration=now()-run.start
  if(latest&&!latest.activated&&!latest.error)latest.canceled=true
  controls(false);set('status',reason)
}
async function submit(text,source='text',timing={}){
  cancelVoice()
  text=text.trim().replace(/[.!?]+$/,'')
  if(!text)return
  const at=now()
  if(/\b(stop|pause|cancel|halt|quit|freeze|revoke)\b/i.test(text)){halt('Stopped');return}
  if(!runtime.running){
    try{plan=compile(scene,text);display();set('status','Ready · initial rules via local grammar')}
    catch(e){set('status',e.message)}
    return
  }
  if($('mode').value==='Manual')return
  if(run.changes.length>=100){halt('Update budget reached');return}
  if(latest&&!latest.activated&&!latest.error)latest.superseded=true
  abort?.abort();abort=new AbortController()
  const change={at,source,...timing,engine:$('engine').value,prior:plan,continued:0}
  latest=change;run.changes.push(change)
  set('status','Preparing update · previous rules still active')
  change.ack=now()-at
  for(const id of ['rewrite','active','first'])set(id,'—')
  try{
    await runtime.update(async()=>{
      if(change.engine==='Local grammar')return compile(scene,text)
      check(connected,'No model session')
      const res=await fetch(location.pathname,{method:'POST',body:JSON.stringify({text,format:change.engine.split(' ')[1],axis:scene.keys.includes('ArrowUp')?'xy':'x',labels:Object.keys(scene.colors).filter(k=>k!==scene.actor)}),
        signal:AbortSignal.any([abort.signal,AbortSignal.timeout(8000)])})
      check(res.ok,'Model unavailable')
      const {plan:result,ms:inference,inputTokens,programTokens,passes}=await res.json()
      Object.assign(change,{inference,inputTokens,programTokens,passes})
      return result
    })
    if(change!==latest||!runtime.running||!runtime.ready)return
    change.rewrite=now()-at;change.plan=runtime.ready
    set('rewrite',ms(change.rewrite));set('status','Validated · waiting for next tick')
  }catch(e){
    if(change!==latest||!runtime.running)return
    change.error=e.message;set('status','Kept previous rules · '+e.message)
  }
}
$('start').onclick=()=>{
  cancelVoice()
  if(!$('seed').checkValidity()){set('status','Check the seed in Run settings');return}
  runtime.start(plan);board=env.make(+$('seed').value);frame=busy=latest=active=null
  period=1000/Number($('hz').value)
  run={environment:env.title,scene,initial:plan,start:now(),seed:+$('seed').value,hz:+$('hz').value,mode:$('mode').value,frames:[],changes:[],misses:0,cloudUSD:0}
  worker=new Worker(blob)
  worker.onerror=()=>halt('Worker failed')
  worker.onmessage=receive;worker.postMessage({scene})
  controls(true);$('export').disabled=false
  for(const id of ['rewrite','active','first','fast'])set(id,'—')
  set('status','Running · v'+runtime.version);tick()
}
function tick(){
  if(!runtime.running)return
  if(frame){
    if(!frame.done&&$('mode').value!=='Manual'){frame.missed=true;run.misses++}
    const end=board.step()
    if(end){halt(end);return}
  }
  if(run.frames.length>=3000){halt('Tick limit');return}
  if(runtime.ready){
    runtime.boundary();plan=runtime.policy.goal
    active=latest;active.activated=now()-active.at;active.version=runtime.version
    display();set('active',ms(active.activated));set('status','Running · v'+runtime.version)
  }
  const at=now()
  board.draw(ctx)
  frame={at,deadline:at+period,id:++seq,version:runtime.version,draw:now()-at,...board.metrics()}
  run.frames.push(frame);set('score',frame.score);set('ticks',run.frames.length)
  set('stats',run.misses+' missed deadlines'+(frame.hits===undefined?'':' · '+frame.hits+' returns · '+frame.misses+' drops'))
  if(busy&&frame.id-busy>=3){halt('Worker timed out');return}
  if(!busy&&$('mode').value!=='Manual'){
    busy=frame.id
    const {width,height}=canvas,t=now(),pixels=ctx.getImageData(0,0,width,height).data
    frame.capture=now()-t
    const old=active&&active.diverged===undefined?active.prior:null
    worker.postMessage({id:busy,pixels,width,height,plan,old},[pixels.buffer])
  }
  timer=setTimeout(tick,Math.max(0,frame.deadline-now()))
}
function receive({data}){
  if(!runtime.running||data.id!==busy)return
  busy=null
  if(frame.id!==data.id)return
  if(data.error||!data.key){halt(data.error||'No safe move');return}
  frame.extract=data.extract;frame.rank=data.rank;frame.key=data.key
  frame.done=runtime.accept(frame,data.key,now(),key=>{
    if(key!=='Wait'&&run.mode==='Agent'){
      canvas.dispatchEvent(new KeyboardEvent('keydown',{key}));frame.sent=true
    }
  })
  if(!frame.done)return
  const t=now()
  frame.ms=t-frame.at
  if(latest&&latest.at<=frame.at&&!latest.activated&&!latest.error)latest.continued++
  if(active){
    const elapsed=t-active.at
    if(active.first===undefined){active.first=elapsed;if(active===latest)set('first',ms(elapsed))}
    if(frame.sent)active.firstKey??=elapsed
    if(data.before!==undefined&&data.before!==data.key){
      active.diverged=elapsed;active.differentKeys=[data.before,data.key]
    }
  }
  const a=run.frames.slice(-100).map(f=>f.ms).filter(Number.isFinite).sort((a,b)=>a-b)
  set('fast',ms(a[Math.ceil(.95*a.length)-1]))
}
canvas.addEventListener('keydown',e=>{if(!e.isTrusted&&runtime.running&&scene.keys.includes(e.key))board.key(e.key)})
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')halt('Stopped')
  if(e.target.matches?.('input,textarea,select')||!runtime.running||!e.isTrusted||!scene.keys.includes(e.key)||e.key==='Wait')return
  e.preventDefault();cancelVoice();abort?.abort();runtime.stop();runtime.start(plan);worker.terminate();busy=null;latest=active=null
  $('mode').value='Manual';run.manualAt??=run.frames.length;board.key(e.key);set('status','Manual takeover');set('badge','Local · Manual')
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)halt('Tab hidden')})
$('stop').onclick=()=>halt('Stopped')
document.querySelector('form').onsubmit=e=>{e.preventDefault();submit($('text').value);$('text').value='';$('text').blur()}
window.addEventListener('pagehide',()=>halt('Page closed'))
$('engine').onchange=cancelVoice
$('export').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(run)],{type:'application/json'}))
  a.download='slipstream-'+run.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
