export class Runtime{
  constructor(options,keys,validate=null){this.validate=validate||((g)=>{if(!this.options.includes(g))throw Error("Invalid objective");return g});this.options=[...options];this.keys=[...keys];this.version=0;this.stop()}
  stop(){this.running=false;this.request=(this.request||0)+1;this.pending=null;this.ready=null;this.version++}
  start(goal){this.stop();this.running=true;this.activate(goal)}
  activate(goal){
    goal=this.validate(goal)
    this.policy=Object.freeze({version:++this.version,goal})
  }
  async update(compile){
    if(!this.running)return
    const id=++this.request
    this.pending=id;this.ready=null
    try{
      let goal=await compile()
      if(this.pending!==id)return
      goal=this.validate(goal)
      this.ready=goal
    }catch(e){if(this.pending===id){this.pending=null;throw e}}
  }
  boundary(){
    if(this.running&&this.ready){this.activate(this.ready);this.ready=null;this.pending=null}
  }
  accept(ticket,key,now,emit){
    if(!this.running||ticket.version!==this.version||ticket.used||!(ticket.at<=now&&now<ticket.deadline)||!this.keys.includes(key))return false
    ticket.used=true;emit(key);return true
  }
}
