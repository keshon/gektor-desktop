import React,{useState} from 'react'
import {Action} from './Panel'

export function InputQueue({pending,queue,queueDrafts,control,run,editingInput:edit,editInput,runNext,draft}){
  const [saving,lock]=useState(false)
  if(edit){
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
      <textarea data-queued="" autoFocus aria-label="Queued message" disabled={saving} value={edit.text}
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
  return <>
    {pending.length>0&&<div className="queued" data-gg-scroll="x">This run
      {pending.map(item=><button key={item.id} disabled={item.received} title={item.text}
        onClick={()=>editInput({run,id:item.id,text:item.text})}>{item.received?'Received - ':''}{item.text}</button>)}
    </div>}
    {queue.length>0&&<div className="queued" data-gg-scroll="x">Next runs
      {queue.map((text,id)=><button key={id} title={text} onClick={()=>editInput({id,text})}>{text}</button>)}
      {!run&&<button disabled={!runNext} onClick={runNext}>Run next</button>}
    </div>}
  </>
}
