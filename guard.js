import {execFileSync, spawn} from 'node:child_process'
import {totalmem, freemem} from 'node:os'
import {pathToFileURL} from 'node:url'
import {fileURLToPath} from 'node:url'
const MB=1048576
const read=(file,...args)=>execFileSync(file,args,{encoding:'utf8',timeout:1000}).trim()
export function sample(){
  const total=Math.floor(totalmem()/MB)
  if(process.platform!=='darwin') return {total,available:Math.floor(freemem()/MB),pressure:1}
  const pressure=Number(read('/usr/sbin/sysctl','-n','kern.memorystatus_vm_pressure_level'))
  const vm=read('/usr/bin/vm_stat')
  const page=Number(vm.match(/page size of (\d+)/)[1])
  const pages=['free','inactive','speculative'].map(k=>Number(vm.match(new RegExp('Pages '+k+': +([0-9]+)'))[1]))
  return {total,available:Math.floor(pages.reduce((a,b)=>a+b)*page/MB),pressure}
}
export function allow({total,available,pressure},model=false,budget=1792){
  const reserve=model?Math.max(4096,total/4):1536
  return [total,available,pressure].every(Number.isFinite)&&total>0&&available<=total&&
    (pressure===1||(!model&&pressure===2))&&available>=reserve+(model?budget:256)
}
import {statSync,readdirSync,readFileSync} from 'node:fs'
export function supervise(model=false){
  const speechOnly=process.argv[2]==='serve-whisper'
  const dir=process.argv[3],live=speechOnly||['serve','serve-jevos','serve-slow','serve-voice'].includes(process.argv[2])
  const decision=['jevos','qwen'].includes(process.argv[2]),gguf=process.argv[2]==='jevos'
  const slow=['slow','serve-jevos','serve-slow','serve-voice'].includes(process.argv[2])
  const voice=process.argv[2]==='serve-voice'
  const candidate=voice||process.argv[2]==='serve-jevos'?'jevos':process.argv[4]
  const spec=slow?JSON.parse(readFileSync(new URL('./slow-models.json',import.meta.url)))[candidate]:null
  if(slow&&!spec?.file)throw Error('Expected smol, q2, q3 or jevos')
  const audio='ggml-base.en-q5_1.bin'
  const file=speechOnly?audio:slow?spec.file:gguf?'jevos-v4-q4_k_m.gguf':'model.safetensors'
  if(model){
    if(process.platform!=='darwin'||!dir) throw Error('Expected a local Mac checkpoint directory')
    const weights=readdirSync(dir).filter(s=>s.endsWith(gguf?'.gguf':'.safetensors'))
    if((!speechOnly&&!slow&&(weights.length!==1||weights[0]!==file))||statSync(dir+'/'+file).size>(slow&&candidate==='q3'?1390:slow&&candidate==='q2'?1090:950)*MB)
      throw Error('Unexpected checkpoint or size above model limit')
  }
  const audioBytes=(voice||speechOnly)?statSync(dir+'/'+audio).size:0
  if(audioBytes>76*MB)throw Error('Unexpected speech model size')
  // Small-context Metal binary scoring only. Bound RSS to the admitted budget.
  const compact=gguf&&process.env.SLIPSTREAM_METAL==='1'&&process.env.SLIPSTREAM_COMPACT==='1'
  const cap=compact?960:model?1792:256
  const budget=compact?cap:model?(speechOnly?0:Math.ceil(statSync(dir+"/"+file).size/MB))+Math.ceil(audioBytes/MB)+800:256
  const before=sample()
  if(!allow(before,model,budget)){
    const required=(model?Math.max(4096,before.total/4):1536)+budget
    throw Error(`Guard declined launch. Available ${before.available} MiB, required ${required} MiB, pressure ${before.pressure}. Close unused apps or try Lab.html without a model.`)
  }
  let minimum=before.available,peak=0
  const child=model?spawn(process.env.PYTHON||'python3',[fileURLToPath(new URL(process.argv[2]==='visual'?'./visual.py':speechOnly?'./speech.py':slow?'./slow.py':decision?'./decide.py':'./model.py',import.meta.url)),dir,...(slow?[candidate]:[]),...(decision?[process.argv[2]]:[]),...(live?['--serve']:[]),...(voice?['--voice']:[])],{stdio:'inherit',timeout:live?900000:(decision||slow)?180000:60000,killSignal:'SIGKILL',env:{...process.env,SLIPSTREAM_SUPERVISED:'yes',HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',USE_TORCH:'0',TOKENIZERS_PARALLELISM:'false'}}):spawn(process.execPath,['--max-old-space-size=64',fileURLToPath(new URL(process.argv[2]==='replay'?'./replay.js':'./bench.js',import.meta.url))],{stdio:'inherit'})
  function stop(){console.error("Guard stopped worker");child.kill('SIGKILL')}
  function check(){
    try {
      const rss=Number(read('/bin/ps','-o','rss=','-p',String(child.pid)))/1024
      const state=sample()
      minimum=Math.min(minimum,state.available);peak=Math.max(peak,rss)
      if(!(rss>0&&rss<=cap&&allow(state,model,0))) stop()
    } catch {stop()}
  }
  const timer=setInterval(check,compact?125:250)
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
  child.once('exit',code=>{
    clearInterval(timer)
    if(compact)console.error(JSON.stringify({cap,minimumAvailableMiB:minimum,peakWorkerMiB:peak,code}))
    process.exitCode=code??1
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(['visual','model','serve','jevos','qwen','slow','serve-jevos','serve-slow','serve-voice','serve-whisper'].includes(process.argv[2])) supervise(true)
  else if(['bench','replay'].includes(process.argv[2])) supervise()
  else {const s=sample();console.log(JSON.stringify({...s,units:'MiB',benchmark:allow(s),smallModel:allow(s,true,1100),mediumModel:allow(s,true,1640)},null,2))}
}
