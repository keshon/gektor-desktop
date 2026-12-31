import {previewUsage as usage} from './SessionInfo'
import {DisclosureLabel} from './DisclosureLabel'
import React,{useState} from 'react'
import {Panel,Action,Field,Confirm} from './Panel'
import {Memory} from './Memory'
import {Launch} from './Launch'
import {Servers,Jobs,Preferences} from './Connections'
import {Diagnostics,Limits,Spend} from './Diagnostics'
import commands from './commands.json'

export const PreviewContext=React.createContext(null)
const titles={help:'Commands',history:'Saved sessions',settings:'Launch settings',permissions:'Permissions',tools:'Tool preferences',processes:'Managed processes',mcp:'MCP servers',usage:'Usage & limits',spend:'API spend',memory:'Memory',compact:'Compact session',quit:'Close Desktop',retry:'Retry failed turn',activity:'Run activity',model:'Model',context:'Context window',about:'About GEKTOR',run:'Run statistics',status:'Agent status',paste:'Clipboard image'}
export const syntax={mcp:'[action] [id]',new:'[task]',mode:'plan | act','max-steps':'N',steering:'on | off',rename:'[title]',budget:'tokens | off',memory:'[search | save | undo]',history:'[query]',theme:'light | dark',detach:'N',reference:'[dir]'}

