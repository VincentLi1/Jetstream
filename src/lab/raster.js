// Software renderer for reproducible offline replays. Rounded corners become square.
export function raster(width=384,height=384){
  const pixels=new Uint8ClampedArray(width*height*4)
  const packed=new Uint32Array(pixels.buffer)
  return {width,height,pixels,beginPath(){},roundRect(...a){this.box=a},fill(){this.fillRect(...this.box)},
    fillRect(x,y,w,h){
      const rgb=parseInt(this.fillStyle.slice(1),16)
      const word=0xff000000|((rgb&255)<<16)|(rgb&0xff00)|(rgb>>16)
      for(let row=y;row<y+h;row++)packed.fill(word,row*width+x,row*width+x+w)
    }}
}
