// Locate a single region selected by the caller. No access to the task state.
module.exports=function predict({width,height,data},accept){
 let n=0,sx=0,sy=0,r=0,g=0,b=0
 for(let y=3;y<height;y+=5)for(let x=3;x<width;x+=5){
  const i=(y*width+x)*4,R=data[i],G=data[i+1],B=data[i+2]
  if(accept(R,G,B)){
    n++;sx+=x;sy+=y;r+=R;g+=G;b+=B
  }
 }
 if(n<40)return null
 return {x:sx/n,y:sy/n,rgb:[r,g,b].map(v=>Math.round(v/n))}
}
