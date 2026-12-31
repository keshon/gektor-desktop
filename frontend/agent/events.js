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
    next.push({role:'tool',time,name:c.name,args:typeof c.args==='string'?c.args:JSON.stringify(c.args),call:c.id})
  }
  return next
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
