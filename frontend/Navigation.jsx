import {toast, Menu, NavSection, NavRow, Input, Button} from '@ggary/react'
import React, {useState} from 'react'
import {Icon, Popover} from '@ggary/react'
import {projects, history} from './agent/History'

export const streaming = 'streaming-demo'
export const current = 'Probe timeout'
// Assign each fixture a stable workspace independently of filtering and sort order.
export const saved = projects.flatMap(([day,...titles],group)=>titles.map(title=>({
  day,title,id:title,folder:group<3 ? 0 : group-2
})))
export const reading = 'reading-ru'
saved.splice(1,0,{id:reading, title:'Почему растёт задержка?', folder:0, day:'Today'})
const pendingLabel = 'Needs approval'
export function Status({pending,onClick}) {
  return pending ? <button className="pending" title={pendingLabel} onClick={onClick}>
    <span className="signal"/><span className="status-text">{pendingLabel}</span>
  </button> : null
}

saved.splice(2,0,{id:streaming,title:'Streaming demo',folder:0,day:'Today'})

export function Sidebar({workspace,title,choose,decision,mobile,hide,sessions,createSession,manage,allowFork,onSettings}) {
  const [query,filter]=useState('')
  const [search,showSearch]=useState(false)
  const [more,expand]=useState({})
  const [collapsed,fold]=useState({})
  const folders=window.gektor?[...new Set(sessions.map(s=>s.workspace))].sort((a,b)=>Number(b===workspace)-Number(a===workspace)):[workspace,'D:/Projects/probe-specs','D:/Projects/dashboard']
  function create(){
    filter('');fold({});createSession()
  }
  return <div className="sidebar" data-gg-scroll="">
    <Brand mobile={mobile} onLeave={hide}/>
    <div className="side-controls">
      <div className="side-tools">
        <button className="action new" onClick={create}><Icon name="plus"/>New session</button>
        <Button size="sm" emphasis="minimal" iconOnly title="Search sessions" aria-label="Search sessions" aria-pressed={search} onClick={()=>{showSearch(!search);filter('')}}><Icon name="search"/></Button>
      </div>
      {search && <Input size="sm" autoFocus className="filter" type="search" aria-label="Filter sessions" value={query} onValueChange={filter} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();filter('');showSearch(false)}}} placeholder="Search sessions…"/>}
    </div>
    <nav aria-label="Sessions" className="archive" data-gg-quiet="" data-gg-scroll="" data-gg-edge="">
      {folders.map((path,i)=>{
        const rows=sessions.filter(row=>(window.gektor?row.workspace===path:row.folder===i) && row.title.toLowerCase().includes(query.toLowerCase()))
        if(!rows.length)return null
        // The library is already ordered by last conversation update.
        const visible=query||more[path]?rows:rows.filter((row,i)=>i<5||row.pinned||row.id===title)
        const trimmed=visible.length<rows.length
        const expanded=query?true:!(collapsed[path]??(i!==0))
        const name=path.split(/[\\/]/).filter(Boolean).at(-1)
        return <NavSection label={name} title={path} key={path} count={rows.length} expanded={expanded}
          onExpandedChange={next=>{filter('');fold({...collapsed,[path]:!next})}}
          icon={<Icon name={expanded?'folder-open':'folder'}/>}
          indicator={!expanded && rows.some(r=>r.id===current) && decision==='pending' && <span className="signal" title={pendingLabel}/>}>
          {visible.map(row=><React.Fragment key={row.id}>
            <NavRow label={row.title} current={row.id===title} onSelect={()=>choose(row.id)}
              indicator={row.pinned?<Icon name="pin"/>:row.id===current && decision==='pending' && <span className="signal" role="img" aria-label={pendingLabel} title={pendingLabel}/>}
              actions={manage && <Manage row={row} manage={manage} allowFork={allowFork}/>}/>
          </React.Fragment>)}
          {!query&&(trimmed||more[path])&&<Button size="sm" emphasis="minimal" className="more-sessions" aria-expanded={!!more[path]} onClick={()=>expand({...more,[path]:!more[path]})}>{trimmed?'Show more':'Show less'}</Button>}
        </NavSection>
      })}
      {!sessions.some(s=>s.title.toLowerCase().includes(query.toLowerCase())) && <small>{query?'No matches':'No saved sessions'}</small>}
    </nav>
    <footer>{!window.gektor&&<small>Desktop preview</small>}
      {onSettings&&<Button size="sm" emphasis="minimal" onClick={()=>{hide?.();onSettings()}}><Icon name="settings"/>Settings</Button>}
    </footer>
  </div>
}

