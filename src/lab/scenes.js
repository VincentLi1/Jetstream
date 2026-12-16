import {game} from '../game.js'
// The harness owns scoring, seeds, and rendering. Scene definitions contain only
// visual calibration, authorized input keys and a dictionary of visible roles.
const fourKeys=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']
export const environments=[
 {title:'Snake',make:game,scene:{cols:16,rows:16,colors:{head:'#dffc76',food:'#ff765b',body:'#85df72',tail:'#4bbda0'},actor:'head',walls:['body','tail'],keys:fourKeys,defaultTarget:'food'},
 instructions:['Seek food','Chase tail','Stay perimeter','Seek food and stay upper']},
 {title:'Prism rally',make:rally,scene:{cols:32,rows:32,colors:{paddle:'#85df72',orb:'#ffe473'},actor:'paddle',walls:[],keys:['Wait','ArrowLeft','ArrowRight'],defaultTarget:'orb'},
 instructions:['Intercept orb','Align orb','Stay center','Stay left']},
 {title:'Courier',make:courier,scene:{cols:24,rows:24,colors:{rover:'#75dcff',parcel:'#ff9759',shelf:'#786b9d',dock:'#dcf779'},actor:'rover',walls:['shelf'],keys:[...fourKeys,'Wait'],defaultTarget:'parcel'},
 instructions:['Seek parcel','Seek dock','Seek parcel and stay left','Avoid dock and stay upper']}
]
function generator(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function block(ctx,x,y,w,h,color,r=3){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
}
export function rally(seed){
  const random=generator(seed)
  let px=15,x=4+Math.floor(random()*23),y=15,vx=random()<.5?-1:1,vy=1,dir=0,hits=0,misses=0
  const tiles=new Set(Array.from({length:24},(_,i)=>i))
  return {
    key(k){dir=k==='ArrowLeft'?-1:k==='ArrowRight'?1:0},
    step(){
      px=Math.min(29,Math.max(2,px+dir));dir=0
      if(x+vx<0||x+vx>31)vx=-vx
      if(y+vy<0)vy=1
      x+=vx;y+=vy
      if(y>=3&&y<=8&&y%2===1&&tiles.delete((y-3)*4+Math.floor(x/4)))vy=-vy
      if(y===29&&vy>0){
        if(Math.abs(px-x)<=2){hits++;vy=-1}
        else{misses++;y=14;x=4+Math.floor(random()*23)}
      }
      if(!tiles.size)return 'Cleared'
      return ''
    },
    metrics(){return {score:24-tiles.size,hits,misses,alignment:Math.abs(px-x)}},
    draw(c){
      c.fillStyle='#101e24';c.fillRect(0,0,384,384)
      for(const p of tiles)block(c,(p%8)*48+2,(3+2*Math.floor(p/8))*12,44,13,['#987afa','#ed7192','#4eb7de'][Math.floor(p/8)])
      block(c,(px-2)*12+1,348,58,12,'#85df72',6)
      block(c,x*12,y*12,12,12,'#ffe473',6)
    }
  }
}
export function courier(seed){
  const random=generator(seed),walls=new Set()
  for(let x=3;x<23;x+=4){
    const gap=Math.floor(random()*20)
    for(let y=1;y<23;y++)if(y<gap||y>gap+2)walls.add(y*24+x)
  }
  let pos=25,parcel=502,dock=22,score=0,dir=0
  function place(){
    let p
    do{p=Math.floor(random()*576)}while(walls.has(p)||[pos,dock,parcel].includes(p))
    return p
  }
  return {
    key(k){dir=({ArrowRight:1,ArrowLeft:-1,ArrowUp:-24,ArrowDown:24})[k]||0},
    step(){
      const n=pos+dir;dir=0
      if(!walls.has(n)&&n>=0&&n<576&&Math.abs(n%24-pos%24)<=1)pos=n
      if(pos===parcel){score++;parcel=place()}
      if(pos===dock)dock=place()
      return ''
    },
    metrics(){return {score,left:+(pos%24<12),upper:+(pos<288)}},
    draw(c){
      c.fillStyle='#102431';c.fillRect(0,0,384,384)
      const tile=(p,color,r)=>block(c,p%24*16+1,Math.floor(p/24)*16+1,14,14,color,r)
      for(const p of walls)tile(p,'#786b9d',2)
      tile(parcel,'#ff9759',2);tile(dock,'#dcf779',7);tile(pos,'#75dcff',4)
    }
  }
}
