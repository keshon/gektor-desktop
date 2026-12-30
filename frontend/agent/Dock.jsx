import React, {useState,useRef} from 'react'
import {Attachment, Button, Composer, Icon, ComposerToolbar, ComposerSuggestions, SegmentedControl} from '@ggary/react'
import {SessionInfo} from './SessionInfo'
import commands from './commands.json'
import {paths} from './History'

const items=[
  ...commands.map(([value,description])=>({value,description})),
  ...paths.map(path=>({value:'@'+path,description:path.endsWith('.png')?'Image':'File',insert:path.includes(' ')?'@"'+path+'"':undefined}))
]

export function Dock({editCurrent,active,workspace,setWorkspace,refs,setRefs,setSent}) {
  const [text,setText]=useState('')
  const mentions=[...text.matchAll(/(?:^|\s)@(?:"([^"]+)"|(\S+))/g)]
  const files=paths.filter(path=>mentions.some(match=>(match[1]??match[2])===path))
  const [steer,setSteer]=useState(true)
  const [queue,setQueue]=useState([])
  const [notice,setNotice]=useState('')
  const [settings,setSettings]=useState(false)
  const [mode,setMode]=useState('act')
  const root=useRef(null)
  const focus=()=>root.current.querySelector('textarea').focus()
  React.useEffect(()=>{
    const field=root.current.querySelector('textarea')
    function quote(event){
      setText(old=>[old,event.detail.split('\n').map(line=>'> '+line).join('\n')+'\n\n'].filter(Boolean).join('\n'))
      field.focus()
    }
    field.addEventListener('quote',quote)
    return ()=>field.removeEventListener('quote',quote)
  },[])
  const fromCommand=useRef(false)
  const showSession=()=>{fromCommand.current=true;setSettings(true)}
  const changeSession=next=>{
    if(next) fromCommand.current=false
    setSettings(next)
  }
  const update=value=>{setText(value);setNotice('')}
  const insert=prefix=>{update(text+(text && !/\s$/.test(text)?' ':'')+prefix);focus()}
  function grant(path){
    if(active) return 'Wait for this turn to finish before adding a folder.'
    if(!/^(?:[a-z]:[\\/]|\/|\\\\)/i.test(path)) return 'Enter an absolute folder path.'
    setRefs(old=>[...new Set([...old,path])])
    return ''
  }
  function enqueue(value){
    setQueue(old=>[...old,value])
    update('')
    focus()
  }
  function send(){
    const value=text.trim()
    if(!value) return
    if(value.startsWith('/')){
      const [cmd,...args]=value.split(/\s+/)
      const arg=args.join(' ')
      if(cmd==='/rename'||cmd==='/delete') editCurrent(cmd==='/delete',arg)
      else if(cmd==='/steering' && ['on','off'].includes(arg)) setSteer(arg==='on')
      else if(cmd==='/mode' && ['plan','act'].includes(arg)) setMode(arg)
      else if(cmd==='/reference' && arg){
        const err=grant(arg)
        if(err) return setNotice(err)
        showSession()
      } else if(['/usage','/context','/reference','/model'].includes(cmd)) showSession()
      else if(cmd==='/help') return update('/')
      else return setNotice('Command preview only. Nothing was executed.')
    } else {
      setSent(old=>[...old,{value,time:new Date().toTimeString().slice(0,5),label:active?(steer?'Steer pending':'After current batch'):'Draft sent · preview'}])
      requestAnimationFrame(()=>{const el=root.current?.closest('[data-gg-thread]');if(el)el.scrollTop=el.scrollHeight})
    }
    update('')
  }
  return <div className="draft" ref={root}>
      {queue.length>0 && <div className="queued" data-gg-scroll="x">Queued · {queue.length} {queue.map((v,i)=><button key={i} title="Return to draft" onClick={()=>{update([text,v].filter(Boolean).join(' '));setQueue(queue.filter((_,j)=>i!==j));focus()}}>{v} <Icon name="arrow-left"/></button>)}</div>}
      {notice && <small role="status">{notice}</small>}
      <ComposerSuggestions items={items} labels={{'/':'Commands','@':'Workspace files'}} onValueChange={update}
        onQueue={active?enqueue:undefined}>
      <Composer attachments={files.length ? files.map(path=><Attachment key={path} name={path}
        preview={path==='reports/latency.png'?'/latency.svg':undefined} removeLabel={'Remove '+path}
        onRemove={()=>{update(text.replace(/(^|\s)@(?:"([^"]+)"|(\S+))/g,(token,space,a,b)=>(a??b)===path?space:token).trimStart());focus()}}/>) : undefined} value={text} onValueChange={update} onSend={send} maxRows={5} label="Message GEKTOR" placeholder={active?'Clarify this run…':'Ask GEKTOR…'} bar="edge"/>
      </ComposerSuggestions>
      <ComposerToolbar label="Message tools">
        <Button iconOnly size="sm" emphasis="minimal" aria-label="Attach workspace file" title="Attach file (@)" onClick={()=>insert('@')}><Icon name="attachment"/></Button>
        <Button iconOnly size="sm" emphasis="minimal" aria-label="Commands" title="Commands (/)" onClick={()=>{if(!text)insert('/');else setNotice('Start a new message with / to browse commands.')}}><Icon name="terminal"/></Button>
        <SessionInfo workspace={workspace} change={setWorkspace} refs={refs} grant={grant} active={active} open={settings} onOpenChange={changeSession} returnFocus={fromCommand.current ? ()=>root.current?.querySelector('textarea') : undefined}/>
        <div className="run-controls">
          {active && text.trim() && !text.trimStart().startsWith('/') && <Button className="queue-action" aria-label="Queue" size="sm" emphasis="minimal" title="Queue for later (Ctrl / Cmd + Enter)" disabled={!text.trim() || text.trimStart().startsWith('/')} onClick={()=>enqueue(text)}><Icon name="list"/><span>Queue</span></Button>}
          <SegmentedControl size="sm" label="Action mode" value={mode} onValueChange={setMode} items={[{value:'plan',label:'Plan'},{value:'act',label:'Act'}]}/>
        <button className="steer" aria-pressed={steer} onClick={()=>setSteer(!steer)} title="Steering can skip unstarted tools. It never grants permission."><span/>Steer</button></div>
      </ComposerToolbar>
    </div>
}
