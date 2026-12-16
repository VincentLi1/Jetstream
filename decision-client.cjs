// One request at a time. The caller owns the observation and action mapping.
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {join}=require('node:path')
module.exports=function openDecision(backend,dir){
 if(!['jevos','qwen'].includes(backend)||!dir)throw Error('Expected a backend and model directory')
 const proc=spawn(process.execPath,[join(__dirname,'guard.js'),backend,dir],{stdio:['pipe','pipe','inherit']})
 const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
 let busy=false,id=0,closed=false
 proc.stdin.on('error',()=>{closed=true})
 proc.on('exit',()=>{closed=true})
 return {
  async ask(state,question){
   if(busy||closed)throw Error('Decision worker unavailable')
   busy=true
   try{
    proc.stdin.write(JSON.stringify({id:++id,state,question})+'\n')
    const line=await lines.next()
    if(line.done)throw Error('Decision worker stopped')
    const row=JSON.parse(line.value)
    if(row.id!==id||!Number.isFinite(row.yes)||row.yes<0||row.yes>1)throw Error('Invalid decision')
    return row
   }finally{busy=false}
  },
  close(){closed=true;proc.stdin.end()}
 }
}
