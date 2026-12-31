import React,{useState} from 'react'
import {Turn,Button,Icon} from '@ggary/react'
import {Action} from './Panel'

export function InputQueue({pending,queue,queueDrafts,control,run,editingInput:edit,editInput,runNext,draft}){
  const [saving,lock]=useState(false)
  function editor(){
    const live=!!edit.run
    const item=live&&edit.run===run&&pending.find(p=>p.id===edit.id)
    const stale=live&&(!item||item.received)
    async function apply(remove){
      if(live){
        lock(true)
        const ok=await control(remove?'input.remove':'input.edit',{id:edit.id,text:edit.text})
        lock(false)
        if(!ok)return
      }else{
        queueDrafts(old=>remove?old.filter((_,i)=>i!==edit.id):old.with(edit.id,edit.text.trim()))
      }
      editInput(null)
    }
    function restore(){
      draft(old=>[old,edit.text].filter(Boolean).join('\n'))
      if(!live)queueDrafts(old=>old.filter((_,i)=>i!==edit.id))
      editInput(null)
    }
    return <div className="queue-edit">
      <textarea autoFocus aria-label="Queued message" disabled={saving} value={edit.text}
        onChange={e=>editInput({...edit,text:e.target.value})} onKeyDown={e=>{if(e.key==='Escape'&&!saving)editInput(null)}}/>
      <div className="op-actions">
        {stale&&<small>Already received or run ended.</small>}
        {!stale&&<Action disabled={saving} onClick={()=>apply(true)}>Remove</Action>}
        {(!live||stale)&&<Action onClick={restore}>Return to draft</Action>}
        <Action disabled={saving} onClick={()=>editInput(null)}>Cancel</Action>
        {!stale&&<Action primary disabled={saving||!edit.text.trim()||(!live&&edit.text.trimStart().startsWith('/'))} onClick={()=>apply(false)}>Save</Action>}
      </div>
    </div>
  }
  function message(item,label){
    const live=!!item.run
    if(edit&&edit.run===item.run&&edit.id===item.id)return <React.Fragment key="editing">{editor()}</React.Fragment>
    return <div key={(live?'input':'task')+item.id} className="pending-turn">
      <Turn from="user" who="You" time={label}>
        <div className="raw">{item.text}</div>
        {!edit&&<div className="pending-actions">
          <Button size="sm" emphasis="minimal" onClick={()=>editInput(item)}><Icon name="edit"/>Edit</Button>
          <Button size="sm" emphasis="minimal" onClick={()=>live?control('input.remove',{id:item.id}):queueDrafts(old=>old.filter((_,i)=>i!==item.id))}><Icon name="trash"/>Remove</Button>
          {!live&&!run&&!item.id&&<Button size="sm" disabled={!runNext} onClick={runNext}>Run next</Button>}
        </div>}
      </Turn>
    </div>
  }
  return <>
    {edit?.run&&(edit.run!==run||!pending.some(p=>!p.received&&p.id===edit.id))&&editor()}
    {pending.filter(p=>!p.received).map(p=>message({...p,run},'Pending input'))}
    {queue.map((text,id)=>message({text,id},'Queued '+(id+1)))}
  </>
}
