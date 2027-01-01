// Sample only consecutive frames while moving. Never change the user's preset.
export function qualityHint(notify){
 let start=null,last=null,frames=0,slowWindows=0,shown=false
 function reset(){
  start=last=null
  frames=slowWindows=0
 }
 function sample(t){
  if(shown)return
  if(last!==null&&t-last>1000)reset()
  last=t
  if(start===null){start=t;return}
  frames++
  const elapsed=t-start
  if(elapsed<2000)return
  slowWindows=frames*1000/elapsed<18?slowWindows+1:0
  start=t;frames=0
  if(slowWindows>=2){
   shown=true
   notify()
  }
 }
 return {sample,reset}
}
