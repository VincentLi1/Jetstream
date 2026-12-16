export function game(seed){
  let state=seed>>>0
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const body=[136,135,134,133]
  function spawn(){
    const free=Array.from({length:256},(_,i)=>i).filter(i=>!body.includes(i))
    return free[Math.floor(random()*free.length)]
  }
  let food=spawn(),dir=1,next=1
  return {
    key(key){
      const d=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(key)
      if(d>=0&&(d+2)%4!==dir)next=d
    },
    step(){
      dir=next
      const p=body[0]+[-16,1,16,-1][dir]
      if(p<0||p>=256||Math.abs(p%16-body[0]%16)>1||body.slice(0,-1).includes(p))return 'collision'
      body.unshift(p)
      if(p!==food)body.pop()
      else if(body.length===256)return 'won'
      else food=spawn()
      return ''
    },
    metrics(){
      const p=body[0],t=body.at(-1),x=p%16,y=p>>4
      return {score:body.length-4,tailDistance:Math.abs(x-t%16)+Math.abs(y-(t>>4)),
        perimeter:+(x===0||x===15||y===0||y===15),upper:+(y<8)}
    },
    draw(ctx){
      ctx.fillStyle='#101e24';ctx.fillRect(0,0,384,384)
      const tile=(p,color,r=5)=>{
        ctx.fillStyle=color;ctx.beginPath()
        ctx.roundRect(p%16*24+2,(p>>4)*24+2,20,20,r);ctx.fill()
      }
      for(let p=0;p<256;p++)tile(p,'#192a30',3)
      tile(food,'#ff765b',10)
      body.forEach((p,i)=>tile(p,i===0?'#dffc76':i===body.length-1?'#4bbda0':'#85df72'))
      ctx.fillStyle='#102029'
      for(const offset of [8,16])ctx.fillRect(body[0]%16*24+offset-1,(body[0]>>4)*24+8,3,4)
    }
  }
}
