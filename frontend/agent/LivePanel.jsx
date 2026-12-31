import React,{useEffect,useState} from 'react'
import {Panel,Action,Confirm,Field,Facts} from './Panel'
import {Memory} from './Memory'
import {Diagnostics,Elapsed,Limits,Spend} from './Diagnostics'
import {CommandList,SessionSearch} from './CommandPanel'
import {Jobs,Servers} from './Connections'
import {LiveLaunch} from './LiveLaunch'
import {Rules,Catalog} from './Operator'

const {request}=window.gektor||{}
async function inspectProcess(job){
  const {process,output}=await request('process.inspect',{id:job.id})
  if(process.Started!==job.started)throw Error('Process changed. Refresh the list.')
  return output
}

function LiveServers({arg}){
  const [rows,set]=useState(null),[pending,lock]=useState(''),[error,warn]=useState('')
  async function manage(q){
    lock(q.id||q.server?.id||'MCP');warn('')
    try{
      const data=await request('mcp.manage',{...q,confirm:!!q.action})
      set((data||[]).map(s=>({...s,name:s.id,command:s.command?.length?JSON.stringify(s.command):undefined,tools:s.tool_names||[]})))
      return true
    }catch(e){warn(e.message||String(e));return false}
    finally{lock('')}
  }
  useEffect(()=>{manage({})},[])
  if(!rows)return <small>{error||'Loading servers...'}</small>
  const [action,id,extra]=arg.split(/\s+/)
  const server=rows.find(s=>s.id===id)
  const simple=['','list','add','import','import-json'].includes(action)
  if(extra||(simple?id:!['details','edit','delete','enable','disable','connect','reconnect','disconnect'].includes(action)))
    return <small role="alert">Use /mcp list, add, import, import-json or details, edit, delete, enable, disable, connect, reconnect, disconnect followed by a server ID.</small>
  if(!simple&&!server)return <small role="alert">Unknown server. Use /mcp list to check IDs.</small>
  return <Servers {...{action,server,manage,rows,pending,error}} connect={s=>manage({action:'connect',id:s.id})}/>
}

function ApiSpend({busy}){
  const [data,set]=useState(null),[error,warn]=useState(''),[pending,lock]=useState(false)
  async function load(v){
    lock(true);warn('')
    try{
      if(v)await request('spend.manage',{confirm:true,mode:v.mode,amount:String(v.amount),starting:v.starting})
      set(await request('spend.manage'))
    }catch(e){warn(e.message||String(e))}
    finally{lock(false)}
  }
  useEffect(()=>{if(!busy)load()},[busy])
  return <>{error&&<small role="alert">{error}</small>}{busy?<small>Finish the current run first.</small>:data&&<Spend key={JSON.stringify(data)} value={{live:true,busy:pending,start:'',...data}} onChange={load} onSync={()=>load()} blocked={busy}/>}</>
}

function Programs({busy}){
  const [data,set]=useState(null),[name,pick]=useState(''),[value,edit]=useState({})
  const [error,warn]=useState(''),[pending,lock]=useState(false)
  async function load(confirm=false){
    lock(true);warn('')
    try{
      const data=await request('tools.preferences',{confirm,name,setting:value})
      set(data)
      const id=name||data.names[0]
      pick(id);edit(data.values?.[id]||{})
    }catch(e){warn(e.message||String(e))}
    finally{lock(false)}
  }
  useEffect(()=>{if(!busy)load()},[busy])
  return <details><summary>Media executables</summary>
    {busy&&<small>Finish the current run first.</small>}
    {error&&<small role="alert">{error}</small>}
    {data&&<><Field label="Application" options={data.names} value={name} set={id=>{pick(id);edit(data.values?.[id]||{})}}/>
      <Field label="Executable path" value={value.path||''} set={path=>edit({...value,path})}/>
      <label><input type="checkbox" checked={!!value.disabled} onChange={e=>edit({...value,disabled:e.target.checked})}/> Disabled</label>
      <small>Shared by Agent and Workflow. Blank uses PATH.</small>
      <Action disabled={busy||pending} onClick={()=>load(true)}>Save and restart</Action></>}
  </details>
}

