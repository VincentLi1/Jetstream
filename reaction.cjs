// A black-box run over the visible field. The evaluator owns the page clock.
// Only screenshot bytes and the crop dimensions enter the predictor.
const {chromium}=require('playwright'),{PNG}=require('pngjs'),{writeFileSync,readFileSync}=require('fs')
const {pathToFileURL}=require('url'),{resolve}=require('path')
const mode=process.argv[2]||'reflex',out=process.argv[3]||'reaction-run.json'
const repeats=Number(process.argv[4]||3)
if(!['reflex','learned','mlx','jevos'].includes(mode)||!(repeats>=1&&repeats<=10))throw Error('Invalid configuration')
const named=process.env.NAMED==="1"
const data={mode,named,batches:[],training:mode==='learned'?'Nearest centroid, RGB, nine color examples':null}
const samples=[[[235,56,60],[192,49,14],[252,106,71]],[[72,220,118],[20,187,60],[122,248,97]],[[18,34,49],[12,12,12],[32,45,51]]]
const centers=samples.map(list=>[0,1,2].map(i=>list.reduce((s,x)=>s+x[i],0)/list.length))
function nearest(r,g,b){
 let best=Infinity,winner=-1
 for(let k=0;k<centers.length;k++){
  const d=(centers[k][0]-r)**2+(centers[k][1]-g)**2+(centers[k][2]-b)**2
  if(d<best){winner=k;best=d}
 }
 return winner
}
function predict({width,height,data}){
 let n=0,sx=0,sy=0,r=0,g=0,b=0
 for(let y=3;y<height;y+=5)for(let x=3;x<width;x+=5){
  const i=(y*width+x)*4,R=data[i],G=data[i+1],B=data[i+2]
  if(mode==='learned'?nearest(R,G,B)===1:(mode==='mlx'||mode==='jevos')?Math.max(R,G,B)>155:G>160&&G>R*1.35&&G>B*1.35){
    n++;sx+=x;sy+=y;r+=R;g+=G;b+=B
  }
 }
 if(n<40)return null
 return {x:sx/n,y:sy/n,rgb:[r,g,b].map(v=>Math.round(v/n))}
}
const agent=mode==='jevos'?require('./decision-client.cjs')('jevos',process.env.DECISION_DIR):null
async function run(){
 if(agent)data.warmup=await agent.ask('The door is open.','Is the door closed?')
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  data.chrome=browser.version()
  const page=await browser.newPage({viewport:{width:920,height:770}})
  page.setDefaultTimeout(6000)
  for(let i=0;i<repeats;i++)for(const moving of [false,true]){
    const seed=1021+i
    await page.goto(pathToFileURL(resolve('Probes.html')).href+'?seed='+seed)
    await page.selectOption('#hz','1')
    await page.locator('#move').setChecked(moving)
    const clip=await page.locator('#field').boundingBox()
    const clicks=[],capture=[],compute=[],requests=[]
    let armed=true,last='',end=false
    page.once('download',()=>{})
    await page.click('#start')
    const done=page.waitForFunction(()=>!document.getElementById('export').disabled,null,{timeout:35000}).then(()=>{end=true})
    const begin=performance.now()
    while(!end&&performance.now()-begin<34000){
      const t=performance.now(),png=await page.screenshot({clip,timeout:4000}),u=performance.now()
      const p=predict(PNG.sync.read(png))
      const v=performance.now()
      capture.push(u-t);compute.push(v-u)
      if(!p){armed=true;continue}
      if(mode==='mlx'||agent){
        const current=p.rgb.map(x=>Math.round(x/16)).join()
        if(current===last)continue
        last=current
        let a
        if(agent){
          const [r,g,b]=p.rgb
          const row=await agent.ask(`Object RGB: Red=${r}, Green=${g}, Blue=${b}.`,'Click only if the object is green. Should you click?')
          a={...row,rgb:p.rgb,click:row.yes>0.5}
        }else{
        const url=process.env.REACTION_URL
        const response=await fetch(url,{method:'POST',headers:{Origin:new URL(url).origin},body:JSON.stringify({rgb:p.rgb,named})})
        if(!response.ok)throw Error('Model refused '+response.status)
        a=await response.json()
        }
        requests.push(a)
        if(!a.click){armed=true;continue}
      }
      if(armed&&!end){
        await page.mouse.click(clip.x+p.x,clip.y+p.y)
        clicks.push({x:p.x,y:p.y,t:performance.now()-begin});armed=false
      }
    }
    await done
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')])
    const trial=JSON.parse(readFileSync(await download.path()))
    data.batches.push({seed,moving,trial,clicks,requests,capture,compute})
    writeFileSync(out,JSON.stringify(data))
    console.log(mode,seed,moving,trial.summary)
  }
 }finally{await browser.close()}
}
run().finally(()=>agent?.close()).catch(e=>{console.error(e);process.exitCode=1})
