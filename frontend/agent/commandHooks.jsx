import {memoryText as unquote} from './memoryText'
import React,{useState} from 'react'
import {previewUsage as usage} from './SessionInfo'
import {CommandPanel,PreviewContext,syntax} from './CommandPanel'
import {Activity} from './Activity'
import {Attachment} from '@ggary/react'
import commands from './commands.json'

export function useCommands({root,text,update,setNotice,notice,editCurrent,mode,setMode,setSteer,grant,showSession,workspace}){
  const session=React.useContext(PreviewContext)
  const {running,blocked,memory,display,toggle,limits,stage}=session
  const [view,setView]=useState(null)
  React.useEffect(()=>{
    if(session.settingsRequest&&root.current?.getClientRects().length){
      session.requestSettings(false)
      open('settings')
    }
  },[session.settingsRequest])
  const [images,attach]=useState([])
  const [read,setRead]=useState(0)
  React.useEffect(()=>{
    if(stage!=='Reading'){setRead(0);return}
    const start=performance.now()
    const timer=setInterval(()=>setRead(Math.min(48489,Math.round((performance.now()-start)*21))),100)
    return ()=>clearInterval(timer)
  },[stage])
  const open=(kind,arg='')=>{setNotice('');setView({kind,arg})}
  const close=()=>{setView(null);requestAnimationFrame(()=>root.current?.querySelector('textarea')?.focus({preventScroll:true}))}
  const finish=message=>{close();setNotice(message)}
  function write(value){
    const original=text.trimStart().startsWith('/')?'':text
    update([original,value].filter(Boolean).join('\n'));close()
  }
  function prepare(request){
    write('Use memory_save to save one concise fact from this conversation. Tell me exactly what you saved. My request: '+request)
  }
  function paste(items){
    if(!session.profile.Vision)return setNotice('This model does not support images. Choose a vision model in Settings.')
    if(!items.length)return setNotice('No image on the clipboard.')
    attach(old=>[...old,...items]);finish('')
  }
  const urls=React.useRef(new Set())
  React.useEffect(()=>()=>{for(const url of urls.current)URL.revokeObjectURL(url)},[])
  function onPaste(e){
    const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'))
    if(!files.length)return
    e.preventDefault()
    paste(files.map(file=>{const url=URL.createObjectURL(file);urls.current.add(url);return url}))
  }
  function remove(i){
    const url=images[i]
    if(urls.current.delete(url))URL.revokeObjectURL(url)
    attach(old=>old.filter((_,j)=>i!==j))
  }
  function reason(cmd){
    if(running&&['/mode','/new','/delete','/compact','/workflows','/retry'].includes(cmd))return 'Finish or stop the active turn first.'
    if(cmd==='/max-steps'&&blocked)return 'Finish the run and stop managed jobs first.'
    if(cmd==='/stop'&&!running)return 'No active turn.'
    if(cmd==='/retry'&&!session.failure)return 'No failed turn to retry.'
    if(cmd==='/detach'&&!images.length)return 'No draft images.'
    if(cmd==='/paste-image'&&!session.profile.Vision)return 'The active model does not support images.'
    return ''
  }
  function folders(){setView(null);requestAnimationFrame(showSession)}
  function run(value){
    const [,cmd,arg='']=value.trim().match(/^(\S+)(?:\s+([\s\S]*))?$/)
    const key=cmd.slice(1)
    if(!commands.some(([k])=>k===cmd))return setNotice('Unknown command. Open /help to browse commands.')
    if(reason(cmd))return setNotice(reason(cmd))
    if(arg&&!syntax[key])return setNotice(cmd+' takes no arguments.')
    if(!arg&&['detach','budget','max-steps','steering','mode'].includes(key)){
      if(view&&text&&!text.startsWith('/'))return setNotice('Type '+cmd+' '+syntax[key]+' in the command search above.')
      return write(cmd+' ')
    }
    const invalid=()=>setNotice('Use '+cmd+' '+syntax[key])
    const clear=()=>{if(!view)update('');setNotice('')}
    switch(key){
      case 'memory':{
        if(arg.startsWith('save ')){
          const request=arg.slice(5).trim()
          const literal=/^--literal(\s|$)/.test(request)
          const fact=unquote(literal?request.slice(9).trim():request)
          if(!fact)return setNotice('Use /memory save <request> or /memory save --literal <text>.')
          if(!memory.props.canEdit||memory.props.busy)return setNotice('Memory is busy or read only. Finish the current turn first.')
          if(!literal)return prepare(fact)
          if(Array.from(fact).length>memory.props.limit)return setNotice('Memory limit · '+memory.props.limit+' characters.')
          memory.props.setQuery('')
          memory.props.onChange('Save literal',null,fact)
        }else if(arg==='undo')memory.props.onChange('Undo')
        else if(arg&&!/^search(\s|$)/.test(arg))return invalid()
        else if(arg)memory.props.setQuery(unquote(arg.slice(6).trim()))
        clear();return open('memory')
      }
      case 'mode':if(!['plan','act'].includes(arg))return invalid();setMode(arg);break
      case 'steering':if(!['on','off'].includes(arg))return invalid();setSteer(arg==='on');break
      case 'theme':
        if(arg&&!['light','dark'].includes(arg))return invalid()
        document.documentElement.dataset.mode=arg||(document.documentElement.dataset.mode==='dark'?'light':'dark');break
      case 'details':toggle({...display,thinking:({Collapsed:'Expanded',Expanded:'Hidden',Hidden:'Collapsed'})[display.thinking]});break
      case 'sys':case 'labels':toggle({...display,[key]:!display[key]});break
      case 'latest':{
        const node=root.current.closest('[data-gg-thread]')||root.current.closest('main')
        node.scrollTop=node.scrollHeight;break
      }
      case 'stop':session.stop();break
      case 'workflows':location.hash='workflows';break
      case 'new':session.createSession(arg);break
      case 'rename':case 'delete':setView(null);clear();return editCurrent(key==='delete',arg)
      case 'reference':{
        if(arg){const err=grant(arg);if(err)return setNotice(err)}
        clear();return folders()
      }
      case 'detach':if(!/^\d+$/.test(arg)||+arg<1||+arg>images.length)return setNotice('Choose an attached image number from 1 to '+images.length+'.')
        remove(+arg-1);break
      case 'paste-image':clear();return open('paste')
      case 'max-steps':case 'budget':{
        if(!(key==='budget'&&arg==='off')&&(!/^\d+$/.test(arg)||!Number.isSafeInteger(+arg)||key==='budget'&&!+arg))return invalid()
        session.apply(key==='budget'?{budget:+arg||0}:{steps:+arg});clear();return open('usage')
      }
      default:clear();return open(({profile:'settings',sessions:'history','spend-sync':'spend'})[key]||key,arg)
    }
    clear();close()
  }
  const warning=limits.budget>0&&usage.input+usage.output>=limits.budget
  return {run,session,open,onPaste,images,reset:()=>{images.forEach((_,i)=>remove(i));attach([])},
    thumbnails:images.map((url,i)=><Attachment key={i} name={'Image '+(i+1)} preview={url} removeLabel={'Remove image '+(i+1)} onRemove={()=>remove(i)}/>),
    activity:<><Activity stage={stage} startedAt={session.startedAt} completed={read} total={stage==='Reading'?48489:null} waiting={stage==='Review'} onOpen={()=>open('activity')}/>
      {warning&&<button className="action" title="Token warning reached" onClick={()=>open('usage')}>Budget</button>}</>,
    panel:view&&<CommandPanel {...{view,open,close,run,reason,prepare,session,workspace,folders,mode,paste,finish,notice}}/>}
}
