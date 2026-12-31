import React,{useEffect,useRef,useState} from 'react'
import Markdown from 'markdown-to-jsx'
import {verdict} from './events'
import {Panel} from './Panel'
import {Review} from './Review'
import {Badge,Button,Icon,Stack,StepGroup,Thinking,Thread,Turn,revealThreadTarget,trackHorizontalScroll} from '@ggary/react'
import {Status,ViewMenu,Timeline,Manage,copyActions} from '../Navigation'
import {Inspector} from './Inspector'
import {Tool} from './History'
import {Answer,UserTurn} from './Answer'

function TurnImage({source,index,zoom}){
  const button=useRef(null)
  const [src,set]=useState(typeof source==='string'?source:null)
  useEffect(()=>{
    if(typeof source==='string')return
    const {session_id,attachment}=source
    let stale=false
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      observer.disconnect()
      window.gektor.request('session.image',{session_id,attachment,full:!zoom})
        .then(url=>{if(!stale)set(url)}).catch(()=>{if(!stale)set('')})
    },{rootMargin:'240px'})
    observer.observe(button.current)
    return ()=>{stale=true;observer.disconnect()}
  },[source,zoom])
  const label=source.name||'Image '+(index+1)
  if(src==='')return <small>{label} - image unavailable</small>
  if(!src)return <span ref={button} className="image-loading" role="status">Loading image...</span>
  if(!zoom)return <img className="full-image" src={src} alt={label}/>
  return <button type="button" className="turn-image" onClick={()=>zoom(source)}>
    <img alt={'Open image '+(index+1)} title={label} src={src}/>
  </button>
}

function tool(row,id,running) {
  let args
  try { args=JSON.parse(row.args) } catch {}
  const name=row.name || 'Tool result'
  const path=args?.path || args?.command || args?.question || args?.query || args?.url || row.args || name
  return {id,name,path:String(path),time:row.time,args:args?JSON.stringify(args,null,2):row.args||'',
    output:row.text??row.preview??'',child:row.child,...verdict(row,running)}
}

function conversation(rows,running,view) {
  const turns=[],events=[],calls=[]
  for(const [index,row] of rows.entries()){
    if(!view.sys&&row.role==='system'||view.details===2&&row.role==='reasoning')continue
    const id='message-'+index
    const user=row.role==='user'
    if(user || !turns.length || turns.at(-1).user)
      turns.push({id,user,time:row.time,parts:[]})
    const part={...row,id}
    if(row.role==='tool'){
      part.call=tool(row,id,running)
      calls.push(part.call)
    }
    turns.at(-1).parts.push(part)
    if(row.role==='review'){
      events.push({id,label:row.gate.tool||row.gate.kind,group:'Reviews',detail:row.gate.resource,kind:'review'})
      continue
    }
    const label=row.name || (row.role==='system'?'System message':user?'You':row.role==='reasoning'?'Thinking':'GEKTOR')
    const detail=part.call?.path || row.text || ''
    const issue=part.call?.error||row.role==='warning'
    events.push({id,label,time:row.time,detail:detail.slice(0,100),search:row.text,
      group:issue?'Errors':row.child||row.name?.includes('agent')?'Agents':'Messages',
      kind:issue?'error':'message',preview:detail.slice(0,120)})
  }
  return {turns,events,calls}
}

const markdown = {
  disableParsingRawHTML:true,
  forceBlock:true,
  wrapper:React.Fragment,
  overrides:{
    img:({alt})=><span>{alt}</span>,
    a:({children,href})=><span title={href}>{children}</span>
  }
}
const streamingMarkdown={...markdown,optimizeForStreaming:true}

function Response({view,parts,older,density,selected,inspect}) {
  const blocks=[]
  for (const part of parts) {
    if(part.event){
      blocks.push(<div key={part.id} id={part.id} className="op-card" role={part.role==='warning'?'alert':'status'}>
        <strong>{part.name}</strong> {part.text}
      </div>)
    } else if(part.role==='review'){
      blocks.push(<div key={part.id} id={part.id}><Review gate={part.gate} decision={part.decision}/></div>)
    } else if(part.role==='assistant') {
      blocks.push(<div key={part.id} id={part.id}><Answer><Markdown options={part.streaming?streamingMarkdown:markdown}>{part.text}</Markdown></Answer></div>)
    } else {
      if(!Array.isArray(blocks.at(-1))) blocks.push([])
      blocks.at(-1).push(part)
    }
  }
  return <Stack>{blocks.map((block,i)=>{
    if(!Array.isArray(block)) return block
    const trace=block.map(p=>p.call?
      <Tool key={p.id} call={p.call} inspect={inspect} selected={selected}/>:
      <div id={p.id} key={p.id}> {p.role==='system'?<Thinking words={{thought:'System message'}} defaultOpen>{p.text}</Thinking>:<Thinking key={view.details} defaultOpen={view.details===1} streaming={p.streaming}>{p.text}</Thinking>}</div>)
    const tools=block.filter(p=>p.call)
    if(!older || !tools.length) return <div key={i} data-gg-trace=""><Stack gap="none">{trace}</Stack></div>
    const failed=tools.filter(p=>p.call.error).length
    const skipped=tools.filter(p=>p.call.skipped).length
    const summary=[failed&&failed+' failed',skipped&&skipped+' skipped'].filter(Boolean).join(', ')
    return <StepGroup key={i+density} title="Tool calls" open={density==='Detailed'||(density==='Standard'&&!!failed)}
      status={<><small>{tools.length} {tools.length===1?'call':'calls'}</small><Badge tone={failed?'error':skipped?'neutral':'ok'}>{summary||'Completed'}</Badge></>}>
      {trace}
    </StepGroup>
  })}</Stack>
}

