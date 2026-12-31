import React,{useEffect,useState} from 'react'
import {Spinner} from '@ggary/react'
import './activity.css'

const phases={
  Idle:'IDLE',Review:'WAIT','Waiting for you':'WAIT',Starting:'WAIT',Running:'WORK',
  Thinking:'THINK',Reading:'READ','Running tools':'TOOLS',Generating:'STREAM',Writing:'STREAM',
  Retry:'RETRY',Reply:'REPLY',Compacting:'COMPACT',Stopping:'STOP',Failed:'ERROR'
}

export function Activity({stage,completed,total,startedAt,onOpen,waiting=false}){
  const [now,tick]=useState(Date.now)
  useEffect(()=>{
    if(!stage||!startedAt||waiting)return
    tick(Date.now())
    const id=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(id)
  },[startedAt,stage,waiting])
  if(!stage)return null
  const seconds=Math.max(0,Math.floor((now-startedAt)/1000))
  const progress=total>0&&completed!=null
  const phase=waiting?'WAIT':phases[stage]||'WAIT'
  const label=[stage,progress&&completed.toLocaleString('en-US')+' / '+total.toLocaleString('en-US'),startedAt&&!waiting&&seconds+' s'].filter(Boolean).join(' · ')
  return <div className="activity-pill">
    <button type="button" className="activity-open" onClick={onOpen} aria-label={'Activity · '+label} title={label}>
      <span className="activity-wave" aria-hidden="true">{stage==='Idle'||stage==='Failed'?<span className="idle-dot"/>:<Spinner variant="dots" size="sm"/>}</span>
      <span role="status">{phase}</span>
      {progress?<small>{Math.round(completed/total*100)}%</small>:startedAt&&!waiting?<small>{seconds}s</small>:null}
    </button>
  </div>
}
