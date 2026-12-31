import {usePreviewState} from './previewState'
import {PreviewContext} from './CommandPanel'
const drafts=new Map()
import {Inspector} from './Inspector'
import React from 'react'
import { trackHorizontalScroll, revealThreadTarget, captureThreadPosition, Thread, Copyable, Approval, Badge, Button, Composer, Diff, Icon, Stack, Thinking, Turn } from '@ggary/react'
import { Dock } from './Dock'
import {Answer,UserTurn} from './Answer'
import { Reading } from './Reading'
import { Past, Tool, history } from './History'
import {saved, reading, streaming, Manage, EditSession, Sidebar, ViewMenu, Timeline, Status, current} from '../Navigation'
const file = 'internal/probe/client.go'
const before = `func singaporeClient() *http.Client {
    return &http.Client{
        Timeout: 5 * time.Second,
    }
}`
const calls = [
  {path:file, output:before, duration:84},
  {path:'internal/probe/singapore.go', output:'transport := singaporeClient()', duration:52},
].map((item,i)=>({...item,id:'latest-tool-'+i,time:'14:03',name:'read_file'}))
function Conversation({jump,sent,setSent,editCurrent,hidden,density,inspect,selected,workspace,setWorkspace,decision,decide}) {
  const {display,failure}=React.useContext(PreviewContext)
  const [refs,setRefs]=React.useState(['D:/Projects/probe-specs'])
  return <main data-gg-scroll="" hidden={hidden}>
    <Thread label="GEKTOR conversation" onMarkerSelect={jump} markers={[
        ...history.map((item,i)=>({id:'turn-'+i,label:item.time+' · '+item.question,preview:item.answer,kind:item.error?'error':item.review?'review':'message'})),
        {id:'request',label:'14:02 · Singapore probes'},
        {id:'review',kind:'review',label:'14:03 · Review patch'},
        ...sent.map((m,i)=>({id:'sent-'+i,label:m.value.slice(0,100)}))
      ]} jumpTarget={decision==='pending'?'review':undefined} jumpLabel={decision==='pending'?'Review patch':'Latest'}
      composer={<Dock {...{editCurrent,workspace,setWorkspace,refs,setRefs,setSent}}/>}>
    <article data-labels={display.labels}>
      <Stack gap="loose">
        <Past density={density} inspect={inspect} selected={selected}/>
        <div id="request"><UserTurn who="You" time="14:02">The Singapore probes keep timing out. Give them another five seconds and check the tests.</UserTurn></div>
        <Turn who="GEKTOR" time="14:03" duration={8.6}>
          <Stack>
            <div data-gg-trace="">
              {display.thinking!=='Hidden'&&<Thinking key={display.thinking} defaultOpen={display.thinking==='Expanded'} duration={2.1}>Check whether the Singapore probes share an HTTP client with other regions.</Thinking>}
              <Stack gap="none">
                {calls.map(call=><Tool key={call.path} {...{call,inspect,selected}}/>)}
              </Stack>
            </div>
            <Answer><p id="reply">Singapore uses a dedicated client. Raising its timeout from <strong>5 to 10 seconds</strong> leaves the other regions unchanged. I’ll run the probe tests after you approve.</p></Answer>
            <div id="review">
              {decision==='pending' ? <div data-gg-review="">
              <Diff path={file} change="modified" before={before} after={before.replace('5 *','10 *')}/>
              <Approval state={decision} onDecide={decide} decidedBy="You" title="Apply this patch?" what={'edit_file  ' + file} words={{allow:'Apply patch', deny:'Decline'}}/>
              </div> : <details data-gg-review="">
                <summary><Icon name="chevron-right"/>{decision==='stopped'?'Stopped without approval':decision==='approved'?'Approved by you':'Declined by you'} · {file} · +1 −1</summary>
                <Diff path={file} change="modified" before={before} after={before.replace('5 *','10 *')}/>
              </details>}
            </div>
          </Stack>
        </Turn>
      </Stack>
    </article>
    {display.sys&&<div className="sent"><small>SYS · Workspace {workspace} · Preview only</small></div>}
    {failure&&<div className="sent" role="alert">{failure}</div>}
    {sent.length>0 && <div className="sent">{sent.map((m,i)=><div key={i} id={"sent-"+i}><UserTurn who="You" time={m.time} attachment={<small>{m.label}</small>}>{m.value}</UserTurn></div>)}</div>}
    </Thread>
  </main>
}
function Archive({row,workspace,setWorkspace,editCurrent}){
  const [refs,setRefs]=React.useState([])
  const sent=row.messages||[]
  const setSent=update=>session.updateMessages(row.id,update)
  const session=React.useContext(PreviewContext)
  return <main data-gg-scroll="">
    <Thread label="Saved conversation" composer={<Dock initialDraft={drafts.get(row.id)} saveDraft={v=>drafts.set(row.id,v)}
      {...{workspace,setWorkspace,refs,setRefs,editCurrent,setSent}}/>}>
      <article data-labels={session.display.labels}><Stack gap="loose">
        <UserTurn who="You">{row.task||row.title}</UserTurn>
        <Turn who="GEKTOR">{row.summary||'Archived session · Only the opening message is available in this preview.'}</Turn>
        {sent.map((m,i)=><UserTurn key={i} who="You">{m.value}</UserTurn>)}
      </Stack></article>
    </Thread>
  </main>
}
import { revealText } from '@ggary/react'

