import {Activity} from './Activity'
import React,{useEffect,useRef,useState} from 'react'
import {Attachment,Button,Composer,ComposerSuggestions,ComposerToolbar,Icon,SegmentedControl} from '@ggary/react'
import {InputQueue} from './InputQueue'
import {SessionInfo} from './SessionInfo'

export function LiveDock({reading,queue,queueDrafts,pending,editingInput,editInput,runNext,files,attach,images,attachImages,prepare,failed,setView,details,show,settings,setup,usage,launch,run,busy,error,progress,control,gate,reply,answer,text,draft,send,fork,steer,toggleSteer,savingSteer,report,createSession,current,manage,branch,showPanel,limit,setLimit}) {
  const {workspace='',plan,locked}=settings
  const root=useRef(null)
  const asking=gate?.kind==='ask_user'
  const reviewing=gate && !asking
  const value=asking?reply:text
  const update=asking?answer:draft
  const focus=()=>root.current.querySelector('textarea:not([data-queued])')?.focus()
  useEffect(()=>{
    const field=root.current.querySelector('textarea:not([data-queued])')
    if(!field) return
    function quote(event){
      update(old=>[old,event.detail.split('\n').map(line=>'> '+line).join('\n')+'\n\n'].filter(Boolean).join('\n'))
      field.focus()
    }
    field.addEventListener('quote',quote)
    return ()=>field.removeEventListener('quote',quote)
  },[gate,update,workspace])
  const browse=()=>setup({browse:true})
  const commands=[
    ['/help','Browse commands',()=>showPanel({command:'help',reason:name=>name==='/retry'&&(!failed||busy)?'No failed turn':commands.some(([key])=>key===name)?'':'Unavailable now',execute:cmd=>submit(cmd)})],
    ['/theme','Switch light or dark mode',arg=>{
      if(arg && !['light','dark'].includes(arg))return report(new Error('Use /theme light or /theme dark'))
      const root=document.documentElement
      root.dataset.mode=arg || (root.dataset.mode==='dark'?'light':'dark')
      localStorage.setItem('agent-theme',root.dataset.mode)
    }],
    ...Object.entries({processes:'Inspect and stop background processes',permissions:'Inspect and check permission rules',tools:'Browse available toolsets',mcp:'Manage MCP servers',memory:'Search memory',status:'Inspect this launch',model:'Show model and context limits',context:'Inspect context usage',profile:'Show active profile',activity:'Run activity',run:'Run statistics',about:'About GEKTOR Desktop'}).map(([command,description])=>['/'+command,description,arg=>showPanel({command,arg})]),
    ...['usage','spend','spend-sync'].map(name=>['/'+name,'Usage and limits',()=>showPanel({command:name==='spend-sync'?'spend':name})]),
    ['/quit','Quit Desktop',()=>showPanel({command:'quit'})],
    ['/retry','Retry failed turn',()=>failed&&!busy?send({again:failed}):report(new Error('No failed turn to retry'))],
    ['/paste-image','Paste clipboard image',()=>paste()],
    ['/detach','Remove image by number',n=>Number.isInteger(+n)&&images[n-1]?attachImages(images.filter((_,i)=>i!==+n-1)):report(new Error('Use /detach N'))],
    ['/settings','Workspace and review settings',()=>showPanel({command:'settings'})],
    ['/budget','Token usage warning or off',arg=>{
      if(arg!=='off' && (!/^\d+$/.test(arg)||Number(arg)<1))return report(new Error('Use /budget <tokens> or /budget off'))
      setLimit(Number(arg)||0)
    }],
    ...['details','sys','labels'].map(k=>['/'+k,'Change thread display',()=>setView(v=>({...v,[k]:k==='details'?(v.details+1)%3:!v[k]}))]),
    ['/inspector','Inspect tool calls',()=>document.querySelector('.live button[aria-label="Tool inspector"]').click()],
    ['/latest','Jump to the latest message',()=>{const thread=document.querySelector('.live [data-gg-thread]');thread.scrollTop=thread.scrollHeight}],
    ['/steering','Steering on or off',arg=>toggleSteer(arg==='on')],
    ...(!busy?[
      ...['sessions','history'].map(command=>['/'+command,'Search saved sessions',arg=>showPanel({command,arg})]),
      ['/workflows','Open the workflow preview',()=>location.hash='workflows'],
      ['/new','New session',createSession],
      ['/max-steps','Set the step limit (0 for unlimited)',async arg=>{
        if(!/^\d+$/.test(arg)||!Number.isSafeInteger(Number(arg)))return report(new Error('Use /max-steps N'))
        await setup({steps:Number(arg)})
      }],
      ['/workspace','Switch workspace',browse],
      ['/reference','Manage read-only folders',arg=>arg?setup({reference:true,add:arg.replace(/^"|"$/g,'')}):show(true)],
      ...(!locked?[['/mode','Switch between plan and act',arg=>setup({plan:arg?arg==='plan':!plan})]]:[]),
      ...(current?[
        ['/compact','Compact active context',()=>showPanel({command:'compact'})],
        ['/rename','Rename this session',name=>manage({...current,action:'rename',name})],
        ['/pin',current.pinned?'Unpin session':'Pin session',()=>manage({...current,action:'pin'})],
        ['/delete','Delete this session',()=>manage({...current,action:'delete'})],
        ['/fork','Branch on the next message',()=>branch(true)]
      ]:[])
    ]:[]),
    ...(run?[['/stop','Stop the current run',()=>control('cancel')]]:[])
  ]
  async function paste(file){
    try{
      if(busy||!workspace)throw Error('Choose a workspace and finish the turn before attaching images')
      if(!file){
        const items=await navigator.clipboard.read()
        const item=items.find(i=>i.types.includes('image/png'))
        if(!item)throw Error('Clipboard has no PNG image')
        file=await item.getType('image/png')
      }
      if(!(await window.gektor.request('agent.status')).vision)throw Error('Vision is unavailable for this model')
      if(images.length>=8||images.reduce((n,v)=>n+v.length,0)+file.size*4/3>15*1024*1024)throw Error('Attachment limit reached for this RPC turn')
      const reader=new FileReader()
      reader.onload=()=>attachImages(old=>[...old,reader.result])
      reader.readAsDataURL(file)
    }catch(e){report(e)}
  }
  function submit(input=value){
    const [cmd]=input.trim().split(/\s+/)
    if(!gate && cmd.startsWith('/')){
      const command=commands.find(([name])=>name===cmd)
      const arg=input.trim().slice(cmd.length).trim()
      if(!command)return report(new Error('Unavailable command. Use /help to browse commands.'))
      if(cmd==='/mode' && arg && !['plan','act'].includes(arg))return report(new Error('Use /mode plan or /mode act'))
      if(cmd==='/steering' && !['on','off'].includes(arg))return report(new Error('Use /steering on or /steering off'))
      if(input===value)draft('')
      if(cmd==='/new'&&!workspace){draft(arg);return browse()}
      if(['/budget','/max-steps'].includes(cmd)&&!arg)return showPanel({command:'usage'})
      if(['/detach','/mode'].includes(cmd)&&!arg&&input!==value){
        draft(cmd+' ');return
      }
      if(cmd==='/memory'){
        if(/^save\s+--literal\s+/.test(arg)||arg==='undo'){
          const action=arg==='undo'?'undo':'save'
          window.gektor.request('memory.manage',{action,text:arg.replace(/^save\s+--literal\s+/,''),confirm:true})
            .then(()=>showPanel({command:'memory'})).catch(e=>{draft(old=>old||input);report(e)})
          return
        }
        if(arg==='save'||arg==='save --literal'){draft(input);return report(Error('Enter a memory to save'))}
        if(/^save\s+/.test(arg))return prepare(arg.slice(5).trim())
      }
      command[2](arg)
      return
    }
    if(!workspace)return browse()
    send()
  }
  async function pick(){
    if(!workspace)return browse()
    try{
      const path=await window.gektor.request('pickFile')
      if(!path)return
      const token=/\s/.test(path)?'@"'+path+'"':'@'+path
      attach(old=>[...new Set([...old,token])])
      draft(old=>[old,token].filter(Boolean).join(' ')+' ')
      focus()
    } catch(e){report(e)}
  }
  function enqueue(){
    if(!text.trim())return
    if(text.trimStart().startsWith('/'))return report(Error('Use Enter for commands.'))
    if(queue.length>=64)return report(Error('Next-run queue is full.'))
    queueDrafts(old=>[...old,text.trim()])
    draft('');attach([])
  }
  function queueTab(e){
    if(e.key!=='Tab'||e.defaultPrevented||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||e.nativeEvent.isComposing)return
    if(!run||asking||!text.trim()||text.trimStart().startsWith('/')||e.target!==root.current.querySelector('textarea:not([data-queued])'))return
    e.preventDefault()
    enqueue()
  }
  const [startedAt,start]=useState()
  useEffect(()=>start(run?Date.now():undefined),[run])
  const spent=usage.reduce((total,row)=>total+row.prompt+row.completion,0)
  const attachments=files.filter(token=>!gate && text.includes(token))
  return <div className="draft" ref={root} onKeyDown={queueTab} onPasteCapture={e=>{
    const file=e.clipboardData.files[0]
    if(file?.type==='image/png'){e.preventDefault();paste(file)}
  }}>
    {!!limit && <small role={spent>=limit?'alert':'status'}>{spent>=limit && 'Budget reached - '}{spent.toLocaleString()} / {limit.toLocaleString()} tokens this session</small>}
    {error && <div role="alert">{error}</div>}
    <InputQueue {...{pending,queue,queueDrafts,control,run,editingInput,editInput,runNext,draft}}/>
    <ComposerSuggestions items={gate?[]:commands.map(([value,description])=>({value,description}))}
      labels={{'/':'Commands'}} onValueChange={update} onQueue={run&&!asking?enqueue:undefined}>
      <Composer busy={!!run&&!asking} submitWhileBusy onStop={()=>control('cancel')} value={value} onValueChange={update} onSend={reviewing?enqueue:()=>submit()} maxRows={5} label="Message GEKTOR" bar="edge"
        attachments={attachments.length||images.length?[...images.map((src,i)=><Attachment key={i} preview={src} name={"Image "+(i+1)} removeLabel="Remove image" onRemove={()=>attachImages(images.filter((_,j)=>j!==i))}/>),...attachments.map(token=><Attachment key={token} name={token.slice(1).replaceAll('"','')} removeLabel={'Remove '+token} onRemove={()=>draft(text.replace(token,'').trimStart())}/>)]:undefined}
        placeholder={!workspace?'Open a workspace to start…':reviewing?'Queue a draft while reviewing…':asking?'Your answer…':run?'Enter to clarify, Tab for next run…':fork?'Start a branch from this session…':'Ask GEKTOR…'}/>
    </ComposerSuggestions>
    <ComposerToolbar label="Message tools">
      <Button iconOnly size="sm" emphasis="minimal" disabled={!!gate} aria-label="Attach workspace file" title="Insert workspace file reference" onClick={pick}><Icon name="attachment"/></Button>
      <Button iconOnly size="sm" emphasis="minimal" disabled={!!gate} aria-label="Commands" title="Commands (/)" onClick={()=>submit("/help")}><Icon name="terminal"/></Button>
      <SessionInfo workspace={workspace} change={browse} active={busy} open={details} onOpenChange={show} live={{launch,usage,settings,setup,open:command=>{show(false);showPanel({command})},references:settings.references||[],reference:remove=>setup({reference:true,remove})}}/>
        {run && !asking && text.trim() && <Button className="queue-action" title="Next run (Tab or Ctrl+Enter)" aria-label="Queue" size="sm" emphasis="minimal" onClick={enqueue}><Icon name="list"/><span>Queue</span></Button>}
      <div className="run-controls">
        {busy&&<Activity stage={progress||'Loading...'} completed={progress==='Reading'?reading?.done:undefined} total={reading?.total}
        waiting={!!gate} startedAt={startedAt} onOpen={()=>showPanel({command:'activity'})}/>}
        <SegmentedControl size="sm" label="Action mode" disabled={locked||busy} value={plan?'plan':'act'}
          onValueChange={v=>{if(!locked&&!busy)setup({plan:v==='plan'})}} items={[{value:'plan',label:'Plan'},{value:'act',label:'Act'}]}/>
        <button className="steer" disabled={!workspace||savingSteer} aria-pressed={steer} onClick={()=>toggleSteer(!steer)} title="Steering can skip unstarted tools. It never grants permission."><span/>Steer</button>
      </div>
    </ComposerToolbar>
  </div>
}
