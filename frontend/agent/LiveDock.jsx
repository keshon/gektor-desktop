import catalog from './commands.json'
import {memoryText} from './memoryText'
import {CommandList} from './CommandPanel'
import {Panel} from './Panel'
import {Activity} from './Activity'
import React,{useEffect,useRef,useState} from 'react'
import {Attachment,Button,Composer,ComposerSuggestions,ComposerToolbar,Icon,SegmentedControl} from '@ggary/react'
import {InputQueue} from './InputQueue'
import {SessionInfo} from './SessionInfo'

export function LiveDock({help,retryTurn,reading,queue,queueDrafts,pending,editingInput,editInput,runNext,files,attach,images,attachImages,prepare,failed,setView,details,show,settings,setup,usage,launch,run,busy,error,progress,control,gate,reply,answer,text,draft,send,fork,steer,toggleSteer,savingSteer,report,createSession,current,manage,branch,showPanel,limit,setLimit}) {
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
  const entries=[...catalog,
    ['/inspector','Inspect tool calls'],['/workspace','Switch workspace'],
    ['/pin',current?.pinned?'Unpin session':'Pin session'],['/fork','Branch on the next message']
  ]
  const commands=new Map([
    ['/help',()=>showPanel({command:'help'})],
    ['/theme',arg=>{
      if(arg && !['light','dark'].includes(arg))return report(new Error('Use /theme light or /theme dark'))
      const root=document.documentElement
      root.dataset.mode=arg || (root.dataset.mode==='dark'?'light':'dark')
      localStorage.setItem('agent-theme',root.dataset.mode)
    }],
    ...['processes','permissions','tools','mcp','memory','status','model','context','profile','activity','run','about']
      .map(command=>['/'+command,arg=>showPanel({command,arg})]),
    ...['usage','spend','spend-sync'].map(name=>['/'+name,()=>showPanel({command:name==='spend-sync'?'spend':name})]),
    ['/quit',()=>showPanel({command:'quit'})],
    ['/retry',()=>failed&&!busy?retryTurn():report(new Error('No failed turn to retry'))],
    ['/paste-image',()=>paste()],
    ['/detach',n=>Number.isInteger(+n)&&images[n-1]?attachImages(images.filter((_,i)=>i!==+n-1)):report(new Error('Use /detach N'))],
    ['/settings',()=>showPanel({command:'settings'})],
    ['/budget',arg=>{
      if(arg!=='off' && (!/^\d+$/.test(arg)||Number(arg)<1))return report(new Error('Use /budget <tokens> or /budget off'))
      setLimit(Number(arg)||0)
    }],
    ...['details','sys','labels'].map(k=>['/'+k,()=>setView(v=>({...v,[k]:k==='details'?(v.details+1)%3:!v[k]}))]),
    ['/inspector',()=>document.querySelector('.live button[aria-label="Tool inspector"]').click()],
    ['/latest',()=>{const thread=document.querySelector('.live [data-gg-thread]');thread.scrollTop=thread.scrollHeight}],
    ['/steering',arg=>toggleSteer(arg==='on')],
    ...(!busy?[
      ...['sessions','history'].map(command=>['/'+command,arg=>showPanel({command,arg})]),
      ['/workflows',()=>location.hash='workflows'],
      ['/new',createSession],
      ['/max-steps',async arg=>{
        if(!/^\d+$/.test(arg)||!Number.isSafeInteger(Number(arg)))return report(new Error('Use /max-steps N'))
        await setup({steps:Number(arg)})
      }],
      ['/workspace',browse],
      ['/reference',arg=>arg?setup({reference:true,add:arg.replace(/^"|"$/g,'')}):show(true)],
      ...(!locked?[['/mode',arg=>setup({plan:arg?arg==='plan':!plan})]]:[]),
      ...(current?[
        ['/compact',()=>showPanel({command:'compact'})],
        ['/rename',name=>manage({...current,action:'rename',name})],
        ['/pin',()=>manage({...current,action:'pin'})],
        ['/delete',()=>manage({...current,action:'delete'})],
        ['/fork',()=>branch(true)]
      ]:[])
    ]:[]),
    ...(run?[['/stop',()=>control('cancel')]]:[])
  ])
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
    const cmd=input.trim().split(/\s+/,1)[0].toLowerCase()
    if(!gate && cmd.startsWith('/')){
      const command=commands.get(cmd==='/q'?'/quit':cmd)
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
        const save=/^save(?:\s+|$)/.test(arg)
        const request=arg.slice(4).trim()
        const literal=save&&/^--literal(?:\s+|$)/.test(request)
        const text=memoryText(literal?request.slice(9):request)
        if(save&&!text.trim()){draft(old=>old||input);return report(Error('Enter a memory to save'))}
        if(literal||arg==='undo'){
          window.gektor.request('memory.manage',{action:literal?'save':'undo',text:literal?text:undefined,confirm:true})
            .then(()=>showPanel({command:'memory'})).catch(e=>{draft(old=>old||input);report(e)})
          return
        }
        if(save)return prepare(text)
        if(arg&&!/^search(?:\s|$)/.test(arg)){
          draft(old=>old||input)
          return report(Error('Use /memory search <query>, /memory save <request>, or /memory undo'))
        }
        return command(memoryText(arg.slice(6)))
      }
      command(arg)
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
  const spent=usage.input+usage.output
  function reason(name){
    if(name==='/retry'&&(!failed||busy))return 'No failed turn'
    return commands.has(name)?'':'Unavailable now'
  }
  const attachments=files.filter(token=>!gate && text.includes(token))
  return <>
  {help&&<Panel title="Commands" close={()=>showPanel(null)}>
    <CommandList entries={entries} reason={reason} run={cmd=>{showPanel(null);submit(cmd)}}/>
  </Panel>}
  <div className="draft" ref={root} onKeyDown={queueTab} onPasteCapture={e=>{
    const file=e.clipboardData.files[0]
    if(file?.type==='image/png'){e.preventDefault();paste(file)}
  }}>
    {!!limit && <small role={spent>=limit?'alert':'status'}>{spent>=limit && 'Budget reached - '}{spent.toLocaleString()} / {limit.toLocaleString()} tokens this session</small>}
    {(error||failed)&&<div role="alert">{error||failed.error}
      {failed&&!busy&&<Button size="sm" emphasis="minimal" onClick={retryTurn}>Retry failed turn</Button>}
    </div>}
    <InputQueue {...{pending,queue,queueDrafts,control,run,editingInput,editInput,runNext,draft}}/>
    <ComposerSuggestions items={gate?[]:entries.filter(([key])=>commands.has(key)).map(([value,description])=>({value,description}))}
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
  </>
}