function StreamingDemo({workspace,setWorkspace,editCurrent}){
  const [refs,setRefs]=React.useState([])
  const [sent,setSent]=React.useState([])
  const answer='Singapore has the longest tail latency. The median is close to Tokyo and Frankfurt, but the slowest requests take over two seconds. Compare connection time and time to first byte separately before increasing the timeout.'
  const [length,setLength]=React.useState(-1)
  const [paused,pause]=React.useState(false)
  const thinking=length<0,done=length===answer.length
  React.useEffect(()=>{
    if(done||paused)return
    if(!thinking)return revealText(answer.slice(length),prefix=>setLength(length+prefix.length))
    const timer=setTimeout(()=>setLength(0),3200)
    return ()=>clearTimeout(timer)
  },[thinking,done,paused])
  return <main data-gg-scroll=""><article><Stack gap="loose">
    <UserTurn who="You">Which region should we investigate first?</UserTurn>
    <Turn who="GEKTOR">
      <Thinking streaming={thinking&&!paused} duration={thinking?undefined:3.2}>Compare median and p95 request times across three regions.</Thinking>
      {!thinking&&<p className="stream-answer">{answer.slice(0,length).match(/\S+\s*/g)?.map((word,i)=><span key={i}>{word}</span>)}</p>}
    </Turn>
    <div className="stream-demo"><small role="status">Simulation - {done?'Complete':paused?'Paused':thinking?'Thinking':'Generating'}</small>
      {!done&&<Button size="sm" onClick={()=>pause(!paused)}>{paused?'Resume':'Pause'}</Button>}
      <Button size="sm" emphasis="subtle" onClick={()=>{pause(false);setLength(-1)}}>Replay</Button>
    </div>
    {sent.map((m,i)=><UserTurn key={i} who="You">{m.value}</UserTurn>)}
  </Stack></article>
    <div className="dock"><Dock {...{workspace,setWorkspace,refs,setRefs,setSent,editCurrent}}/></div>
  </main>
}
export default function Preview({Workflows}) {
  React.useEffect(() => trackHorizontalScroll(document.getElementById('root'), [
    '[data-gg-scroll="x"]', '[data-gg-attachments]', '[data-scope="data-tree"][data-part="root"]',
    '[data-scope="diff"][data-part="body"]', '[data-scope="code"][data-part="content"]',
    '[data-scope="prose"] table', 'pre'
  ].join(',')), [])
  const [rows,setRows]=React.useState(saved)
  const [workflow,showWorkflow]=React.useState(location.hash==='#workflows')
  React.useEffect(()=>{
    function navigate(){
      showWorkflow(location.hash==='#workflows')
      if(location.hash==='#streaming' && rows.some(r=>r.id===streaming)) choose(streaming)
      if(location.hash==='#reading-ru' && rows.some(r=>r.id===reading)) choose(reading)
    }
    window.addEventListener('hashchange',navigate)
    return ()=>window.removeEventListener('hashchange',navigate)
  },[rows])
  const [sent,setSent]=React.useState([])
  const [workspace,setWorkspace]=React.useState('D:/Projects/lighthouse')
  const [decision,decide]=React.useState('pending')
  const [title,setTitle]=React.useState(()=>location.hash==='#streaming'?streaming:location.hash==='#reading-ru'?reading:current)
  const [density,setDensity]=React.useState('Standard')
  const [back,setBack]=React.useState(null)
  const sessions=React.useRef(null)

  const [editing,setEditing]=React.useState(null)
  function manage(item){
    if(item?.action==='fork'){createSession(item.title+' · fork',item);return}
    if(item?.action==='pin'){
      setRows(old=>old.map(r=>r.id===item.id?{...r,pinned:!r.pinned}:r))
    }else setEditing(item)
  }

  const number=React.useRef(0)
  const row=rows.find(r=>r.id===title)
  React.useEffect(()=>{document.title='GEKTOR · '+(workflow?'Workflows':row.title)
    if(workflow) {
      setOpen(false)
      window.history.replaceState({agentHash:title===reading?'reading-ru':'agent'},'')
    }
  },[workflow,row.title,title])
  function createSession(task,source){
    if(typeof task!=='string')task=''
    const id='draft-'+(++number.current)
    setRows(old=>[{id,title:task.slice(0,60)||'New session '+number.current,task,summary:source?'Forked from '+source.title:task?'Task received · preview':'Ready for your first message.',messages:source?.id===current?sent:source?.messages,day:'Today',folder:0},...old])
    choose(id)
  }
  function remove(){
    const rest=rows.filter(r=>r.id!==editing.id)
    drafts.delete(editing.id)
    setRows(rest)
    if(editing.id===title){
      if(rest.length) choose(rest[0].id)
      else createSession()
    }
    manage(null)
  }
  const isCurrent=title===current
  function jump({id,group}) {
    const turn=document.getElementById(id)
    if(!turn)return
    const main=turn.closest('[data-gg-thread]')
    const anchor=[...main.querySelectorAll('.past,#request,#review,.sent p')].find(el=>el.getBoundingClientRect().bottom>main.getBoundingClientRect().top)
    if(anchor){
      const bottom=main.scrollHeight-main.clientHeight-main.scrollTop<4
      setBack({restore:bottom?()=>{main.scrollTop=main.scrollHeight}:captureThreadPosition(anchor)})
    }
    let target=turn
    if(group==='Agents')target=turn.querySelector('[data-gg-step-group]') || turn
    if(group==='Reviews' && id!=='review')target=turn.querySelector('[data-scope=approval]')||turn
    return revealThreadTarget(target)
  }
  function returnToReading(){
    back.restore?.()
    document.querySelector('[data-gg-thread]')?.focus({preventScroll:true})
    setBack(null)
  }
  function choose(name){
    setBack(null)
    setOpen(false)
    setTitle(name)
    window.history.replaceState(null,'',location.pathname+location.search+(name===reading?'#reading-ru':name===streaming?'#streaming':''))
    sessions.current?.close()
  }
  const [call,setCall] = React.useState(null)
  const origin = React.useRef(null)
  const inspect = React.useCallback((item,button) => {origin.current=button; setCall(item); setOpen(!!item)},[])
  const [open,setOpen] = React.useState(false)
  const [narrow,setNarrow] = React.useState(() => window.innerWidth <= 1220)
  const drawer = React.useRef(null)
  React.useEffect(() => {
    const media = matchMedia('(max-width:1220px)')
    const update = () => { setOpen(false); setNarrow(media.matches) }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  React.useEffect(() => {
    if (narrow && open && !drawer.current.open) drawer.current.showModal()
    else if(!open) drawer.current?.close()
  }, [open,narrow])
  const actions=React.useRef(null)
  const [room,setRoom]=React.useState(0)
  React.useLayoutEffect(()=>{
    const observer=new ResizeObserver(([entry])=>setRoom(entry.contentRect.width))
    observer.observe(actions.current)
    return ()=>observer.disconnect()
  },[])
  const toggle = React.useRef(null)
  function close(){
    setOpen(false)
    drawer.current?.close()
    ;(origin.current ?? toggle.current)?.focus({preventScroll:true})
  }
  function locate(item){
    close()
    requestAnimationFrame(()=>jump({id:item.id}))
  }
  const inspector=<>
    <div className="drawer-title"><h2>Tool inspector</h2><Button size="sm" emphasis="minimal" iconOnly aria-label="Close inspector" onClick={close}><Icon name="close"/></Button></div>
    <Inspector calls={calls} call={call} select={setCall} locate={locate}/>
  </>
  const preview=usePreviewState(workspace,isCurrent&&decision==='pending',decide,title)
  const [settingsRequest,requestSettings]=React.useState(false)
  const onSettings=()=>requestSettings(true)
  const updateMessages=(id,update)=>setRows(old=>old.map(r=>r.id===id?{...r,messages:update(r.messages||[])}:r))
  const shared={...preview,updateMessages,settingsRequest,requestSettings,rows:rows.map(r=>r.id===current?{...r,summary:'Singapore probes · timeout patch review'}:r),row,choose,createSession}
  return <PreviewContext.Provider value={shared}>
    {workflow && <React.Suspense fallback={null}><Workflows/></React.Suspense>}
    <div hidden={workflow}><div className="shell" onKeyDown={e=>{if(open && e.key==='Escape') close()}}>
    <div className="desktop-nav"><Sidebar allowFork onSettings={onSettings} {...{workspace,title,decision,choose,manage,createSession,sessions:rows}}/></div>
    <dialog className="mobile-nav" ref={sessions} aria-label="Sessions">
      <Sidebar allowFork onSettings={onSettings} mobile hide={()=>sessions.current.close()} {...{workspace,title,decision,choose,manage,createSession,sessions:rows}}/>
    </dialog>
    {editing && <EditSession row={editing} close={()=>manage(null)} remove={remove}
      save={name=>{setRows(old=>old.map(r=>r.id===editing.id?{...r,title:name}:r));manage(null)}}/>}
    <header>
      <Button size="sm" emphasis="minimal" iconOnly className="mobile-menu" aria-label="Sessions" onClick={()=>sessions.current.showModal()}><Icon name="menu"/></Button>
      <h1>{row.title}</h1><Manage allowFork row={row} manage={manage}/>
      {isCurrent && <Status pending={decision==='pending'} onClick={()=>jump({id:'review',group:'Reviews'})}/>}
      <div className="header-actions" ref={actions} data-gg-compact="">
        {isCurrent && back && <Button size="sm" emphasis="minimal" iconOnly aria-label="Back to reading" title="Back to reading" onClick={returnToReading}><Icon name="arrow-left"/></Button>}
        {isCurrent && <Timeline compact={room<(back?170:138)} {...{decision,jump,calls,sent}}/>}
        {isCurrent && <ViewMenu {...{density,setDensity}}/>}
        {isCurrent && <Button size="sm" emphasis="minimal" iconOnly={room<(back?245:213)} ref={toggle} aria-label="Tool inspector" aria-controls="details" aria-expanded={open}
          title={open ? 'Hide tool inspector' : 'Show tool inspector'} onClick={()=>{origin.current=null; setCall(null); setOpen(!open)}}>
          <Icon name="sidebar"/>{room>=(back?245:213) && 'Inspector'}
        </Button>}
        {!isCurrent && rows.some(r=>r.id===current) && <button className="action" title={rows.find(r=>r.id===current).title} onClick={()=>choose(current)}><Icon name="arrow-left"/>Active session</button>}
      </div>
    </header>
    {rows.some(r=>r.id===reading) && <Reading workspace={workspace} setWorkspace={setWorkspace} hidden={title!==reading} editCurrent={(deleting,name)=>manage({...row,deleting,name})}/>}
    {title===streaming && <StreamingDemo {...{workspace,setWorkspace}} editCurrent={(deleting,name)=>manage({...row,deleting,name})}/>}
    {!isCurrent && title!==streaming && title!==reading && <Archive key={title} row={row} workspace={workspace} setWorkspace={setWorkspace} editCurrent={(deleting,name)=>manage({...row,deleting,name})}/>}
    {rows.some(r=>r.id===current) && <Conversation jump={jump} sent={sent} setSent={setSent} editCurrent={(deleting,name)=>manage({...row,deleting,name})} hidden={!isCurrent} density={density} {...{workspace,setWorkspace,decision,decide}} inspect={inspect} selected={open ? call : null}/>}
    {narrow ? (
      <dialog id="details" ref={drawer} aria-label="Tool inspector" data-gg-scroll="" onCancel={close}>
        {inspector}
      </dialog>
    ) : (
      <aside id="details" aria-label="Tool inspector" data-gg-scroll="" hidden={!open}>{open && inspector}</aside>
    )}
  </div></div>
  </PreviewContext.Provider>
}
