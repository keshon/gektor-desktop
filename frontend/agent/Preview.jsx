import {Inspector} from './Inspector'
import React from 'react'
import { trackHorizontalScroll, revealThreadTarget, captureThreadPosition, Thread, Copyable, Approval, Badge, Button, Composer, Diff, Icon, Stack, Thinking, Turn } from '@ggary/react'
import { Dock } from './Dock'
import { Answer } from './Answer'
import { Reading } from './Reading'
import { Past, Tool, history } from './History'
import {saved, reading, streaming, Manage, EditSession, Sidebar, Timeline, Status, current} from '../Navigation'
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
  const [refs,setRefs]=React.useState(['D:/Projects/probe-specs'])
  return <main data-gg-scroll="" hidden={hidden}>
    <Thread label="GEKTOR conversation" onMarkerSelect={jump} markers={[
        ...history.map((item,i)=>({id:'turn-'+i,label:item.time+' · '+item.question,preview:item.answer,kind:item.error?'error':item.review?'review':'message'})),
        {id:'request',label:'14:02 · Singapore probes'},
        {id:'review',kind:'review',label:'14:03 · Review patch'},
        ...sent.map((m,i)=>({id:'sent-'+i,label:m.value.slice(0,100)}))
      ]} jumpTarget={decision==='pending'?'review':undefined} jumpLabel={decision==='pending'?'Review patch':'Latest'}
      composer={<Dock {...{editCurrent,workspace,setWorkspace,refs,setRefs,setSent}} active={decision==='pending'}/>}>
    <article>
      <Stack gap="loose">
        <Past density={density} inspect={inspect} selected={selected}/>
        <div id="request"><Turn from="user" who="You" time="14:02">The Singapore probes keep timing out. Give them another five seconds and check the tests.</Turn></div>
        <Turn who="GEKTOR" time="14:03" duration={8.6}>
          <Stack>
            <div data-gg-trace="">
              <Thinking duration={2.1}>Check whether the Singapore probes share an HTTP client with other regions.</Thinking>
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
                <summary><Icon name="chevron-right"/>{decision==='approved'?'Approved':'Declined'} by you · {file} · +1 −1</summary>
                <Diff path={file} change="modified" before={before} after={before.replace('5 *','10 *')}/>
              </details>}
            </div>
          </Stack>
        </Turn>
      </Stack>
    </article>
    {sent.length>0 && <div className="sent">{sent.map((m,i)=><p key={i} id={"sent-"+i}><small>{m.label}</small> {m.value}</p>)}</div>}
    </Thread>
  </main>
}
function Archive({title}){
  const [draft,setDraft]=React.useState(drafts.get(title)||'')
  return <main data-gg-scroll="">
    <article><Stack gap="loose">
      {!title.startsWith('draft-') && <>
        <Turn from="user" who="You">{title}</Turn>
        <Turn who="GEKTOR">Archived session · Only the opening message is available in this preview.</Turn>
      </>}
    </Stack></article>
    <div className="dock"><div className="draft"><Composer label="Preview draft" placeholder="Draft a follow-up…" value={draft} onValueChange={v=>{drafts.set(title,v);setDraft(v)}}/></div></div>
  </main>
}
import { revealText } from '@ggary/react'

function StreamingDemo(){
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
    <Turn from="user" who="You">Which region should we investigate first?</Turn>
    <Turn who="GEKTOR" streaming={!done&&!paused}>
      <Thinking streaming={thinking&&!paused} duration={thinking?undefined:3.2}>Compare median and p95 request times across three regions.</Thinking>
      {!thinking&&<p className="stream-answer">{answer.slice(0,length).match(/\S+\s*/g)?.map((word,i)=><span key={i}>{word}</span>)}</p>}
    </Turn>
    <div className="stream-demo"><small role="status">Simulation - {done?'Complete':paused?'Paused':thinking?'Thinking':'Generating'}</small>
      {!done&&<Button size="sm" onClick={()=>pause(!paused)}>{paused?'Resume':'Pause'}</Button>}
      <Button size="sm" emphasis="subtle" onClick={()=>{pause(false);setLength(-1)}}>Replay</Button>
    </div>
  </Stack></article></main>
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
  function createSession(){
    const id='draft-'+(++number.current)
    setRows(old=>[{id,title:'New session '+number.current,day:'Today',folder:0},...old])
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
  return <>
    {workflow && <React.Suspense fallback={null}><Workflows/></React.Suspense>}
    <div hidden={workflow}><div className="shell" onKeyDown={e=>{if(open && e.key==='Escape') close()}}>
    <div className="desktop-nav"><Sidebar {...{workspace,title,decision,choose,manage,createSession,sessions:rows}}/></div>
    <dialog className="mobile-nav" ref={sessions} aria-label="Sessions">
      <Sidebar mobile hide={()=>sessions.current.close()} {...{workspace,title,decision,choose,manage,createSession,sessions:rows}}/>
    </dialog>
    {editing && <EditSession row={editing} close={()=>manage(null)} remove={remove}
      save={name=>{setRows(old=>old.map(r=>r.id===editing.id?{...r,title:name}:r));manage(null)}}/>}
    <header>
      <Button size="sm" emphasis="minimal" iconOnly className="mobile-menu" aria-label="Sessions" onClick={()=>sessions.current.showModal()}><Icon name="menu"/></Button>
      <h1>{row.title}</h1><Manage row={row} manage={manage}/>
      {isCurrent && <Status pending={decision==='pending'} onClick={()=>jump({id:'review',group:'Reviews'})}/>}
      <div className="header-actions" ref={actions} data-gg-compact="">
        {isCurrent && back && <Button size="sm" emphasis="minimal" iconOnly aria-label="Back to reading" title="Back to reading" onClick={returnToReading}><Icon name="arrow-left"/></Button>}
        {isCurrent && <Timeline compact={room<(back?170:138)} {...{decision,jump,calls,density,setDensity,sent}}/>}
        {isCurrent && <Button size="sm" emphasis="minimal" iconOnly={room<(back?245:213)} ref={toggle} aria-label="Tool inspector" aria-controls="details" aria-expanded={open}
          title={open ? 'Hide tool inspector' : 'Show tool inspector'} onClick={()=>{origin.current=null; setCall(null); setOpen(!open)}}>
          <Icon name="sidebar"/>{room>=(back?245:213) && 'Inspector'}
        </Button>}
        {!isCurrent && rows.some(r=>r.id===current) && <button className="action" title={rows.find(r=>r.id===current).title} onClick={()=>choose(current)}><Icon name="arrow-left"/>Active session</button>}
      </div>
    </header>
    {rows.some(r=>r.id===reading) && <Reading hidden={title!==reading} editCurrent={(deleting,name)=>manage({...row,deleting,name})}/>}
    {title===streaming && <StreamingDemo/>}
    {!isCurrent && title!==streaming && title!==reading && <Archive key={title} title={title}/>}
    {rows.some(r=>r.id===current) && <Conversation jump={jump} sent={sent} setSent={setSent} editCurrent={(deleting,name)=>manage({...row,deleting,name})} hidden={!isCurrent} density={density} {...{workspace,setWorkspace,decision,decide}} inspect={inspect} selected={open ? call : null}/>}
    {narrow ? (
      <dialog id="details" ref={drawer} aria-label="Tool inspector" data-gg-scroll="" onCancel={close}>
        {inspector}
      </dialog>
    ) : (
      <aside id="details" aria-label="Tool inspector" data-gg-scroll="" hidden={!open}>{open && inspector}</aside>
    )}
  </div></div>
  </>
}
