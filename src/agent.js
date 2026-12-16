// Worker input is RGBA pixels, a validated objective and an opaque request id.
// The visual calibration is specific to the 16 x 16 benchmark.
export const goals=['Food','Tail','Perimeter','Upper']
const examples=[
 'play normally normal resume maximize score collect food eat apples',
 'chase follow tail own track end',
 'patrol outside edge edges perimeter outer border wall walls',
 'stay upper half top north above middle'
]
function words(s){return new Set(s.toLowerCase().match(/[a-z]+/g)??[])}
const labels=examples.map(words)
export function classify(text){
  const query=words(text.slice(0,160))
  const scores=labels.map(label=>[...query].filter(w=>label.has(w)).length/Math.sqrt(query.size*label.size||1))
  const best=Math.max(...scores)
  if(!best||scores.filter(x=>x>0).length!==1||/\b(no|not|never|avoid|don't|instead)\b/i.test(text)) throw Error('Choose one supported objective')
  return goals[scores.indexOf(best)]
}
export const arrows=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft']
const x=p=>p%16, y=p=>p>>4
const distance=(p,q)=>Math.abs(x(p)-x(q))+Math.abs(y(p)-y(q))
const edge=p=>Math.min(x(p),15-x(p),y(p),15-y(p))
function neighbors(p){return [p-16,p+1,p+16,p-1].map(q=>q>=0&&q<256&&distance(p,q)===1?q:-1)}
export function observe(pixels){
  if(pixels.length!==384*384*4) throw Error('Invalid crop')
  const occupied=new Set()
  let head,food,tail
  for(let p=0;p<256;p++){
    const i=4*((y(p)*24+12)*384+x(p)*24+12)
    const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]]
    if(r>220&&g<160) food=p
    if(g>160&&b<200){
      occupied.add(p)
      if(r>180) head=p
      if(b>140) tail=p
    }
  }
  if([head,food,tail].includes(undefined)) throw Error('Unrecognized board')
  return {head,food,tail,occupied}
}
export function decide({head,food,tail,occupied},goal){
  if(!goals.includes(goal)) throw Error('Unknown policy')
  const target=goal==='Tail'?tail:food
  let key=null,best=Infinity
  for(const [i,p] of neighbors(head).entries()){
    if(p<0||occupied.has(p)) continue
    // Search the currently visible free space. Avoid small pockets.
    const queue=[p],seen=new Set(queue)
    let steps=300
    for(let j=0;j<queue.length;j++){
      const q=queue[j]
      if(q===target) steps=j
      for(const n of neighbors(q)){
        if(n<0||seen.has(n)||occupied.has(n)) continue
        queue.push(n);seen.add(n)
      }
    }
    let cost=distance(p,target)+steps/50+(queue.length<occupied.size?500:0)
    if(goal==='Perimeter') cost+=50*edge(p)
    if(goal==='Upper') cost+=50*Math.max(0,y(p)-7)
    if(cost<best){best=cost;key=arrows[i]}
  }
  return key
}
