// One utterance per tap. A late event from a canceled session cannot submit.
export function voiceInput({button,label,field,hint,apply,Speech,secure}){
  let active=null,timer,allowed=false
  const direct=!!(secure&&Speech)
  const help='Tap the keyboard microphone, speak, then tap Apply.'
  function idle(){
    button.setAttribute('aria-pressed','false')
    label.textContent=direct?'Speak':'Dictate'
  }
  function cancel(message){
    const rec=active
    active=null;clearTimeout(timer);idle()
    if(rec){try{rec.abort()}catch{}}
    if(message)hint.textContent=message
  }
  idle()
  hint.textContent=direct?'Speak once to apply a command, or tap a preset.':help
  button.onclick=()=>{
    if(active){cancel('Listening canceled.');return}
    if(!direct){field.focus();field.select();hint.textContent=help;return}
    if(!allowed){
      allowed=window.confirm('Speak once to apply an instruction. Your browser may send audio to its speech provider. Continue?')
      if(!allowed)return
    }
    try{
      const rec=active=new Speech()
      rec.lang='en-US';rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=1
      label.textContent='Cancel';button.setAttribute('aria-pressed','true')
      hint.textContent='Listening…'
      rec.onresult=e=>{
        if(active!==rec)return
        const result=e.results[e.resultIndex??0]
        const text=result[0].transcript.trim()
        if(!result.isFinal){hint.textContent=text||'Listening…';return}
        cancel()
        if(!text||text.length>160){hint.textContent='Please try a short instruction.';return}
        field.value=text
        hint.textContent='Heard “'+text+'”'
        apply(text,'speech')
      }
      rec.onerror=e=>{
        if(active===rec)cancel((e.error==='not-allowed'?'Microphone access denied.':'Speech unavailable.')+' Use keyboard dictation or type.')
      }
      rec.onend=()=>{if(active===rec)cancel('No final phrase. Try again or type.')}
      timer=setTimeout(()=>{if(active===rec)cancel('Listening timed out.')},15000)
      rec.start()
    }catch{cancel('Speech unavailable. Use keyboard dictation or type.')}
  }
  field.addEventListener('input',()=>{if(active)cancel('Switched to text.')})
  return ()=>{if(active)cancel('Listening canceled.')}
}