function anchors(decision,latest,query,sent){
  const needle=query.trim().toLowerCase()
  function tools(calls){
    return calls.flatMap(c=>{
      const label=c.name || 'read_file'
      const error=c.error?[{id:c.id,time:c.time,label:c.error,group:'Errors',detail:c.output,search:label+' '+c.path}]:[]
      if(!needle)return error
      const output=c.output || ''
      const at=output.toLowerCase().indexOf(needle)
      const excerpt=at<0?'': ' · '+output.slice(Math.max(0,at-20),at+needle.length+45)
      return [...error,{id:c.id,time:c.time,label,detail:c.path+excerpt,group:'Tools'}]
    })
  }
  return history.flatMap((turn,i)=>{
    const {time,question,answer,agent,calls,review}=turn
    const base={time,id:'turn-'+i}
    const items=[{...base,label:agent||question,group:agent?'Agents':'Turns',detail:agent||needle?answer:null,search:question}]
    if(i===5 && needle)items.push({id:'steer-note',time:'13:37',label:'Keep the test local and cap it at 100 workers.',group:'Turns'})
    if(review)items.push({...base,group:'Reviews',label:review.title,detail:review.state,search:review.what})
    return [...items,...tools(calls)]
  }).concat([{id:'request',time:'14:02',group:'Turns',label:'Increase the Singapore timeout',search:'The Singapore probes keep timing out. Give them another five seconds and check the tests.'},
    ...tools(latest),
    ...(needle?[{id:'reply',time:'14:03',group:'Turns',label:'Singapore uses a dedicated client. Raising its timeout from 5 to 10 seconds leaves the other regions unchanged. I’ll run the probe tests after you approve.'}]:[]),
    {id:'review',time:'14:03',group:'Reviews',label:'Review patch',search:'edit_file internal/probe/client.go',detail:decision==='pending'?pendingLabel:decision}, ...sent.map((m,i)=>({id:"sent-"+i,time:m.time,label:m.value,group:"Turns",detail:m.label}))])
}

function Match({text,query}){
  const at=text.toLowerCase().indexOf(query)
  return !query || at<0?text:<>{text.slice(0,at)}<mark>{text.slice(at,at+query.length)}</mark>{text.slice(at+query.length)}</>
}

function excerpt({detail,search},needle){
  if(!needle||detail?.toLowerCase().includes(needle))return detail||search
  const i=search?.toLowerCase().indexOf(needle)??-1
  if(i<0)return detail||search
  return (i>24?'\u2026':'')+search.slice(Math.max(0,i-24),i+needle.length+80)
}

export function ViewMenu({density,setDensity,view,setView}){
  const items=[{type:'submenu',label:'Tool history',value:'tools',items:
    ['Summary','Standard','Detailed'].map((value,i)=>({type:'radio',value,checked:density===value,
      label:['Collapse all','Expand failures','Expand all'][i]}))}]
  if(view)items.push(
    {type:'submenu',label:'Thinking',value:'thinking',items:['Collapsed','Expanded','Hidden'].map((label,i)=>
      ({type:'radio',label,value:String(i),checked:view.details===i}))},
    {type:'separator'},
    {type:'checkbox',label:'System messages',value:'sys',checked:view.sys},
    {type:'checkbox',label:'Message labels',value:'labels',checked:view.labels})
  function select(key){
    if(key==='sys'||key==='labels')setView(v=>({...v,[key]:!v[key]}))
    else if(['0','1','2'].includes(key))setView(v=>({...v,details:Number(key)}))
    else setDensity(key)
  }
  return <Menu placement="bottom-end" label="View" items={items} onSelect={select}
    trigger={props=><Button {...props} aria-label="View" title="View" size="sm" emphasis="minimal" iconOnly><Icon name="eye"/></Button>}/>
}

export function Timeline({decision,jump,calls,compact,sent,events}) {
  const [open,setOpen]=useState(false)
  const destination=React.useRef(null)
  const [filter,setFilter]=useState('All')
  const [query,setQuery]=useState('')
  const needle=query.trim().toLowerCase()
  const source=events??anchors(decision,calls,needle,sent)
  const tabs=['All','Agents','Errors','Reviews'].filter(t=>t==='All'||source.some(e=>e.group===t))
  const active=tabs.includes(filter)?filter:'All'
  const entries=source.filter(e=>(active==='All'||e.group===active) &&
    [e.label,e.detail,e.search].join(' ').toLowerCase().includes(needle))
  return <Popover compact open={open} returnFocus={destination.current?()=>destination.current:undefined} onOpenChange={next=>{destination.current=null;setOpen(next)}} placement="bottom-end" title="Search conversation" closeButton
    trigger={props=><Button {...props} emphasis="minimal" size="sm" iconOnly={compact} aria-label="Search conversation" title="Search conversation"><Icon name="search"/>{!compact && 'Search'}</Button>}>
    <div className="event-map" data-gg-scroll="">
      <Input size="sm" className="filter" value={query} onValueChange={setQuery} placeholder="Search messages and tools…" aria-label="Search thread"/>
      {tabs.length>1&&<div className="event-tabs">{tabs.map(tab=>
        <button key={tab} aria-pressed={tab===active} onClick={()=>setFilter(tab)}>{tab}</button>
      )}</div>}
      <div data-gg-panel-list="" className="events" key={filter+query} data-gg-scroll="" data-gg-edge="">
        {entries.map(item=><button key={item.id+item.group+item.label} onClick={()=>{destination.current=jump(item);setOpen(false)}}>
          <span><Match text={item.label} query={needle}/>{(item.detail||item.search) && <small><Match text={excerpt(item,needle)} query={needle}/></small>}</span>{item.time&&<small>{item.time}</small>}
        </button>)}
        {!entries.length && <small>No events found</small>}
      </div>
    </div>
  </Popover>
}

