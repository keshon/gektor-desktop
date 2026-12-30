import {DisclosureLabel} from './DisclosureLabel'
import React,{useEffect,useRef,useState} from 'react'
import {Badge,Button,Icon,Input,Stack} from '@ggary/react'

const {request}=window.gektor||{}
const methods={
  processes:'process.list',permissions:'permission.list',tools:'tools.list',mcp:'tools.list',memory:'memory.list',
  status:'agent.status',profile:'agent.status',model:'agent.status',run:'agent.status',activity:'agent.status',
  about:'agent.status',context:'agent.status',settings:'agent.status'
}
const titles={processes:'Background processes',permissions:'Permission rules',tools:'Tool inventory',mcp:'MCP tools',
  memory:'Memory',status:'Agent status',profile:'Launch profile',model:'Model',run:'Run',activity:'Activity',
  about:'GEKTOR Desktop',context:'Context window',settings:'Launch settings',compact:'Compact session?'}

function processState(p){
  if(!p.Exited)return p.PID?'Running':'Starting'
  if(p.Stopped)return 'Stopped'
  return p.Error?'Failed':'Exited'
}

function Processes({rows,reload}){
  const [detail,select]=useState(null)
  const [confirm,review]=useState(false)
  const [error,warn]=useState('')
  const [pending,lock]=useState(false)
  const proc=detail?.process
  async function inspect(id,stop=false){
    lock(true);warn('')
    try{
      if(stop)await request('process.stop',{id,started:proc.Started,confirm:true})
      select(await request('process.inspect',{id}))
      review(false)
    }catch(e){warn(e.message)}
    finally{lock(false)}
  }
  return <Stack>
    <small>Only processes managed by this GEKTOR launch. Closing Desktop stops them.</small>
    {error && <div role="alert">{error}</div>}
    {!proc?<><div className="operator-actions"><Button size="sm" onClick={reload}>Refresh</Button></div>
      {!rows.length && <p>No managed background processes.</p>}
      {rows.map(p=><button key={p.ID} className="operator-row" disabled={pending} onClick={()=>inspect(p.ID)}>
        <strong>{p.ID} · {processState(p)} · PID {p.PID}</strong>
        <code>{p.Command} {p.Args?.join(' ')}</code>
      </button>)}</>:<>
      <strong>{proc.ID} · {processState(proc)} · PID {proc.PID}</strong>
      <dl>{Object.entries({Command:proc.Command,Arguments:JSON.stringify(proc.Args||[]),Workspace:proc.Directory,
        Session:proc.Session,Started:new Date(proc.Started).toLocaleString(),Exit:proc.Error}).map(([name,value])=>value?
        <React.Fragment key={name}><dt>{name}</dt><dd>{value}</dd></React.Fragment>:null)}</dl>
      <strong>Captured output</strong>
      <pre data-gg-scroll="">{detail.output || 'No output yet'}</pre>
      {confirm && <p>Stop {proc.ID} and its child processes?</p>}
      <div className="operator-actions">
        {confirm?<><Button size="sm" onClick={()=>review(false)}>Cancel</Button>
          <Button size="sm" destructive disabled={pending} onClick={()=>inspect(proc.ID,true)}>Confirm stop</Button></>:
          <><Button size="sm" disabled={pending} onClick={()=>{select(null);reload()}}>All processes</Button>
            <Button size="sm" disabled={pending} onClick={()=>inspect(proc.ID)}>Refresh</Button>
            {!proc.Exited && !!proc.PID && <Button size="sm" destructive disabled={pending} onClick={()=>review(true)}>Stop process</Button>}</>}
      </div>
    </>}
  </Stack>
}

function Rules({rules,settings,setup,busy}){
  const [tool,setTool]=useState('write_file')
  const [resource,setResource]=useState('')
  const [decision,show]=useState('')
  async function check(e){
    e.preventDefault()
    try{show((await request('permission.check',{tool,resource})).decision)}
    catch(err){show(err.message)}
  }
  return <Stack>
    <FileReview {...{settings,setup,busy}}/>
    <small>Last matching rule wins. Unmatched calls are allowed. Plan mode and workspace restrictions still apply.</small>
    <form className="operator-actions" onSubmit={check}>
      <Input size="sm" aria-label="Tool" value={tool} onValueChange={v=>{setTool(v);show('')}}/>
      <Input size="sm" aria-label="Resource" placeholder="Path or command" value={resource} onValueChange={v=>{setResource(v);show('')}}/>
      <Button size="sm" type="submit" disabled={!tool}>Check rule</Button>
    </form>
    {decision && <strong role="status">Policy decision · {decision}</strong>}
    <table><thead><tr><th>Decision</th><th>Tool</th><th>Pattern</th></tr></thead>
      <tbody>{rules.map((r,i)=><tr key={i}><td><Badge tone={r.decision==='deny'?'error':r.decision==='allow'?'ok':'neutral'}>{r.decision}</Badge></td>
        <td>{r.tool}</td><td><code>{r.pattern}</code></td></tr>)}</tbody></table>
  </Stack>
}

