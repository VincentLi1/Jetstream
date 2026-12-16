let decide, scene, previous
onmessage=({data})=>{
  try{
    if(data.scene){
      scene=validateScene(data.scene)
      previous=undefined
      return
    }
    const {id,pixels,width,height,plan,old}=data
    const t=performance.now(),view=observeGrid(scene,pixels,width,height),u=performance.now()
    const key=rankMoves(scene,validatePlan(scene,plan),view,previous)[0]?.key??null
    const end=performance.now()
    const before=old?(rankMoves(scene,validatePlan(scene,old),view,previous)[0]?.key??null):undefined
    previous=view.centers
    postMessage({id,key,before,extract:u-t,rank:end-u})
  }catch(e){postMessage({id:data.id,error:e.message})}
}
