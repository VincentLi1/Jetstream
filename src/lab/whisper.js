// The microphone and the audio-file test path share a raw PCM endpoint.
// Only the final transcript enters submit(). Cancel invalidates pending results.
export function whisperInput({button,label,field,hint,apply,file}){
  let current=null
  const help='Tap Talk, speak, then tap Send. Whisper runs on this Mac.'
  hint.textContent=help
  label.textContent='Talk'
  file.parentElement.hidden=false
  function release(s){
    clearTimeout(s.timer)
    if(s.stream)for(const track of s.stream.getTracks())track.stop()
    s.processor?.disconnect();s.source?.disconnect()
    if(s.context?.state!=='closed')s.context?.close().catch(()=>{})
  }
  function cancel(message='Audio canceled.'){
    if(!current)return
    const s=current;current=null;s.abort.abort();release(s)
    label.textContent='Talk';button.setAttribute('aria-pressed','false')
    hint.textContent=message
  }
  function begin(){
    cancel()
    const s=current={abort:new AbortController()}
    button.setAttribute('aria-pressed','true');label.textContent='Cancel'
    return s
  }
  async function recognize(s,pcm){
    if(s!==current)return
    s.finish=null
    const audioEnd=performance.now()
    release(s)
    label.textContent='Cancel';hint.textContent='Transcribing on this Mac…'
    if(pcm.length<4000||pcm.length>128000){cancel('Use a clip between 0.25 and 8 seconds.');return}
    const bytes=Int16Array.from(pcm,x=>Math.min(32767,Math.max(-32768,Math.round(x*32768))))
    try{
      const response=await fetch(location.pathname,{method:'POST',body:bytes,headers:{'Content-Type':'application/octet-stream'},
        signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(10000)])})
      if(!response.ok)throw Error('No usable transcript')
      const {text,asrMs}=await response.json()
      if(current!==s)return
      const received=performance.now()
      cancel('Whisper · “'+text+'”')
      field.value=text
      apply(text,'whisper',{audioEnd,asrMs,transcriptMs:received-audioEnd,clipMs:pcm.length/16})
    }catch{if(current===s)cancel('Could not transcribe. Try again or type.')}
  }
  button.onclick=async()=>{
    if(current){if(current.finish)current.finish();else cancel();return}
    const s=begin()
    try{
      hint.textContent='Waiting for microphone…'
      s.context=new AudioContext({sampleRate:16000})
      await s.context.resume()
      if(s!==current)return
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1}})
      if(s!==current){stream.getTracks().forEach(t=>t.stop());return}
      s.stream=stream
      if(s.context.sampleRate!==16000)throw Error('Unsupported sample rate')
      const data=new Float32Array(128000)
      let count=0
      s.source=s.context.createMediaStreamSource(stream)
      s.processor=s.context.createScriptProcessor(1024,1,1)
      s.finish=()=>recognize(s,data.subarray(0,count))
      s.processor.onaudioprocess=e=>{
        if(s!==current||!s.finish)return
        const part=e.inputBuffer.getChannelData(0).subarray(0,data.length-count)
        data.set(part,count);count+=part.length
        if(count===data.length)s.finish()
      }
      s.source.connect(s.processor);s.processor.connect(s.context.destination)
      label.textContent='Send';hint.textContent='Listening · tap Send when finished'
      s.timer=setTimeout(()=>s.finish?.(),8200)
    }catch{release(s);if(current===s)cancel('Microphone unavailable. Check permission or use an audio file.')}
  }
  file.onchange=async()=>{
    const f=file.files[0];file.value=''
    if(!f)return
    const s=begin()
    try{
      if(f.size>512000)throw Error()
      s.context=new AudioContext({sampleRate:16000})
      await s.context.resume()
      const audio=await s.context.decodeAudioData(await f.arrayBuffer())
      if(s!==current)return
      if(audio.duration>8||audio.sampleRate!==16000||audio.numberOfChannels!==1)throw Error()
      const pcm=audio.getChannelData(0).slice()
      s.source=s.context.createBufferSource()
      s.source.buffer=audio;s.source.connect(s.context.destination)
      s.source.onended=()=>recognize(s,pcm)
      hint.textContent='Playing voice command…'
      s.source.start()
    }catch{if(s===current)cancel('Choose a short mono WAV file, up to 8 seconds.')}
  }
  field.addEventListener('input',()=>cancel())
  return ()=>cancel()
}