export function FileReview({settings,setup,busy}){
  return <div><label className="file-review">
    <input type="checkbox" checked={!!settings.review} disabled={busy} onChange={event=>setup({review:event.target.checked})}/>
    Review file changes</label>
    <small>{busy?'Finish the current run to change settings.':'Ask before writing, patching or moving files. Shell commands use separate rules.'}</small></div>
}

function Catalog({rows,command,initial}){
  const [query,filter]=useState(initial)
  const visible=rows.filter(r=>(command!=='mcp'||/mcp/i.test([r.Group,r.Source,r.ID].join(' '))) &&
    [r.Text,r.Name,r.Description,r.Agent?.join(' '),r.ID].join(' ').toLowerCase().includes(query.toLowerCase()))
  return <Stack>
    <Input size="sm" aria-label="Filter" placeholder="Filter…" value={query} onValueChange={filter}/>
    {!visible.length && <p>No matching entries.</p>}
    {visible.map(r=>command==='memory'?<div key={r.ID} className="operator-row"><small>{r.Scope} · {r.ID}</small><p>{r.Text}</p></div>:
      <details className="operator-row" key={r.ID}><DisclosureLabel>{r.Name} · {r.Loading || r.Group}</DisclosureLabel>
        <p>{r.Description}</p><small>{r.Connection}</small><pre>{r.Agent?.join('\n')}</pre></details>)}
  </Stack>
}

export function Operator({panel,close,settings,setup,busy,launch,usage,stats,progress,error,compact}){
  const dialog=useRef(null)
  const [version,reload]=useState(0)
  const [data,setData]=useState(null)
  const [problem,warn]=useState('')
  const {command,arg}=panel
  useEffect(()=>{
    const node=dialog.current
    node.showModal()
    return ()=>node.close()
  },[])
  useEffect(()=>{
    if(command==='compact')return
    let stale=false
    warn('')
    request(methods[command]).then(value=>{if(!stale)setData(value||[])}).catch(e=>{if(!stale)warn(e.message)})
    return ()=>{stale=true}
  },[command,version,settings])
  const latest=usage.at(-1)
  const status=data && {
    Workspace:data.workspace,Profile:data.profile||'Default',Model:launch.context_limit?launch.model:data.model,
    Backend:data.backend,Transport:data.stream?'Streaming':'Request / response',Mode:data.plan?'Plan':'Act',
    'Context limit':data.context_limit,'Latest prompt':latest?.prompt,'Cached input':latest?.cached,
    'Response limit':data.max_tokens,'Step limit':data.max_steps||'Unlimited',State:progress||stats.state,
    Steps:stats.steps,'Tool calls':stats.calls,'Elapsed':stats.started?((stats.ended||Date.now())-stats.started)/1000+' s':undefined,
    'First token':stats.first?((stats.first-stats.started)/1000)+' s':undefined
  }
  return <dialog className="operator" aria-label={titles[command]} ref={dialog} onCancel={close}>
    <div className="drawer-title"><h2>{titles[command]}</h2><Button size="sm" iconOnly emphasis="minimal" aria-label="Close" onClick={close}><Icon name="close"/></Button></div>
    <div className="operator-body" data-gg-scroll="">
      {problem && <p role="alert">{problem}</p>}
      {error && <p role="alert">{error}</p>}
      {command==='compact'?<Stack><p>Shorten the active context and retain the original messages in the archive?</p>
        <div className="operator-actions"><Button onClick={close}>Cancel</Button><Button disabled={busy} onClick={compact}>Compact</Button></div></Stack>:
        !data?(!problem && 'Loading…'):
        command==='processes'?<Processes rows={data} reload={()=>reload(n=>n+1)}/>:
        command==='permissions'?<Rules key={String(settings.review)} rules={data} {...{settings,setup,busy}}/>:
        ['tools','mcp','memory'].includes(command)?<Catalog rows={data} command={command} initial={arg}/>:
        <dl>{Object.entries(status).map(([name,value])=>value!=null?<React.Fragment key={name}><dt>{name}</dt><dd>{value}</dd></React.Fragment>:null)}</dl>}
    </div>
  </dialog>
}