export function copyActions(row){
  return row?.path?[
    {type:'separator'},
    {value:'copy-id',label:'Copy session ID'},
    {value:'copy-path',label:'Copy session path'}
  ]:[]
}

export function Manage({row,manage,actions,allowFork}){
  async function select(action){
    if(action!=='copy-id'&&action!=='copy-path')return manage({...row,action,deleting:action==='delete'})
    const id=action==='copy-id'
    try{
      await navigator.clipboard.writeText(id?row.path.split(/[\\/]/).at(-1):row.path)
      toast({title:id?'Session ID copied':'Session path copied',duration:1800})
    }catch{
      toast({title:'Could not copy to clipboard',tone:'error'})
    }
  }
  return <Menu label="Session actions" items={actions ?? [
    {value:'rename',label:'Rename'},
    ...(allowFork?[{value:'fork',label:'Fork session'}]:[]),
    {value:'pin',label:row.pinned?'Unpin':'Pin'},
    ...copyActions(row),
    {type:'separator'},
    {value:'delete',label:'Delete',destructive:true}
  ]} onSelect={select}
    trigger={props=><Button {...props} iconOnly size="sm" emphasis="minimal" className="manage" aria-label={'Manage '+row.title} title="Session actions">
      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
        {[3,8,13].map(x=><circle key={x} cx={x} cy="8" r="1.25"/>)}
      </svg>
    </Button>}/>
}

export function EditSession({row,close,save,remove}){
  const dialog=React.useRef(null)
  const [name,rename]=useState(row.name||row.title)
  const confirm=!!row.deleting
  React.useLayoutEffect(()=>{
    const previous=document.activeElement
    const node=dialog.current
    node.showModal()
    return ()=>{
      node.close()
      requestAnimationFrame(()=>{
        const fallback=document.querySelector('dialog[open] .new') || document.querySelector('header .manage')
        ;(previous?.isConnected && previous!==document.body ? previous : fallback)?.focus({preventScroll:true})
      })
    }
  },[])
  return <dialog ref={dialog} className="edit-session" aria-label={confirm?'Delete session':'Rename session'} onCancel={close}>
    <form onSubmit={e=>{e.preventDefault();if(confirm)remove();else if(name.trim())save(name.trim())}}>
      <h2>{confirm?'Delete session?':'Rename session'}</h2>
      {confirm?<p>{window.gektor?'Permanently delete the saved session and its history? ':'Remove from this preview? '}{row.title}</p>:
        <Input aria-label="Session name" value={name} onValueChange={rename} maxLength={window.gektor?60:100}/>}
      <div>
        <Button type="button" size="sm" onClick={close}>Cancel</Button>
        <Button type="submit" destructive={confirm} size="sm" disabled={!confirm&&!name.trim()}>{confirm?'Delete session':'Save'}</Button>
      </div>
    </form>
  </dialog>
}


export function Brand({workflow=false,mobile=false,onLeave,inert}) {
  return <div className="brand" data-gg-compact="" inert={inert}>
    <img src={import.meta.env.BASE_URL+"gektor.png"} alt="" width="30" height="30"/><span>GEKTOR</span>
    <ModeMenu workflow={workflow} onLeave={onLeave}/>
    {mobile && <Button size="sm" emphasis="minimal" iconOnly aria-label="Close sessions" onClick={onLeave}><Icon name="close"/></Button>}
  </div>
}

export function ModeMenu({workflow=false,onLeave}) {
  const name=workflow?'Workflows':'Agent'
  return <Menu placement="bottom-end" label="Mode" items={[
    {type:'radio',value:'agent',label:'Agent',checked:!workflow},
    {type:'radio',value:'workflows',label:window.gektor?'Workflows (preview)':'Workflows',checked:workflow}
  ]} onSelect={value=>{
    if((value==='workflows')===workflow)return
    onLeave?.()
    location.hash=workflow?(window.history.state?.agentHash||'agent'):'workflows'
  }} trigger={props=><Button {...props} className="mode-menu" aria-label={'Mode: '+name} size="sm" emphasis="minimal">{name}<Icon name="chevron-down"/></Button>}/>
}
