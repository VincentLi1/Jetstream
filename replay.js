import {environments} from './src/lab/scenes.js'
import {compile,makeController} from './src/lab/core.js'
import {decide,observe} from './src/agent.js'
import {raster} from './src/lab/raster.js'
const runs=[]
for(const env of environments){
  const trials=[env.instructions[0],'idle']
  if(env.title==='Snake')trials.push('legacy','Chase tail','Stay perimeter','Seek food and stay upper')
  if(env.title==='Prism rally')trials.push('Align orb')
  if(env.title==='Courier')trials.push('Seek parcel and stay left')
  for(const instruction of trials)for(const seed of [1,2,3,42,99]){
    const sim=env.make(seed),screen=raster(),controller=makeController(env.scene)
    const plan=['legacy','idle'].includes(instruction)?null:compile(env.scene,instruction)
    const metrics={},times=[]
    let end='',actions=0
    for(let i=0;i<(env.title==='Prism rally'?600:200);i++){
      sim.draw(screen)
      const t=performance.now()
      const key=plan?controller(screen,plan).key:instruction==='legacy'?decide(observe(screen.pixels),'Food'):'Wait'
      times.push(performance.now()-t)
      for(const [k,v] of Object.entries(sim.metrics()))metrics[k]=(metrics[k]||0)+v
      if(!key){end='No safe move';break}
      if(key!=='Wait'){sim.key(key);actions++}
      end=sim.step()
      if(end)break
    }
    times.sort((a,b)=>a-b)
    runs.push({task:env.title,instruction,seed,frames:times.length,actions,end:end||'limit',...sim.metrics(),
      means:Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,v/times.length])),p95:times[Math.ceil(.95*times.length)-1]})
  }
}
console.log(JSON.stringify({node:process.version,runs,peakKiB:process.resourceUsage().maxRSS},null,2))
