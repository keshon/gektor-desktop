import React,{useState} from 'react'
import {Action,Field,Confirm,Facts} from './Panel'
import {FileReview} from './Operator'

export function Servers({manage,rows,change,connect,pending,error,blocked}){
  const [name,choose]=useState(rows[0]?.name)
  const [form,set]=useState(null)
  const [message,report]=useState('')
  const [deleting,ask]=useState(false)
  const item=rows.find(s=>s.name===name)??rows[0]
  const lock=blocked||!!pending
  function edit(next){set(next);report('');ask(false)}
  async function save(){
    if(manage){
      const ok=await manage(form.import?{action:'import',import:form.text}:{action:'save',id:form.previous,
        server:{id:form.name.trim(),description:form.name.trim(),url:form.url,command:form.command? [form.command,...(form.args||[])]:undefined}})
      if(ok){choose(form.name);edit(null)}
      return
    }
    try{
      const data=form.import?JSON.parse(form.text).mcpServers:{[form.name.trim()]:form}
      if(!data||typeof data!=='object'||Array.isArray(data)||!Object.keys(data).length)throw Error()
      const rest=rows.filter(s=>s.name!==form.previous)
      const additions=Object.entries(data).map(([name,value])=>{
        if(!name.trim()||rest.some(s=>s.name===name)||!value||typeof value!=='object')throw Error()
        const {url,command}=value
        if(url){
          const u=new URL(url)
          if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error()
        }else if(typeof command!=='string'||!command.trim())throw Error()
        return {name,url:url||'',command:url?'':command,enabled:form.enabled??false,connected:false,tools:[]}
      })
      change([...rest,...additions]);choose(additions[0].name);edit(null)
    }catch{report('Invalid configuration. Use unique names and a command or a clean HTTP URL without credentials.')}
  }
  if(form)return <>
    {error&&<div role="alert">{error}</div>}{form.import?<><small>{manage?'Import MCP configuration. Review commands before enabling.':'Use a fixture only. Only names and endpoints or command names are retained.'}</small>
      <input type="file" accept=".json" aria-label="Import JSON file" onChange={async e=>{
        const file=e.target.files[0];if(!file)return
        try{if(file.size>100000)throw Error();set({...form,text:await file.text()})}catch{report('Choose a readable JSON file under 100 KB.')}
      }}/>
      <label className="op-field">Server JSON<textarea value={form.text} onChange={e=>set({...form,text:e.target.value})}/></label>
    </>:<>
      <Field disabled={!!manage&&!!form.previous} label="Server name" value={form.name} set={name=>set({...form,name})}/>
      <Field label="Transport" value={form.command!==undefined&&!form.url?'Command':'HTTP'} options={['HTTP','Command']} set={v=>set({...form,url:'',command:v==='Command'?'':undefined})}/>
      {form.command!==undefined&&!form.url?<Field label="Command name" value={form.command} set={command=>set({...form,command})}/>:<Field label="Server URL" value={form.url} set={url=>set({...form,url})}/>}
    </>}
    {message&&<div role="alert">{message}</div>}
    <div className="op-actions"><Action onClick={()=>edit(null)}>Cancel</Action><Action primary disabled={lock} onClick={save}>Save configuration</Action></div>
  </>
  return <>
    <div className="op-actions">
      <Action primary disabled={lock} onClick={()=>edit({name:'',url:''})}>Add server</Action>
      <Action disabled={lock} onClick={()=>edit({import:true,text:manage?'': '{"mcpServers":{"notes":{"command":"notes-demo"}}}'})}>Import file or JSON</Action>
    </div>
    {blocked&&<small>Finish the current run before changing connections.</small>}
    {rows.map(s=><button className="op-row" key={s.name} aria-pressed={s===item} onClick={()=>{choose(s.name);ask(false)}}>
      {s.name}<small>{s.connected?'Connected':s.enabled?'Disconnected':'Disabled'}</small></button>)}
    {!item?<small>No servers configured.</small>:<div className="op-card">
      <Facts rows={{Server:item.name,Configured:item.url||item.command,Tools:item.connected?item.tools.join(', '):'Connect to discover tools'}}/>
      <div className="op-actions">
        <Action disabled={lock||item.bundled} onClick={()=>edit({...item,previous:item.name,command:item.url?undefined:item.command})}>Edit</Action>
        <Action disabled={lock} onClick={()=>change(rows.map(s=>s===item?{...s,enabled:!s.enabled,connected:false}:s))}>{item.enabled?'Disable':'Enable'}</Action>
        <Action disabled={lock||!item.enabled} primary onClick={()=>connect(item)}>{item.connected?'Reconnect':'Connect'}</Action>
        {item.error&&<small role="alert">{item.error}</small>}{item.connected&&<Action disabled={lock} onClick={()=>change(rows.map(s=>s===item?{...s,connected:false}:s))}>Disconnect</Action>}
        <Action disabled={lock||item.bundled} onClick={()=>ask(true)}>Remove</Action>
      </div>
      {deleting&&<Confirm message={'Remove '+item.name+'?'} cancel={()=>ask(false)} accept={()=>{if(!lock)change(rows.filter(s=>s!==item));ask(false)}} action="Remove server"/>}
    </div>}
    {pending&&<small role="status">Connecting to {pending}…</small>}
    {error&&<div role="alert">{error}</div>}
  </>
}

export function Preferences({kind,value,change,blocked}){
  const [tool,check]=useState('read_file')
  return <>
    {blocked&&<small>Finish the run and stop managed jobs before changing preferences.</small>}
    {kind==='permissions'?<>
      <Field label="Permission policy" value={value.policy} options={['Read only','Ask before changes','Allow workspace changes']} set={policy=>change({policy})} disabled={blocked}/>
      <FileReview settings={value} setup={change} busy={blocked}/>
      <Field label="Check a tool" options={['read_file','edit_file','shell']} value={tool} set={check}/>
      <Facts rows={{Effective:!value[tool==='shell'?'Shell':'Files']?'Toolset disabled':tool==='read_file'?'Allowed':value.policy==='Read only'?'Blocked':tool==='shell'||value.review||value.policy==='Ask before changes'?'Ask first':'Allowed'}}/>
      <small>This check does not approve any pending request.</small>
    </>:<>
      {['Files','Shell','Search','Lazy loading'].map(k=><label key={k}><input type="checkbox" disabled={blocked} checked={value[k]} onChange={e=>change({[k]:e.target.checked})}/> {k}</label>)}
      <small>Lazy loading makes tools available when a turn needs them.</small>
      {['Shell executable','Search executable'].map(k=><Field key={k} label={k} disabled={blocked} value={value[k]} set={v=>change({[k]:v})}/>)}
    </>}
  </>
}

export function Jobs({jobs,stop}){
  const [target,select]=useState(null)
  return jobs.length?jobs.map(job=><div className="op-card" key={job.id}>
    <Facts rows={{Job:job.name,Status:job.status||(job.running?'Running':'Stopped'),Output:job.output}}/>
    {job.running&&(target===job.id?<Confirm message="Stop this managed job?" action="Stop job" accept={()=>{stop(job.id);select(null)}} cancel={()=>select(null)}/>:<Action onClick={()=>select(job.id)}>Stop process</Action>)}
  </div>):<small>No managed processes.</small>
}
