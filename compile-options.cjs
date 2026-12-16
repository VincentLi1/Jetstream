// Slow path. Identify which entries from a supplied vocabulary were requested.
// Only validated IDs and questions survive into the fast loop.
module.exports=async function compile(agent,instruction,vocabulary,question){
 if(typeof instruction!=='string'||!instruction.trim()||instruction.length>240||
    !Array.isArray(vocabulary)||vocabulary.length<2||vocabulary.length>24||
    vocabulary.some(s=>typeof s!=='string'||!/^[-a-z A-Z0-9]{1,32}$/.test(s))||
    new Set(vocabulary).size!==vocabulary.length)throw Error('Invalid task')
 const start=performance.now(),options=[],scores=[]
 for(const id of vocabulary){
  const {yes}=await agent.ask(instruction,'Is "'+id+'" one of the allowed answers listed in the instruction?')
  if(!Number.isFinite(yes)||yes<0||yes>1)throw Error('Invalid score')
  scores.push({id,yes})
  if(yes>.5)options.push({id,question:question(id)})
 }
 return {options,scores,ms:performance.now()-start}
}
