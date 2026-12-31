import React, {useEffect, useRef, useState} from 'react'
import {readHistory,toolEvent,runStats,addUsage,emptyUsage,finishStep} from './events'
import {LiveThread} from './LiveThread'
import {LivePanel} from './LivePanel'
import {InputQueue} from './InputQueue'
import {Button,Toaster} from '@ggary/react'
import {LiveDock} from './LiveDock'

import {Sidebar,EditSession} from '../Navigation'
import './live.css'

const clock=()=>new Date().toTimeString().slice(0,5)
const {request, subscribe} = window.gektor || {}

function append(rows,role,text) {
  const last=rows.at(-1)
  if (last?.role===role && last.streaming)
    return [...rows.slice(0,-1),{...last,text:last.text+text}]
  return [...rows,{role,text,time:clock(),streaming:true}]
}

export function LiveAgent({Workflows}) {
  const [workflow,showWorkflow]=useState(location.hash==='#workflows')
  const [settings,configure]=useState({})
  const [sessions,list]=useState([])
  const [panel,showPanel]=useState(null)
  const [stats,measure]=useState({state:'Idle'})
  const [failed,retry]=useState(null)
  const drafts=useRef(new Map())
  const [queue,queueDrafts]=useState([])
  const [pending,setPending]=useState([])
  const [advance,setAdvance]=useState(false)
  const [editingInput,editInput]=useState(null)
  const inputVersion=useRef(0)
  const submitting=useRef(false)
  const stopping=useRef(false)
  const [files,attach]=useState([])
  const [images,attachImages]=useState([])
  const [view,setView]=useState({labels:true,sys:false,details:0,density:'Standard'})
  const prepare=v=>draft(old=>[old,'Use memory_save to save one concise fact from this conversation. Tell me exactly what you saved. My request: '+v].filter(Boolean).join('\n'))
  const [limit,setLimit]=useState(0)
  const [editing,edit]=useState(null)
  const [id,select]=useState('')
  const [rows,update]=useState([])
  const [text,draft]=useState('')
  const [error,warn]=useState('')
  const [busy,lock]=useState(false)
  const [run,startRun]=useState('')
  const activeSession=useRef(null)
  const forkParent=useRef(null)
  const pendingReview=useRef(null)
  const [gate,ask]=useState(null)
  const [reply,answer]=useState('')
  const [launch,backend]=useState({model:'GEKTOR'})
  const [usage,meter]=useState(emptyUsage)
  const [progress,status]=useState('')
  const [fork,branch]=useState(false)
  const [steer,setSteer]=useState(null)
  const [savingSteer,saveSteer]=useState(false)
  const [revision,renew]=useState(0)
  const {workspace,plan,locked}=settings

  function report(e) {
    const message=e.message || String(e)
    warn(message.endsWith('context canceled')?'Run stopped':message)
  }
  async function refresh() {
    const saved=await request('library')
    list((saved||[]).map(s=>({id:s.session_id,path:s.session_path,pinned:!!s.pinned,title:s.title||s.session_id,workspace:s.workspace,profile:s.launch_profile||'',day:new Date(s.updated).toLocaleDateString()})))
  }
  function sessionState(){
    return {text,images,files,queue,editingInput,limit,usage,failed,stats}
  }
  function reset(next='',messages=[],folder=workspace) {
    const key=id||workspace
    if(key)drafts.current.set(key,{...sessionState(),text:/^\/(new|delete|workspace|history|sessions)(\s|$)/.test(text)?'':text})
    const saved=drafts.current.get(next||folder)
    setAdvance(false);editInput(saved?.editingInput||null);queueDrafts(saved?.queue||[]);attach(saved?.files||[])
    retry(saved?.failed);attachImages(saved?.images||[]);measure(saved?.stats||{state:'Idle'}); setLimit(saved?.limit||0); select(next); update(messages); draft(saved?.text||''); meter(saved?.usage||emptyUsage); branch(false); renew(n=>n+1)
  }
  async function setup(options) {
    lock(true); warn('')
    try {
      const current=await request(options?.reference?'reference':options?.steps!=null?'steps':'settings',options)
      configure(current)
      if (workspace!==current.workspace) { reset("",[],current.workspace); list([]); backend({model:'GEKTOR'}) }
      await refresh()
    } catch(e) { report(e) }
    finally { lock(false) }
  }
  async function activate(row) {
    if(!row || (row.workspace===workspace&&row.profile===(settings.sessionProfile||"")))return
    const next=await request('selectSession',{id:row.id})
    configure(next)
    backend({model:'GEKTOR'})
    reset("",[],next.workspace)
  }
  async function choose(next) {
    if (busy) return
    lock(true); warn('')
    try {
      await activate(sessions.find(s=>s.id===next))
      reset(next,await readHistory(request,next))
    }
    catch(e) { report(e) }
    finally { lock(false) }
  }
  useEffect(()=>{
    setup()
    const route=()=>showWorkflow(location.hash==='#workflows')
    window.addEventListener('hashchange',route)
    const off=subscribe(e=>{
      switch(e.event) {
        case 'run_start': {
          const parent=forkParent.current
          if(parent&&parent.id!==e.session_id){
            drafts.current.set(parent.id,parent.state)
            queueDrafts([]);editInput(null);setLimit(0);meter(emptyUsage)
          }
          forkParent.current=null
          activeSession.current=e.session_id
          startRun(e.run_id);select(e.session_id)
          break
        }
        case 'backend': backend({model:e.model?.split(/[\\/]/).pop() || 'GEKTOR',context_limit:e.context_limit}); break
        case 'outcome':case 'prompt_budget':case 'progress':
          measure(s=>runStats(s,e))
          if(e.phase==='prefill')status('Reading')
          if(e.phase==='checkpoint')status('Compacting')
          if(e.retry_reason)status('Retry')
          break
        case 'finding':case 'local_warning':case 'nudge':case 'context':{
          const finding=e.event==='finding'
          const warning=finding||e.event==='local_warning'
          const name=finding?[e.rule,e.scope].filter(Boolean).join(' / '):warning?'Warning':(e.event==='context'?'Included in request '+e.request:'Queued')+' - '+e.kind
          const text=finding?e.path+(e.line?':'+e.line:'')+' - '+e.summary:e.text
          update(old=>[...old,{role:warning?'warning':'system',name,text,time:clock(),event:e.event}])
          break
        }
        case 'usage':
          meter(old=>addUsage(old,e))
          measure(old=>runStats(old,e))
          break
        case 'reasoning': case 'delta':
          measure(old=>old.first?old:{...old,first:Date.now()})
          status(e.event==='delta'?'Writing':'Thinking')
          update(old=>append(old,e.event==='delta'?'assistant':'reasoning',e.text))
          break
        case 'step':
          measure(s=>runStats(s,e))
          update(old=>finishStep(old,e,clock()))
          if(e.tool_calls?.length) status('Running tools')
          break
        case 'tool_output':case 'tool_finished':case 'tool_result':case 'child':
          update(old=>toolEvent(old,e))
          break
        case 'user_input': update(old=>[...old,{role:'user',text:e.text}]); break
        case 'awaiting_input': showPanel(null); answer(''); ask(e); status('Waiting for you'); location.hash='agent'; break
        case 'input_answered': {
          const review=pendingReview.current
          if(review) update(old=>[...old,review])
          pendingReview.current=null
          ask(null); status('Running'); break
        }
      }
    })
    return ()=>{off();window.removeEventListener('hashchange',route)}
  },[])
  useEffect(()=>{
    if(!workspace)return
    setSteer(null)
    let stale=false
    request('input.steering',{persist:true}).then(r=>{if(!stale)setSteer(r.enabled)}).catch(e=>{if(!stale)report(e)})
    return ()=>{stale=true}
  },[workspace])

  async function toggleSteer(enabled){
    if(savingSteer||!workspace)return
    saveSteer(true)
    try{
      const saved=await request('input.steering',{persist:true,run_id:run,enabled})
      setSteer(saved.enabled)
    }catch(e){report(e)}
    finally{saveSteer(false)}
  }

  // A poll is only needed while a submitted message can be claimed by the agent.
  useEffect(()=>{
    if(!run||!pending.length)return
    const version=inputVersion.current
    const timer=setTimeout(async()=>{
      try{
        const result=await request('input.list',{run_id:run})
        if(inputVersion.current===version)setPending(result.items)
      }catch(e){
        if(inputVersion.current===version){
          setPending([])
          if(!String(e).includes('run is no longer active'))report(e)
        }
      }
    },500)
    return ()=>clearTimeout(timer)
  },[run,pending])

  async function control(method,params={}) {
    warn('')
    if(method==='respond' && gate?.kind!=='ask_user'){
      if(pendingReview.current)return false
      pendingReview.current={role:'review',gate,decision:params.answer==='y'?'approved':'denied'}
    }
    if(method==='cancel')stopping.current=true
    const version=method.startsWith('input.')?++inputVersion.current:0
    try {
      const result=await request(method,{run_id:run,...params})
      if(version&&inputVersion.current===version)setPending(result.items)
      return true
    }
    catch(e) { if(method==='respond')pendingReview.current=null; if(method==='cancel')stopping.current=false; report(e); return false }
  }
  const runNext=queue.length&&!busy&&!run&&!editingInput&&!text.trim()&&!images.length&&!fork&&id
    ?()=>{queueDrafts(queue.slice(1));send({queued:queue[0]})}
    :null
  useEffect(()=>{
    if(!advance||busy)return
    setAdvance(false)
    if(!panel&&!editing&&!workflow&&!stopping.current)runNext?.()
  },[advance,busy])

  async function send({freshTask,again,queued}={}) {
    const task=queued??again?.task??(freshTask ?? (gate?reply:text)).trim()
    if(!task || !workspace) return
    if(run) {
      if(gate && gate.kind!=='ask_user') return
      if(gate) return control('respond',{answer:task})
      if(savingSteer||steer==null)return report(new Error('Wait for the steering preference before sending.'))
      if(submitting.current)return
      submitting.current=true
      try{
        if(!await control('input.steering',{enabled:steer}))return
        if(await control('input.submit',{text:task})){
          draft(old=>old===text?'':old)
          attach(old=>old.filter(token=>!text.includes(token)))
        }
      }finally{submitting.current=false}
      return
    }
    if(busy) return
    activeSession.current=null
    stopping.current=false
    const payload=again||{task,images:freshTask?[]:images,session_id:freshTask?'':id,fork}
    if(payload.fork&&payload.session_id){
      // Commit the split only once the core has created the branch.
      const state=sessionState()
      if(!again)Object.assign(state,{text:'',images:[],files:[]})
      else state.failed=null
      forkParent.current={id:payload.session_id,state}
    }
    measure({started:Date.now(),state:'Running',calls:0,steps:0})
    if(again)update(old=>[...old,{role:'warning',event:'retry',name:'Retrying failed turn',text:again.error,time:clock()}])
    retry(null)
    if(!again){attachImages([]);attach([])}
    if(!id)drafts.current.delete(workspace)
    lock(true); warn(''); if(!again)draft(''); status('Starting'); branch(false)
    if(!again)update(old=>[...old,{role:'user',text:task,time:clock(),images:payload.images}])
    try {
      const {session_id}=payload
      const result=await request(session_id?(payload.fork?'session.fork':'session.resume'):'run',{session_id,task:payload.resume?'':task,images:payload.resume?[]:payload.images})
      measure(old=>({...old,state:'Completed',ended:Date.now()}))
      select(result.session_id)
      setAdvance(true)
      update(old=>{
        const index=old.findLastIndex(r=>!r.event)
        const last=old[index]
        const answer={role:'assistant',text:result.answer,time:last?.time||clock()}
        if(!answer.text) return old
        return last?.role==='assistant'?old.with(index,answer):[...old,answer]
      })
    } catch(e) {
      const stopped=stopping.current||String(e).endsWith('context canceled')
      if(!stopped){
        const saved=activeSession.current
        retry({...(saved?{task,session_id:saved,resume:true}:payload),error:e.message||String(e)})
      }
      measure(old=>({...old,state:stopped?'Stopped':'Failed',ended:Date.now()}))
      if(stopped)report(e)
      update(old=>old.map(r=>r.streaming?{...r,streaming:false}:r))
    } finally {
      forkParent.current=null
      inputVersion.current++;setPending([])
      pendingReview.current=null; ask(null); startRun(''); status('')
      await refresh().catch(report)
      lock(false)
    }
  }

  async function changeSession(row,params) {
    if(busy) return
    lock(true); warn('')
    try {
      await request('session.'+row.action,{session_id:row.id,workspace:row.workspace,...params})
      if(row.action==='delete'){if(row.id===id){await releaseProfile();reset()}drafts.current.delete(row.id)}
      await refresh()
    } catch(e) { report(e) }
    finally { edit(null); lock(false) }
  }
  function manage(row) {
    if(busy) return
    if(row.action==='pin') return changeSession(row,{pinned:!row.pinned})
    edit({...row,deleting:row.action==='delete'})
  }
  const current=sessions.find(s=>s.id===id)
  async function compact(){
    lock(true);warn('')
    try{
      const {before,after}=await request('session.compact',{session_id:id,confirm:true})
      const text=after==null?'Compaction request completed':after<before?'Context reduced from '+before+' to '+after+' messages. Archive retained.':'Context unchanged ('+before+' messages).'
      update(old=>[...old,{role:'notice',event:'compact',name:'Compaction',text,time:clock()}])
      showPanel(null)
      status('')
    }catch(e){report(e)}
    finally{lock(false)}
  }
  async function releaseProfile(){
    if(!settings.sessionProfile)return
    configure(await request('selectSession',{id:''}))
    backend({model:'GEKTOR'})
  }
  async function createSession(task){
    try{
      await releaseProfile()
      reset();warn('')
      if(typeof task==='string' && task)send({freshTask:task})
    }catch(e){report(e)}
  }
  const title=current?.title || rows[0]?.text || 'New session'
  // The first turn can ask for approval before the session reaches the saved index.
  const sidebarSessions=run&&id&&!current?[{id,title,workspace},...sessions]:sessions
  const [details,showDetails]=useState(false)
  const retryTurn=()=>send({again:failed})
  const composer=<LiveDock startedAt={run?stats.started:undefined} help={panel?.command==='help'} retryTurn={retryTurn} reading={stats.reading} {...{queue,queueDrafts,files,attach,images,attachImages,prepare,failed,setView}} details={details} show={showDetails} {...{settings,setup,usage,launch,run,busy,progress,control,gate,reply,answer,text,draft,send,fork,steer,toggleSteer,savingSteer,report,createSession,current,manage,branch,showPanel,limit,setLimit}}/>
  return <>
    <Toaster/>
    {workflow && <React.Suspense fallback="Loading…"><Workflows/><button className="preview-tag" onClick={()=>location.hash='agent'}>Workflow preview · Return to Agent</button></React.Suspense>}
    <div hidden={workflow}><div className="shell live">
      <div className="desktop-nav" inert={busy}><Sidebar pendingSessionId={gate&&gate.kind!=='ask_user'?id:null} onSettings={()=>showPanel({command:'settings'})} workspace={workspace||''} sessions={sidebarSessions} title={id}
        choose={choose} manage={manage} createSession={createSession}/></div>
      {panel && panel.command!=='help' && <LivePanel retryTurn={retryTurn} key={panel.command} changed={()=>backend({model:'GEKTOR'})} folders={()=>{showPanel(null);showDetails(true)}} {...{prepare,showPanel,limit,setLimit,sessions,choose,rows,current,panel,settings,setup,busy,launch,usage,stats,progress,error,failed,compact}} close={()=>showPanel(null)}/>}
      {editing && <EditSession row={editing} close={()=>edit(null)} save={title=>changeSession(editing,{title})}
        remove={()=>changeSession(editing,{confirm:true})}/>}
      <LiveThread view={view} setView={setView} key={revision} {...{rows,title,workspace,composer,gate,control,busy,fork,branch,workflow}}
        current={current} manage={manage} browse={()=>setup({browse:true})}>
        <InputQueue {...{pending,queue,queueDrafts,control,run,editingInput,editInput,runNext,draft}}/>
        {failed&&<div className="turn-error" role="alert">
          <div>{failed.error}</div>
          {!busy&&<Button size="sm" emphasis="minimal" onClick={retryTurn}>Retry failed turn</Button>}
        </div>}
        {error&&<div className="turn-error" role="alert">
          <div>{error}</div>
          <Button size="sm" emphasis="minimal" onClick={()=>warn('')}>Dismiss</Button>
        </div>}
      </LiveThread>
    </div></div>
  </>
}
