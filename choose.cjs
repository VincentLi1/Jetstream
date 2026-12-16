// Rank caller-provided alternatives using independent yes/no scores.
// These scores are not a normalized multiclass probability distribution.
module.exports=async function choose(agent,observation,options){
 if(typeof observation!=='string'||!observation.trim()||!Array.isArray(options)||options.length<2||
    options.some(o=>!o||typeof o.question!=='string'||!o.question.trim()||typeof o.id!=='string'||!o.id.trim())||
    new Set(options.map(o=>o.id)).size!==options.length)throw Error('Invalid observation or alternatives')
 const scores=[]
 for(const {question} of options){
  const {yes}=await agent.ask(observation,question)
  if(!Number.isFinite(yes)||yes<0||yes>1)throw Error('Invalid score')
  scores.push(yes)
 }
 const best=Math.max(...scores),index=scores.indexOf(best)
 return {id:scores.lastIndexOf(best)===index?options[index].id:null,scores}
}
