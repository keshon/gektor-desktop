import {DisclosureLabel} from './DisclosureLabel'
import React,{useState} from 'react'
import {Action,Field,Facts,Confirm} from './Panel'

export function Memory({entries,query,setQuery,limit,canEdit,busy,canUndo,onChange,onPrepare,error,notice}){
  const [scope,filter]=useState('All')
  const [selected,select]=useState(null)
  const [mode,setMode]=useState('')
  const [text,write]=useState('')
  const list=entries.filter(e=>(scope==='All'||scope===e.scope)&&e.text.toLowerCase().includes(query.trim().toLowerCase()))
  const [target,setTarget]=useState(null)
  const item=target||list.find(e=>e.id===selected)||list[0]
  const lock=busy||!canEdit
  const editing=['Edit','Save literal','Ask agent'].includes(mode)
  const cancel=()=>{setTarget(null);setMode('');write('')}
  async function commit(action){
    if(await onChange(action,item,text.trim()))cancel()
  }
  return <>
    <small>Saved facts for future requests. Use History to search conversations.</small>
    <div className="op-actions">
      <Field label="Search memory" value={query} set={setQuery} disabled={!!mode}/>
      <Field label="Scope" options={['All','Global','Workspace']} value={scope} set={filter} disabled={!!mode}/>
    </div>
    <div className="op-actions">
      <Action disabled={busy} onClick={()=>onChange('Refresh')}>Refresh</Action>
      <Action disabled={lock||!canUndo||!!mode} onClick={()=>commit('Undo')}>Undo</Action>
      {!canUndo&&<small>Nothing to undo</small>}
      {['Save literal','Ask agent'].map(m=><Action key={m} disabled={lock||!!mode} onClick={()=>setMode(m)}>{m}</Action>)}
    </div>
    {!canEdit&&<small>Read only · finish the active turn or check memory permissions.</small>}
    {list.length?<div className="op-list" data-gg-scroll="">{list.map(e=>
      <button key={e.id} className="op-row" disabled={!!mode||busy} aria-pressed={item===e} onClick={()=>select(e.id)}>
        <span><small>{e.scope}</small>{e.text}</span>
      </button>)}</div>:<small>No matching memories. Try another scope or search.</small>}
    {item&&<details><DisclosureLabel>Entry details</DisclosureLabel><Facts rows={{Scope:item.scope,Workspace:item.path??'All workspaces',Revision:item.revision,ID:item.id}}/></details>}
    {item&&!mode&&<div className="op-actions">
      <Action primary disabled={lock} onClick={()=>{setTarget(item);write(item.text);setMode('Edit')}}>Edit</Action>
      <Action disabled={lock} onClick={()=>{setTarget(item);setMode('Delete')}}>Delete</Action>
    </div>}
    {mode==='Delete'&&<Confirm message={'Delete “'+item.text+'”?'} cancel={cancel} accept={()=>commit('Delete')} action="Confirm deletion"/>}
    {editing&&<div className="op-card">
      <label className="op-field">{mode}<textarea autoFocus disabled={busy} value={text} onChange={e=>write(e.target.value)}/></label>
      <small>{mode==='Ask agent'?'Prepare an editable request without sending it.':mode==='Edit'?'Update this entry.':'Save exact text globally without asking the agent.'} {Array.from(text).length} / {limit}</small>
      <div className="op-actions"><Action disabled={busy} onClick={cancel}>Cancel</Action>
        <Action primary disabled={lock||!text.trim()||Array.from(text).length>limit} onClick={()=>mode==='Ask agent'?onPrepare(text.trim()):commit(mode)}>{mode==='Ask agent'?'Prepare request':'Save'}</Action>
      </div>
    </div>}
    {busy?<small role="status">Updating memory…</small>:error?<div role="alert">{error}</div>:<small role="status">{notice}</small>}
  </>
}

export function useMemory(workspace,allowed){
  const [all,set]=useState(()=>[
    {id:'m1',scope:'Global',text:'Write probe reports in plain English.',revision:2},
    {id:'m2',scope:'Workspace',path:workspace,text:'Run probe tests before changing timeouts.',revision:7},
    {id:'m3',scope:'Global',text:'Пиши краткое резюме на русском языке.',revision:1}
  ])
  const [query,setQuery]=useState('')
  const [undo,remember]=useState(null)
  const [busy,wait]=useState(false)
  const [error,fail]=useState('')
  const [notice,say]=useState('')
  const [fault,simulate]=useState('Normal')
  const limit=500
  const entries=all.filter(e=>!e.path||e.path===workspace)
  const canEdit=allowed&&fault!=='Read only'
  const canUndo=undo?.workspace===workspace
  async function onChange(action,item,text){
    if(busy)return false
    fail('');say('')
    const reject=reason=>{fail(reason);return false}
    if(action!=='Refresh'&&!canEdit)return reject('Memory is read only. Finish the current run first.')
    if(action==='Undo'&&!canUndo)return reject('Nothing to undo in this workspace.')
    if(['Edit','Save literal'].includes(action)&&(!text||Array.from(text).length>limit))return reject('Supply 1–500 characters.')
    wait(true)
    await new Promise(resolve=>setTimeout(resolve,420))
    wait(false)
    if(action==='Refresh'){if(fault==='Stale entry')simulate('Normal');say('Memory refreshed.');return true}
    if(['Edit','Save literal'].includes(action)&&(fault==='Reject next save'||fault==='Stale entry')){
      if(fault==='Reject next save')simulate('Normal')
      return reject(fault==='Stale entry'?'Entry changed. Refresh before retrying. Your text is preserved.':'Save rejected. Check your text and retry.')
    }
    if(action==='Undo'){set(undo.all);remember(null);say('Last change undone.');return true}
    if(action==='Save literal'&&entries.some(e=>e.text===text))return reject('Already remembered. No duplicate saved.')
    remember({workspace,all})
    if(action==='Save literal')set([{id:crypto.randomUUID(),scope:'Global',text,revision:1},...all])
    if(action==='Edit')set(all.map(e=>e.id===item.id?{...e,text,revision:e.revision+1}:e))
    if(action==='Delete')set(all.filter(e=>e.id!==item.id))
    say(action==='Delete'?'Entry removed.':'Saved for the next request.')
    return true
  }
  return {props:{entries,query,setQuery,limit,canEdit,busy,canUndo,onChange,error,notice},fault,simulate}
}