export function LiveThread({view,setView,rows,title,workspace,browse,composer,children,gate,control,busy,current,manage,fork,branch,workflow}) {
  const {density}=view
  const [picture,zoom]=useState(null)
  const [panel,show]=useState(null)
  const [width,resize]=useState(window.innerWidth)
  const narrow=width<=1220
  const drawer=useRef(null),origin=useRef(null),toggle=useRef(null)
  const {turns,events,calls}=conversation(rows,busy,view)
  const selected=calls.find(c=>c.id===panel)
  if(gate) events.push({id:'review',label:gate.kind,group:'Reviews',detail:gate.prompt,kind:'review'})
  useEffect(()=>{
    const size=()=>resize(window.innerWidth)
    window.addEventListener('resize',size)
    const off=trackHorizontalScroll(document.getElementById('root'),'[data-gg-scroll="x"],[data-gg-attachments],pre:not(#details pre),[data-scope="prose"] table')
    return ()=>{window.removeEventListener('resize',size);off?.()}
  },[])
  useEffect(()=>{
    if(narrow && panel && !drawer.current.open) drawer.current.showModal()
    if(!panel) drawer.current?.close()
  },[panel,narrow])
  useEffect(()=>{if(workflow || !rows.length) show(null)},[workflow,rows.length])
  function close(){
    show(null)
    requestAnimationFrame(()=>origin.current?.focus({preventScroll:true}))
  }
  function inspect(call,button){
    origin.current=button
    if(call) show(call.id)
    else close()
  }
  function jump({id}){
    const target=document.getElementById(id)
    if(!target) return
    target.querySelector('[data-scope=thinking][data-part=trigger][aria-expanded=false]')?.click()
    return revealThreadTarget(target)
  }
  const inspector=panel && <Inspector close={close} findings={rows.filter(r=>r.event==='finding')} calls={calls} title="Session" call={selected} select={c=>show(c?.id||'list')} locate={c=>{close();requestAnimationFrame(()=>jump(c))}}/>
  return <>
    <header>
      <h1>{title}</h1>
      <Manage row={current||{title}} actions={[
        ...(current?[
          {value:'rename',label:'Rename',disabled:busy},
          {value:'pin',label:current.pinned?'Unpin':'Pin',disabled:busy},
          {value:'fork',label:fork?'Cancel fork':'Fork session',disabled:busy}]:[]),
        {value:'folder',label:'Switch workspace',disabled:busy},
        ...copyActions(current),
        ...(current?[{type:'separator'},{value:'delete',label:'Delete',destructive:true,disabled:busy}]:[])
      ]} manage={row=>{
        if(busy)return
        if(row.action==='fork')branch(!fork)
        else if(row.action==='folder')browse()
        else manage(row)
      }}/>
      <Status pending={gate && gate.kind!=='ask_user'} onClick={()=>jump({id:'review'})}/>
      <div className="header-actions" data-gg-compact="">
        {events.length>0&&<Timeline {...{events,jump}} compact/>}
        <ViewMenu {...{density,view,setView}} setDensity={density=>setView(v=>({...v,density}))}/>
        {(calls.length>0||rows.some(r=>r.event==='finding'))&&<Button size="sm" emphasis="minimal" iconOnly ref={toggle} aria-label="Tool inspector" aria-controls="details" aria-expanded={!!panel}
          title={panel?'Hide tool inspector':'Show tool inspector'} onClick={()=>{origin.current=toggle.current;show(panel?null:'list')}}>
          <Icon name="sidebar"/>
        </Button>}
      </div>
    </header>
    <main data-gg-scroll="">
      <Thread label="GEKTOR conversation" markers={events} onMarkerSelect={jump} jumpTarget={gate?'review':undefined} jumpLabel={gate?'Review':'Latest'} composer={composer}>
        <article data-labels={view.labels}>{!rows.length?<div className="welcome">
          <img src="./gektor.png" width="56" alt=""/>
          <h2>{workspace?'What shall we work on?':'Choose a workspace'}</h2>
          {workspace?<small>{workspace}</small>:<Button disabled={busy} onClick={browse}>Open folder</Button>}
        </div>:<Stack gap="loose">
          {turns.map((t,i)=>t.user?<div key={t.id} id={t.id}><UserTurn who="You" time={t.time} attachment={t.parts[0].images?.map((src,i)=>
              <TurnImage key={i} source={src} index={i} zoom={zoom}/>) }>{t.parts[0].text}</UserTurn></div>:
            <div className={i<turns.length-1?'past':undefined} key={t.id} aria-busy={!!t.parts.at(-1).streaming}><Turn who="GEKTOR" time={t.time}>
              <Response view={view} parts={t.parts} older={i<turns.length-1} {...{density,selected,inspect}}/>
            </Turn></div>)}
          {gate && <div id="review"><Review gate={gate} control={control}/></div>}
        </Stack>}{children}</article>
      </Thread>
    </main>
    {picture&&<Panel title="Image" close={()=>zoom(null)}><TurnImage source={picture} index={0}/></Panel>}
    {narrow?<dialog id="details" ref={drawer} aria-label="Tool inspector" data-gg-scroll="" onCancel={close}>{inspector}</dialog>:
      <aside id="details" onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented)close()}} aria-label="Tool inspector" data-gg-scroll="" hidden={!panel}>{inspector}</aside>}
  </>
}
