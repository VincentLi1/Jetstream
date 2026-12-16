// Explicit, temporary sharing of the simulator only. No file server or desktop input.
import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import qrcode from 'qrcode-generator'
const root=fileURLToPath(new URL('.',import.meta.url))
const secret=()=>randomBytes(24).toString('base64url')
export function wifiIP(interfaces=networkInterfaces()){
  for(const [name,list] of Object.entries(interfaces).sort()){
    if(!/^en\d+$/.test(name))continue
    for(const {address,family,internal} of list){
      if(family==='IPv4'&&!internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address))return address
    }
  }
  throw Error('Join a trusted private Wi-Fi network, then reopen the launcher.')
}
function listen(server,ip){
  return new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.listen(0,ip,()=>resolve(ip+':'+server.address().port))
  })
}
function modelSession(){
  const python=join(root,'.decision-env/bin/python'),dir=join(root,'.decision-model')
  if(!existsSync(python)||!existsSync(join(dir,'jevos-v4-q4_k_m.gguf')))return Promise.resolve(null)
  return new Promise(resolve=>{
    const child=spawn(process.execPath,[join(root,'guard.js'),'serve-jevos',dir],{
      cwd:root,env:{...process.env,PYTHON:python},stdio:['ignore','pipe','inherit']})
    const timer=setTimeout(()=>child.kill(),30000)
    const fail=()=>{clearTimeout(timer);resolve(null)}
    child.once('error',fail);child.once('exit',fail)
    createInterface({input:child.stdout}).on('line',line=>{
      if(!/^http:\/\/127\.0\.0\.1:\d+\/session\/[\w-]+\/lab$/.test(line))return
      clearTimeout(timer);resolve({child,url:line})
    })
  })
}
export async function share({ip=wifiIP(),model=true}={}){
  const key='/session/'+secret()+'/lab',pairPath='/pair/'+secret()
  const upstream=model?await modelSession():null
  const page=readFileSync(join(root,'Lab.html'),'utf8').replace('<html lang="en"','<html lang="en" data-phone="yes"'+(upstream?' data-backend="jevos"':''))
  let busy=false,count=0,closed=false
  function reply(res,status,content=''){
    res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Permissions-Policy':'microphone=(), camera=(), geolocation=()'})
    res.end(content)
  }
  const mobile=createServer({requestTimeout:6000,headersTimeout:5000},async(req,res)=>{
    if(closed||req.headers.host!==host||req.url!==key)return reply(res,404)
    if(req.method==='GET')return reply(res,200,page)
    if(req.method!=='POST'||req.headers.origin!=='http://'+host)return reply(res,403)
    if(!upstream||upstream.child.exitCode!==null)return reply(res,503)
    const size=Number(req.headers['content-length'])
    if(!Number.isInteger(size)||size<1||size>640)return reply(res,413)
    if(busy||count>=100)return reply(res,429)
    busy=true;count++
    try{
      const chunks=[]
      for await(const chunk of req)chunks.push(chunk)
      const response=await fetch(upstream.url,{method:'POST',headers:{Origin:new URL(upstream.url).origin},
        body:Buffer.concat(chunks),signal:AbortSignal.timeout(7000),redirect:'error'})
      if(!response.ok)return reply(res,response.status)
      const answer=await response.json()
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(answer))
    }catch{reply(res,503)}finally{busy=false}
  })
  mobile.maxConnections=8
  mobile.setTimeout(10000)
  const pair=createServer((req,res)=>{
    if(closed||req.headers.host!==pairHost||req.url!==pairPath||req.method!=='GET')return reply(res,404)
    reply(res,200,html)
  })
  let host,pairHost,html
  const close=()=>{
    if(closed)return
    closed=true
    for(const server of [mobile,pair]){server.close();server.closeAllConnections()}
    upstream?.child.kill()
  }
  try{
    host=await listen(mobile,ip)
    const url='http://'+host+key
    const qr=qrcode(0,'M');qr.addData(url);qr.make()
    html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Slipstream · Pair iPhone</title>
    <style>body{background:#101a1e;color:#edf5f6;font:17px/1.5 system-ui;text-align:center;margin:0}main{margin:4vh auto;max-width:480px;padding:20px}b{color:#d4fb7b;letter-spacing:2px;font-size:13px}h1{letter-spacing:-1.4px;margin:8px 0}svg{background:white;border-radius:19px;width:min(290px,80vw);height:auto;shape-rendering:crispEdges}small,p{color:#b5cbcf}code{display:block;word-break:break-all;margin:10px;padding:12px;background:#203236;border-radius:10px}strong{color:#d4fb7b}</style>
    <main><b>SLIPSTREAM &nbsp; / &nbsp; IPHONE</b><h1>Scan to play</h1><p>Connect to the same trusted Wi-Fi. Scan with Camera and open the link in Safari.</p>
    ${qr.createSvgTag({cellSize:6,margin:24,scalable:true})}
    <p><strong>${upstream?'JevOS on this Mac':'Local grammar on your phone'}</strong><br>Tap Start run, then Dictate. Tap the keyboard mic, say “Seek food” and tap Apply.</p>
    <details><summary>Show the phone link</summary><code>${url}</code></details>
    <small>Private link · expires in 15 minutes<br>Keep the Mac awake. Press Control-C in Terminal to disconnect. HTTP is unencrypted. Keep this code private.</small></main>`
    pairHost=await listen(pair,'127.0.0.1')
    return {url,pairUrl:'http://'+pairHost+pairPath,model:!!upstream,close}
  }catch(e){close();throw e}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const session=await share({model:!process.argv.includes('--grammar')})
  console.log('Open this pairing page on the Mac only:',session.pairUrl)
  console.log(session.model?'JevOS enabled':'Using local grammar. JevOS unavailable or disabled.')
  console.log('Keep this terminal open. Control-C disconnects the phone.')
  if(process.platform==='darwin')spawn('open',[session.pairUrl])
  const timer=setTimeout(stop,15*60*1000)
  function stop(){clearTimeout(timer);session.close()}
  for(const name of ['SIGINT','SIGTERM','SIGHUP'])process.once(name,stop)
}
