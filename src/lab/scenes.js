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

environments.push(
 {title:'Key maze',make:keyMaze,scene:{cols:16,rows:16,colors:{scout:'#7aeaff',key:'#ffca55',exit:'#bafa71',stone:'#455a88'},actor:'scout',walls:['stone'],keys:['Wait',...fourKeys],defaultTarget:'exit'},instructions:['Seek exit','Collect key']},
 {title:'Sky gates',make:skyGates,scene:{cols:24,rows:24,colors:{bird:'#ff8571',sun:'#ffcb4f',moon:'#92eaff',pillar:'#6c69ae'},actor:'bird',walls:['pillar'],keys:['Wait','ArrowUp','ArrowDown'],defaultTarget:'sun'},instructions:['Follow sun','Follow moon']}
)
export function keyMaze(){
 const walls=new Set(),path=[]
 for(let i=0;i<16;i++)for(const p of [i,240+i,i*16,i*16+15])walls.add(p)
 for(const [x,a,b] of [[4,1,10],[8,5,14],[12,1,10],[2,4,7],[6,8,12],[10,4,7]]){
  for(let y=a;y<=b;y++)walls.add(y*16+x)
 }
 for(const p of [34,35,82,98,114,194,210,134,135,182,183,26,27,202,203,109,173,198])walls.add(p)
 let pos=193,dir=0,score=0,key=17,exit=30
 return {key(k){dir=({ArrowRight:1,ArrowLeft:-1,ArrowUp:-16,ArrowDown:16})[k]||0},
  step(){
   if(dir&&!walls.has(pos+dir)){path.push(pos);pos+=dir}
   dir=0
   if(pos===key){score=1;key=225}
   if(pos===exit){score++;return 'Escaped'}
   return ''
  },
  metrics(){return {score}},
  draw(c){
   c.fillStyle='#101d30';c.fillRect(0,0,384,384)
   const tile=(p,col,m,r)=>block(c,p%16*24+m,Math.floor(p/16)*24+m,24-m*2,24-m*2,col,r)
   for(const p of walls){tile(p,'#293856',0,2);tile(p,'#455a88',1,3)}
   for(const p of path.slice(-45))tile(p,'#328ba2',9,3)
   tile(exit,'#bafa71',1,5)
   c.fillStyle='#ffca55';const y=Math.floor(key/16)*24+12
   if(!score){c.beginPath();c.arc(32,y,7,0,Math.PI*2);c.fill();c.fillRect(32,y-2,14,5);c.fillRect(42,y,4,7)}
   else tile(key,'#ffca55',10,2)
   tile(pos,'#7aeaff',2,10)
   for(const x of [8,15])block(c,pos%16*24+x-1,Math.floor(pos/16)*24+6,3,4,'#153443',1)
  }}
}
export function skyGates(){
 let y=6,dir=0,t=0,score=0
 const gates=()=>[0].map(i=>((34-t%40+40)%40)-1).filter(x=>x<24)
 const solid=r=>r<3||r>20||(r>9&&r<14)
 return {key(k){dir=k==='ArrowUp'?-1:k==='ArrowDown'?1:0},
  step(){
   y=Math.max(0,Math.min(23,y+dir));dir=0;t++
   for(const x of gates()){
    if((x===4||x===3)&&solid(y))return 'Collision'
    if(x===2)score++
   }
   return ''
  },
  metrics(){return {score}},
  draw(c){
   const g=c.createLinearGradient(0,0,0,384);g.addColorStop(0,'#223561');g.addColorStop(1,'#513c73');c.fillStyle=g;c.fillRect(0,0,384,384)
   for(let i=0;i<64;i++)block(c,(i*137+384-(t*2)%384)%384,(i*79)%384,2,2,'#ad9ed0',1)
   for(const x of gates())for(let r=0;r<24;r++)if(solid(r)){
    block(c,x*16+1,r*16,30,16,'#6c69ae',2)
    if([2,10,13,21].includes(r))block(c,x*16-2,r*16+1,36,14,'#6c69ae',3)
   }
   const orb=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
   for(const [r,color] of [[6,'#ffcb4f'],[17,'#92eaff']]){
    const h=r*16+8
    for(let x=95;x<330;x+=13)orb(x,h,1.5,r===6?'#bc9052':'#578cbd')
    orb(344,h,13,color)
    if(r===17)orb(351,h-6,8,'#443a71')
    else for(let a=0;a<6.28;a+=Math.PI/4)orb(344+17*Math.cos(a),h+17*Math.sin(a),2,color)
   }
   const h=16*y+8
   orb(72,h,11,'#ff8571');orb(76,h-4,3,'#192839')
   block(c,81,h-1,7,4,'#ffdf91',2);block(c,55,h-4+Math.round(4*Math.sin(t)),13,8,'#ffc7a1',4)
  }}
}
