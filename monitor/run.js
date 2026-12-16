// Launch only the fixed Vision extractor and no commands supplied by the video.
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {allow,sample} from '../guard.js'
const photos=process.argv[2]==='--photos',split=process.argv[2]==='--split',learned=split||process.argv[2]==='--learned',file=process.argv[photos||learned?3:2]
if(process.platform!=='darwin'||!file||!(photos?statSync(file).isDirectory():statSync(file).isFile()))throw Error('Expected one local video path on macOS')
if(!allow(sample(),true,768))throw Error('Vision admission declined by memory guard')
const work=mkdtempSync(join(tmpdir(),'slipstream-video-'))
const binary=join(work,'Hands')
async function run(cmd,args){
  const proc=spawn(cmd,args,{stdio:['ignore','inherit','inherit'],timeout:360000,killSignal:'SIGKILL'})
  const stop=()=>proc.kill('SIGKILL')
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
  const timer=setInterval(()=>{
    try{
      const rss=Number(execFileSync('/bin/ps',['-o','rss=','-p',String(proc.pid)],{timeout:1000}))/1024
      if(!(rss>0&&rss<=1280&&allow(sample(),true,0)))stop()
    }catch{stop()}
  },250)
  try{
    await new Promise((res,rej)=>{
      proc.once('error',rej)
      proc.once('exit',code=>code===0?res():rej(Error('Vision process failed or exceeded resource limits')))
    })
  }finally{clearInterval(timer);process.off('SIGINT',stop);process.off('SIGTERM',stop)}
}
try{
  await run('/usr/bin/swiftc',['-O',fileURLToPath(new URL('Hands.swift',import.meta.url)),'-o',binary])
  await run(binary,[...(photos?['--photos']:[]),resolve(file),...(learned?[fileURLToPath(new URL('pose.bin',import.meta.url))]:[]),...(split?['--split']:[])])
}finally{rmSync(work,{recursive:true,force:true})}
