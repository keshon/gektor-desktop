import React from 'react'
import {Icon,Stack,Button,Badge,Copyable} from '@ggary/react'

export function Inspector({close,call,select,locate,calls,findings,title="Latest response"}) {
  const heading=React.useRef(null)
  const selected=React.useRef(null)
  const [previous,remember]=React.useState(null)
  React.useLayoutEffect(()=>{
    if(!call&&selected.current){
      selected.current.focus({preventScroll:true})
      selected.current.scrollIntoView({block:'center'})
      return
    }
    heading.current?.focus({preventScroll:true})
    heading.current?.closest('#details')?.scrollTo(0,0)
  },[call?.id])
  const header=<div className="drawer-title">
    {call?<Button emphasis="minimal" size="sm" onClick={()=>select(null)}><Icon name="arrow-left"/>All calls</Button>:<h2>Tool inspector</h2>}
    <Button size="sm" emphasis="minimal" iconOnly round aria-label="Close inspector" onClick={close}><Icon name="close"/></Button>
  </div>
  if(!call)return <>{header}<section className="recent-calls">
    <h2 ref={heading} tabIndex={-1}>{title} · {calls.length} {calls.length===1?'call':'calls'}</h2>
    {!!findings?.length&&<div className="op-card"><strong>Session findings</strong>
      {findings.map((item,i)=><div key={i}>{item.name} - {item.text}</div>)}
    </div>}
    {!calls.length && <small>No tool calls yet</small>}
    <div data-gg-panel-list="">{calls.map(item=><button key={item.id} ref={item.id===previous?selected:undefined} onClick={()=>{remember(item.id);select(item)}}>
      <strong><Icon name="file"/>{item.path.split("/").pop()}</strong><small>{item.duration!=null?item.duration+' ms':item.name}</small>
      {item.path.includes('/')&&<code>{item.path}</code>}
    </button>)}</div>
  </section></>
  return <>{header}
    <section><Stack><div className="call-title"><h2 tabIndex={-1} ref={heading}>{call.name || 'read_file'}</h2><Badge tone={call.error?'error':call.skipped||call.pending?'neutral':'ok'}>{call.error || (call.skipped?'Skipped after user input':call.finished?'Awaiting result':call.pending?'Running':'Returned')}</Badge></div>
      <code className="call-path">{call.path}</code>
      <small>{[call.time,call.duration!=null && call.duration+' ms'].filter(Boolean).join(' · ')}</small>
      <div className="call-links">
        <Button emphasis="low" size="sm" onClick={()=>locate(call)}>Show in chat</Button>
      </div>
    </Stack></section>
    {call.child&&<section><Stack><h2>Subagent</h2>
      <small>{[call.child.status,call.child.phase,call.child.kind].filter(Boolean).join(' / ')}</small>
      {call.child.preview&&<pre data-gg-scroll="x">{call.child.preview}</pre>}
    </Stack></section>}
    {call.agent && <section><Stack><h2>Subagent · {call.agent}</h2><p>{call.assignment}</p><small>{call.conclusion}</small></Stack></section>}
    <section><Stack><h2>Arguments</h2><pre data-gg-scroll="x">{call.args ?? JSON.stringify(call.name==='shell'?{command:call.path}:{path:call.path},null,2)}</pre></Stack></section>
    <section><Stack><div className="call-title"><h2>Output</h2><Copyable value="Copy" copyValue={call.output}/></div><pre data-gg-scroll="x">{call.output}</pre></Stack></section>
  </>
}
const drafts=new Map()
