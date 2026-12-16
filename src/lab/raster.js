// Software renderer for reproducible offline replays. Rounded corners become square.
export function raster(width=384,height=384){
  const pixels=new Uint8ClampedArray(width*height*4)
  const packed=new Uint32Array(pixels.buffer)
  return {width,height,pixels,beginPath(){this.circle=null},
    createLinearGradient(){return {addColorStop(){}}},
    arc(x,y,r){this.circle=[x,y,r]},roundRect(...a){this.box=a},fill(){
      if(!this.circle)return this.fillRect(...this.box)
      const [cx,cy,r]=this.circle
      for(let y=Math.floor(cy-r);y<cy+r;y++){
        const half=Math.sqrt(Math.max(0,r*r-(y+.5-cy)**2))
        this.fillRect(Math.round(cx-half),y,Math.round(cx+half)-Math.round(cx-half),1)
      }
    },
    fillRect(x,y,w,h){
      const rgb=parseInt(typeof this.fillStyle==='string'?this.fillStyle.slice(1):'223561',16)
      const word=0xff000000|((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
      for(let row=Math.max(0,y);row<Math.min(height,y+h);row++)packed.fill(word,row*width+Math.max(0,x),row*width+Math.min(width,x+w))
    }}
}
