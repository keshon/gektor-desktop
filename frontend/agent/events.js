// The stream is a preview. Only tool_result supplies a verdict and final output.
export function toolEvent(rows,e){
  const index=rows.findLastIndex(r=>{
    if(r.role!=='tool')return false
    if(e.event!=='child')return r.call===e.call_id&&!('text' in r)
    if(e.fields.parent_call_id)return r.call===e.fields.parent_call_id
    return (r.worker||r.call)===e.call_id
  })
  if(index<0&&e.event!=='tool_result')return rows
  const row={...(rows[index]||{role:'tool',call:e.call_id})}
  switch(e.event){
    case 'tool_output':row.preview=(row.preview||'')+e.text;break
    case 'tool_finished':row.finished=true;break
    case 'tool_result':
      delete row.preview
      Object.assign(row,{text:e.text,failed:e.failed,status:e.status})
      break
    case 'child':{
      const f=e.fields
      if(f.parent_call_id)row.worker=e.call_id
      const info={...row.child}
      if(e.kind==='status'){
        info.status=f.text
        info.phase=''
      }
      else if(e.kind==='progress')info.phase=f.detail||f.phase
      else if(e.kind==='message'){
        const m=f.message
        info.preview=m.Content||m.ToolCalls?.map(c=>c.Name).join(', ')||m.Role
        info.kind='message'
      }else{
        info.preview=(info.kind===e.kind?info.preview:'')+f.text
        info.kind=e.kind
      }
      row.child=info
      break
    }
  }
  return index<0?[...rows,row]:rows.with(index,row)
}

export function verdict(row,running){
  if(row.status==='skipped_for_input')return {skipped:true}
  if(row.failed||row.status&&row.status!=='success')return {error:row.status?.replaceAll('_',' ')||'Failed'}
  if('text' in row)return {}
  if(!running)return {error:'Stopped'}
  return {pending:true,finished:row.finished}
}

// Processed includes cached tokens. Match the TUI's remaining prefill work.
export function prefill(e){
  if(e.estimated||e.prompt<=0||e.processed<0)return
  const processed=Math.min(e.prompt,e.processed)
  const cached=e.cache_known&&e.cached>=0&&e.cached<=processed?e.cached:undefined
  return {prompt:e.prompt,detail:e.detail,cached,done:processed-(cached??0),total:e.prompt-(cached??0)}
}

// A step replaces streamed previews, including non-streamed reasoning.
export function finishStep(rows,e,time){
  const next=rows.filter(r=>!r.streaming)
  for(const [role,value] of [['reasoning',e.reasoning],['assistant',e.text]]){
    const text=value||rows.filter(r=>r.streaming&&r.role===role).map(r=>r.text).join('')
    if(text)next.push({role,text,time})
  }
  for(const c of e.tool_calls||[]){
    const tool={role:'tool',time,name:c.name,args:typeof c.args==='string'?c.args:JSON.stringify(c.args),call:c.id}
    if(c.input_error)tool.inputError=c.input_error
    next.push(tool)
  }
  return next
}

export const emptyUsage=Object.freeze({input:0,output:0,cached:0,count:0,estimated:false})

export function addUsage(total,event){
  return {
    input:total.input+event.prompt,output:total.output+event.completion,
    cached:total.cached+(event.cached??0),count:total.count+1,
    estimated:total.estimated||!!event.estimated,last:event
  }
}

export function runStats(s,e){
  switch(e.event){
    case 'usage':return {...s,usage:addUsage(s.usage??emptyUsage,e)}
    case 'step':
      return {...s,steps:s.steps+1,calls:s.calls+(e.tool_calls?.length||0)}
    case 'outcome':
      return {...s,outcome:e.outcome,executed:e.tools_executed,files:new Set(e.files?.filter(Boolean)).size,verification:e.verification}
    case 'progress':
      if(e.phase==='request_done')return {...contextStats(s,e),request:e.request,attempt:e.attempt,
        transport:e.transport,http:e.http_status,duration:e.duration_ms,result:e.outcome}
      if(e.retry_reason)return {...s,retry:e.retry_reason,delay:e.retry_delay_ms}
  }
  return contextStats(s,e)
}

export function contextStats(s,e){
  if(e.event==='prompt_budget'){
    if(s.report?.request===e.report.request)return {...s,report:e.report}
    return {...s,report:e.report,reading:null,prefix:null,cache:null}
  }
  if(e.phase==='prefill')return {...s,reading:prefill(e),cache:null}
  if(e.phase==='request_done')return {...s,prefix:e.prompt_prefix,cache:e.cache_known?e.cached:undefined}
  return s
}

// Read one archive page at a time. Continuations keep the same call slots.
export async function readHistory(request,session_id){
  const messages=[]
  const page=(start,count,offset=0)=>request('session.open',{session_id,structured:true,attachments:true,start,count,offset})
  for(let start=1;;){
    const {rows,total}=await page(start,10)
    if(!rows?.length&&start<=total)throw Error('Missing history page')
    for(const row of rows||[]){
      while(row.next_offset){
        const part=(await page(row.id,1,row.next_offset)).rows?.[0]
        if(!part||part.id!==row.id||part.role!==row.role||part.offset!==row.next_offset||
          (part.next_offset&&part.next_offset<=part.offset)||
          part.tool_calls?.length!==row.tool_calls?.length)throw Error('History changed while opening. Reopen this session.')
        row.text+=part.text
        row.reasoning=(row.reasoning||'')+(part.reasoning||'')
        row.tool_calls?.forEach((call,i)=>{
          const more=part.tool_calls[i]
          if(call.id!==more.id||call.name!==more.name)throw Error('Tool call changed while opening history.')
          call.args+=more.args
          call.input_error=(call.input_error||'')+(more.input_error||'')
        })
        row.next_offset=part.next_offset
      }
      if(row.role==='assistant'){
        for(const part of finishStep([],row)){
          if(part.inputError)Object.assign(part,{failed:true,status:'invalid_json',text:part.inputError})
          messages.push(part)
        }
      }else if(row.role==='tool'){
        const tool=row.call_id&&messages.findLast(m=>m.role==='tool'&&m.call===row.call_id&&!('text' in m))
        const result={text:row.text,status:row.status,failed:row.failed??(row.text.startsWith('error:')||row.text.includes('\nerror:'))}
        if(tool)Object.assign(tool,result)
        else messages.push({role:'tool',...result})
      }else if(row.text?.trim()||row.images?.length){
        const message={role:row.role,text:row.text}
        if(row.images?.length)message.images=row.images.map(({id,name})=>({session_id,attachment:id,name}))
        messages.push(message)
      }
    }
    start+=rows?.length||0
    if(start>total)return messages
  }
}
