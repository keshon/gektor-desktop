import {graphZoomAt} from '@ggary/react'
import {useEffect} from 'react'

export const duration=ms=>matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms

// Accumulate wheel input at the target, then ease the camera towards it.
// Scale around the pointer so the graph position under it stays stationary.
export function useCamera(area,api){
  useEffect(()=>{
    if(!api)return
    const surface=area.current.querySelector('.react-flow')
    let frame=0,goal,last=0
    function cancel(){
      cancelAnimationFrame(frame)
      frame=0
      goal=null
    }
    function step(now){
      const from=api.getViewport()
      const k=Math.exp(-Math.max(1,now-last)/47)
      last=now
      const remaining=Math.max(Math.abs(from.x-goal.x),Math.abs(from.y-goal.y),1000*Math.abs(from.zoom-goal.zoom))
      if(remaining<.35){
        api.setViewport(goal)
        frame=0
        goal=null
        return
      }
      api.setViewport({x:goal.x+(from.x-goal.x)*k,y:goal.y+(from.y-goal.y)*k,zoom:goal.zoom+(from.zoom-goal.zoom)*k})
      frame=requestAnimationFrame(step)
    }
    function wheel(event){
      if(!event.deltaY||event.target.closest('.react-flow__minimap,textarea,input,.nowheel'))return
      event.preventDefault()
      event.stopPropagation()
      const box=surface.getBoundingClientRect()
      const x=event.clientX-box.left,y=event.clientY-box.top
      // Keep opposite wheel deltas symmetric, even during easing.
      const base=goal||api.getViewport()

      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?box.height:1)
      const zoom=Math.max(.18,Math.min(2.2,base.zoom*Math.exp(-delta*(event.ctrlKey ? .009 : .0017))))
      goal=graphZoomAt(base,{x,y},zoom)
      if(!duration(1)){
        api.setViewport(goal)
        cancel()
      }else if(!frame){
        last=performance.now()
        frame=requestAnimationFrame(step)
      }
    }
    surface.addEventListener('wheel',wheel,{passive:false,capture:true})
    area.current.addEventListener('pointerdown',cancel,true)
    const container=area.current
    return ()=>{
      cancel()
      surface.removeEventListener('wheel',wheel,true)
      container.removeEventListener('pointerdown',cancel,true)
    }
  },[api,area])
}