function FactsEditor({arg,busy,settings,prepare}){
  const [query,setQuery]=useState(arg)
  const [data,set]=useState({entries:[]})
  const [error,warn]=useState('')
  const [pending,lock]=useState(false)
  const [notice,note]=useState('')
  async function change(kind,item,text){
    lock(true);warn('');note('')
    try{
      const action=({'Save literal':'save',Edit:'edit',Delete:'delete',Undo:'undo',Refresh:''})[kind]
      const next=await request('memory.manage',{action,text,id:item?.id,revision:item?.revision,confirm:!!action})
      set(next)
      if(action)note('Memory updated.')
      return true
    }catch(e){warn(e.message||String(e));return false}
    finally{lock(false)}
  }
  useEffect(()=>{change('Refresh')},[])
  return <Memory entries={(data.entries||[]).map(e=>({id:e.ID,text:e.Text,scope:e.Scope==='user'?'Global':'Workspace',path:e.ProjectPath||undefined,revision:e.Revision}))}
    {...{query,setQuery,error,notice}} limit={data.limit} busy={pending} canEdit={!busy&&!settings.plan&&!!data.limit}
    canUndo={data.canUndo} onChange={change} onPrepare={prepare}/>
}

export function LivePanel(props){
  const {panel,close,settings,setup,busy,launch,usage,stats,progress,error,showPanel,limit,setLimit,sessions,choose,rows,current}=props
  const {command:k,arg=''}=panel
  const [data,set]=useState(null)
  const [problem,warn]=useState('')
  const [version,refresh]=useState(0)
  const diagnostics=['activity','run','status','about','context','model','usage','spend'].includes(k)
  useEffect(()=>{
    let stale=false
    async function read(){
      if(k==='permissions')return request('permission.list')
      if(k==='tools')return request('tools.list')
      if(k==='processes'){
        const jobs=await request('process.list')
        return (jobs||[]).map(p=>({
          id:p.ID,name:p.Command||p.ID,started:p.Started,running:!p.Exited&&!!p.PID,
          status:p.Exited?(p.Stopped?'Stopped':p.Error?'Failed':'Exited'):p.PID?'Running':'Starting'
        }))
      }
      if(['status','model','context','usage'].includes(k))return request('agent.status')
    }
    warn('')
    read().then(v=>{if(!stale)set(v)}).catch(e=>{if(!stale)warn(e.message||String(e))})
    return ()=>{stale=true}
  },[k,settings,version])
  const alerts=(problem||error)&&<div role="alert">{problem||error}</div>
  if(diagnostics){
    const turn=usage.slice(stats.usageStart??usage.length)
    const last=turn.at(-1)
    const {report,reading,prefix}=stats
    const prompt=report?.backend_prompt_tokens??reading?.prompt??(!report?last?.prompt:undefined)
    const cached=stats.cache??report?.cached_tokens??reading?.cached??(!report?last?.cached:undefined)
    const facts={
      run:{Steps:stats.steps,Calls:stats.calls,'Tools executed':stats.executed,Files:stats.files,
        'First token (ms)':stats.first&&stats.first-stats.started,
        'Duration (ms)':stats.ended?stats.ended-stats.started:stats.started&&<Elapsed started={stats.started}/>,
        [turn.some(u=>u.estimated)?'Estimated tokens':'Tokens']:turn.length?turn.reduce((n,u)=>n+u.prompt+u.completion,0):undefined},
      model:{Model:launch.context_limit?launch.model:data?.model,Backend:data?.backend,Profile:data?.profile||'Default',
        Transport:stats.transport,Streaming:data?.stream?.toString(),Vision:data?.vision_known?data.vision?.toString():undefined,
        Window:launch.context_limit||data?.context_limit,'Response limit':data?.max_tokens},
      context:{Window:launch.context_limit||data?.context_limit,[report?.backend_estimated||!report&&!reading&&last?.estimated?'Estimated prompt':'Prompt']:prompt,Cached:cached,
        ...(reading?{'Prefill at last update':reading.done+' / '+reading.total}:{}),'Response limit':prefix?.max_output_tokens||data?.max_tokens},
      status:{Session:current?.id,Profile:data?.profile||'Default','Step limit':data?.max_steps===0?'Unlimited':data?.max_steps,Workspace:settings.workspace,Mode:settings.plan?'Plan':'Act',State:progress||stats.state},
      about:{Application:'GEKTOR Desktop',Transport:'stdio RPC','Frontend bundle':new URL(import.meta.url).pathname.split('/').pop()}
    }
    const totals=usage.reduce((s,u)=>({input:s.input+u.prompt,output:s.output+u.completion,cached:s.cached+u.cached}),{input:0,output:0,cached:0})
    return <Diagnostics kind={k} facts={facts} events={k==='activity'?rows.map(r=>(r.time||'')+' \u00b7 '+(r.name||r.role)):[]} stage={progress} onSelect={command=>showPanel({command})} close={close} subtitle={progress||stats.state}>
      {alerts}
      {k==='run'&&<Facts rows={{Result:stats.outcome||stats.state,Verification:stats.verification||undefined}}/>}
      {['activity','run'].includes(k)&&<>
        {stats.request>0&&<Facts rows={{'Last request':stats.request,Attempt:stats.attempt,HTTP:stats.http||undefined,
          'Request (ms)':stats.duration,Outcome:stats.result}}/>}
        {stats.retry&&<Facts rows={{'Last automatic retry':stats.retry,'Delay (ms)':stats.delay}}/>}
        {props.failed&&<>{props.failed.error!==error&&<small>{props.failed.error}</small>}<Action disabled={busy} onClick={()=>{close();props.retryTurn()}}>Retry failed turn</Action></>}
      </>}
      {k==='context'&&<>
        {reading?.detail&&<small>{reading.detail}</small>}
        {prefix?.previous_request>0&&<div className="diag-section"><strong>Compared with request {prefix.previous_request}</strong>
          <Facts rows={{System:prefix.system_changed?'Changed':'Unchanged',Tools:prefix.tools_changed?'Changed':'Unchanged',
            'First changed message':prefix.first_changed_message||'None'}}/></div>}
        {report&&<div className="diag-section"><strong>Estimated prompt - {report.estimated_tokens} tokens</strong>
          <Facts rows={Object.fromEntries((report.sections||[]).map(s=>[s.name.replaceAll('_',' '),s.estimated_tokens]))}/>
          <small>{report.method}</small>
          {!!report.tools?.length&&<details><summary>Tool estimates</summary><Facts rows={Object.fromEntries(report.tools.map(t=>[t.name,t.estimated_tokens]))}/></details>}
          {report.notes?.map(note=><small key={note}>{note}</small>)}
        </div>}
        {rows.map((r,i)=>['compact','nudge','context'].includes(r.event)&&<details key={i}><summary>{r.name}</summary>{r.text}</details>)}
      </>}
      {k==='usage'&&data&&<Limits usage={totals} budget={limit} steps={data.max_steps} blocked={busy} apply={v=>v.steps!=null?setup(v):setLimit(v.budget)}/>}
      {k==='spend'&&<ApiSpend busy={busy}/>}
    </Diagnostics>
  }
  const titles={compact:'Compact session',permissions:'Permission rules',tools:'Tool inventory',mcp:'MCP servers',help:'Commands',history:'History',sessions:'Sessions',memory:'Memory',processes:'Background processes',quit:'Quit GEKTOR Desktop'}
  if(k==='profile'||k==='settings')return <LiveLaunch {...props}/>

  return <Panel close={close} title={titles[k]}>
    {alerts}
    {k==='compact'&&<Confirm message="Compact context and retain the original messages in the archive?" action="Compact" cancel={close} accept={props.compact}/>}
    {k==='permissions'&&data&&<Rules key={String(settings.review)} rules={data} {...{settings,setup,busy}}/>}
    {k==='tools'&&data&&<><Programs busy={busy}/><Catalog rows={data} initial={arg}/></>}
    {k==='mcp'&&(busy?<small>Finish the active turn before managing servers.</small>:<LiveServers arg={arg}/>)}{k==='help'&&<CommandList entries={panel.entries} run={cmd=>{close();panel.execute(cmd)}} reason={panel.reason}/>}
    {['sessions','history'].includes(k)&&<SessionSearch rows={sessions} initial={arg} choose={id=>{close();choose(id)}} search={query=>request('search',{query})}/>}
    {k==='memory'&&<FactsEditor {...{arg,busy,settings}} prepare={v=>{close();props.prepare(v)}}/>}
    {k==='quit'&&<Confirm message="Close Desktop and stop active work and managed processes?" action="Quit" cancel={close} accept={()=>request('quit').catch(e=>warn(String(e)))}/>}
    {k==='processes'&&<><Action onClick={()=>refresh(v=>v+1)}>Refresh</Action>{data&&<Jobs jobs={data} inspect={inspectProcess} stop={async id=>{
      try{await request('process.stop',{id,started:data.find(p=>p.id===id).started,confirm:true});refresh(v=>v+1)}
      catch(e){warn(String(e))}
    }}/> }</>}
  </Panel>
}