export function CommandList({run,reason,entries=commands}){
  const [query,filter]=useState('')
  const visible=entries.filter(([cmd,description])=>(cmd+' '+description).toLowerCase().includes(query.toLowerCase().replace(/^\//,'').split(' ')[0]))
  const execute=cmd=>run(cmd+(query.split(' ')[0].replace(/^\//,'')===cmd.slice(1)?query.slice(query.split(' ')[0].length):''))
  return <>
    <Field label="Find a command" placeholder="Search or type /memory search probe" value={query} set={filter} onKeyDown={e=>{
      if(e.key==='Enter'&&visible.length&&!reason(visible[0][0])){e.preventDefault();execute(visible[0][0])}
    }}/>
    <div>{visible.map(([cmd,desc])=><button type="button" className="op-row" key={cmd} disabled={!!reason(cmd)} onClick={()=>execute(cmd)}>
      <span><code>{cmd} {syntax[cmd.slice(1)]}</code><small>{reason(cmd)||desc}</small></span>
    </button>)}{!visible.length&&<small>No commands found.</small>}</div>
  </>
}

export function SessionSearch({rows,initial,choose,search}){
  const [query,filter]=useState(initial)
  const [hits,setHits]=useState([])
  const [error,warn]=useState('')
  React.useEffect(()=>{
    if(!search||!query)return
    let stale=false;setHits([]);warn("")
    const timer=setTimeout(()=>search(query).then(v=>{if(!stale)setHits(v||[])}).catch(e=>{if(!stale)warn(String(e))}),200)
    return ()=>{stale=true;clearTimeout(timer)}
  },[query])
  const results=rows.filter(r=>[r.title,r.task,r.summary].some(v=>v?.toLowerCase().includes(query.toLowerCase()))||(query&&hits.includes(r.id)))
  return <>
    <Field label="Search saved sessions" value={query} set={filter} onKeyDown={e=>{if(e.key==='Enter'&&results.length)choose(results[0].id)}}/>
    {error&&<small role="alert">{error}</small>}<small>Search conversation titles and archived text. Timeline searches this thread.</small>
    <div>{results.map(r=><button key={r.id} className="op-row" onClick={()=>choose(r.id)}><span>{r.title}<small>{r.task||r.summary||r.day}</small></span>{r.pinned?'Pinned':''}</button>)}
      {!results.length&&<small>No sessions found.</small>}</div>
  </>
}

export function CommandPanel({view,open,close,run,reason,prepare,session,workspace,folders,mode,paste,finish,notice}){
  const {kind,arg}=view
  const {memory:m,profile,stage,events,blocked,running,limits,processes}=session
  const jobs=processes.jobs.filter(j=>j.running).length
  const facts={
    model:{Model:profile.Model,Backend:profile.Provider,Endpoint:profile['Backend URL'],Vision:profile.Vision?'Supported':'Unavailable'},
    context:{Window:profile.Context,'Latest prompt':session.compact?18400:55480,'Cache hits':session.compact?null:45820,Estimate:'Reported tokens · preview'},
    run:{State:stage==='Review'?'Waiting for approval':stage||'Idle',Requests:3,'Tool calls':2,'Last duration':'8.6 s','First token':null,Retries:0},
    activity:{Current:stage||'Idle',Events:events.length},
    status:{Session:session.row.title,Workspace:workspace,Mode:mode,State:stage==='Review'?'Waiting for approval':stage||'Idle','Managed jobs':jobs,'Launch profile':profile.Name},
    about:{Product:'GEKTOR Desktop',Build:'Browser preview',Runtime:'In-memory fixtures',Revision:null}
  }
  if(kind==='settings'||kind==='about')return <Launch about={kind==='about'} {...session.launch} onWorkspace={folders} close={close}/>
  if(facts[kind]||kind==='usage'||kind==='spend')return <Diagnostics stage={stage} kind={kind} facts={facts} events={events} onSelect={open} close={close}
    subtitle={['activity','run'].includes(kind)?session.row.title+' · '+(stage==='Review'?'Waiting for approval':stage||'Idle'):undefined}>
    {kind==='usage'&&<Limits usage={usage} {...limits} apply={session.apply} blocked={blocked}/>}
    {kind==='spend'&&<Spend {...session.spend}/>}

    {['activity','run'].includes(kind)&&!running&&<div className="op-actions">
        <Action primary onClick={()=>{session.simulate();close()}}>Simulate turn</Action>
        <Action emphasis="medium" onClick={()=>{session.setFailure('Probe check timed out after 10 seconds.');open('retry')}}>Simulate failed turn</Action>
    </div>}
  </Diagnostics>
  return <Panel title={titles[kind]} close={close} back={kind==='help'?null:()=>open('help')}>
    {kind==='help'&&<CommandList {...{run,reason}}/>}
    {kind==='history'&&<SessionSearch rows={session.rows} initial={arg} choose={id=>{close();session.choose(id)}}/>}
    {kind==='memory'&&<>
      {running&&<Action onClick={session.stop}>Stop turn to edit memory</Action>}
      <Memory {...m.props} onPrepare={prepare}/>
      <details><DisclosureLabel>Preview conditions</DisclosureLabel><Field label="Memory response" options={['Normal','Reject next save','Stale entry','Read only']} value={m.fault} set={m.simulate}/></details>
    </>}

    {kind==='mcp'&&<Servers {...session.mcp}/>}
    {['tools','permissions'].includes(kind)&&<Preferences kind={kind} {...session.tools}/>}
    {kind==='processes'&&<><Jobs {...processes}/><Action onClick={session.addJob}>Simulate background job</Action></>}
    {kind==='retry'&&<Confirm message={'Last turn failed · '+session.failure} action="Retry turn" cancel={close} accept={()=>{session.setFailure('');session.simulate();finish('Retry started · preview')}}/>}
    {kind==='quit'&&<Confirm message={'Close this window? '+(running?'The active turn will stop. ':'')+jobs+' managed jobs will stop. Unsaved drafts will be lost.'} action="Request close" cancel={close} accept={()=>finish('Window close requested · preview stays open')}/>}
    {kind==='compact'&&<Confirm message="Summarize earlier turns for the next request? The visible transcript stays intact." cancel={close} action="Compact" accept={()=>{session.shrink(true);finish('Context compacted · preview')}}/>}
    {kind==='paste'&&<><small>Paste an image here with Ctrl / Cmd + V, or try a sample. No automatic clipboard access.</small>
      <Action primary onClick={()=>paste(['/latency.svg'])}>Attach sample image</Action>
      <Action onClick={()=>paste([])}>Try empty clipboard</Action></>}
    {notice&&<div role="status">{notice}</div>}
  </Panel>
}
