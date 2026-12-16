// Generic line protocol. stdin only carries visual calibration and RGBA frames.
import {createInterface} from 'node:readline'
import {makeController,compile} from '../src/lab/core.js'
let controller,plan
for await(const line of createInterface({input:process.stdin})){
  try{
    const packet=JSON.parse(line)
    if(packet.scene){
      controller=makeController(packet.scene)
      plan=compile(packet.scene,packet.instruction)
      console.log('{"ready":true}')
    }else{
      const {width,height,rgba}=packet
      const pixels=new Uint8ClampedArray(Buffer.from(rgba,'base64'))
      const {key,rank,extract}=controller({width,height,pixels},plan)
      console.log(JSON.stringify({key,compute:rank+extract}))
    }
  }catch(error){console.log(JSON.stringify({error:error.message}))}
}
