import {FileReview} from './Operator'
import {Input} from '@ggary/react'
import React from 'react'
import { Icon, Popover } from '@ggary/react'

// Browser preview only.
const previewLaunch = { model:'GPT-5.4', context_limit:64000 }
const previewUsage = [
  {step:0, prompt:41700, completion:120, cached:38400, estimated:false},
  {step:1, prompt:46310, completion:384, cached:41100, estimated:false},
  {step:2, prompt:55480, completion:620, cached:45820, estimated:false},
]
const number = n => n.toLocaleString('en-US')
function Ring({ratio,share}) {
  return <svg className="ring" style={{color:ratio>=.95?"var(--ggarry-text-danger)":ratio>=.85?"var(--ggarry-text-warning)":undefined}} width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8" fill="none" stroke="var(--ggarry-border-default)" strokeWidth="3"/>
    <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100"
      strokeDasharray={share*100+' 100'} strokeLinecap="round" transform="rotate(-90 10 10)"/>
  </svg>
}

export function SessionInfo({workspace,change,refs,grant,active,open,onOpenChange,returnFocus,live,previewProfile,compacted}) {
  const launch=live?.launch ?? (previewProfile?{model:previewProfile.Model,context_limit:Number(previewProfile.Context)||64000}:previewLaunch)
  const usage=live?.usage ?? previewUsage
  const last = compacted?{prompt:18400}:usage.at(-1) || {}
  const ratio = last.prompt / launch.context_limit || 0
  const share = Math.min(1,ratio)
  const percent = Math.round(ratio * 100)
  const total = field => usage.reduce((sum,event)=>sum+event[field],0)
  const input = total('prompt'), output = total('completion'), cached = total('cached')
  const approx = usage.some(event=>event.estimated) ? '≈' : ''

  const [path,setPath]=React.useState('')
  const [error,setError]=React.useState('')
  const name=workspace.split(/[\\/]/).filter(Boolean).at(-1) || "Open workspace"
  function apply(reference) {
    const value=path.trim()
    if (!/^(?:[a-z]:[\\/]|\/|\\\\)/i.test(value)) return setError('Use an absolute directory path.')
    if(reference) {
      const problem=grant(value)
      if(problem) return setError(problem)
    } else change(value)
    setPath(''); setError('')
  }
  const identity = <span className="identity">
    <img width="28" height="28" src="/gektor.png" alt=""/>
    <span>{launch.model}<small><Icon name="folder"/> {name}</small></span>
  </span>
  return <Popover compact returnFocus={returnFocus} open={open} onOpenChange={onOpenChange} title={identity} placement="top-start" closeButton trigger={props=>
    <button {...props} className="session-trigger" aria-label={'Session details, '+launch.model+', '+name+', '+percent+'% context used'}>
      <strong>{launch.model}</strong>
      <span className="location"><Icon name="folder"/>{name}</span>
      {usage.length>0 && !!launch.context_limit && <span className="reading"><Ring ratio={ratio} share={share}/>{last.estimated && '≈'}{percent}%</span>}
      <Icon name="chevron-up"/>
    </button>
  }>
    <div className="usage-card" data-gg-edge="" style={{"--level":ratio>=.95?"var(--ggarry-text-danger)":ratio>=.85?"var(--ggarry-text-warning)":"var(--fresh)"}} data-gg-scroll="">
      <div className="paths">
        <strong>Workspace</strong><code>{workspace}</code>
        {live?<><FileReview settings={live.settings} setup={live.setup} busy={active}/>
          <div><button disabled={!workspace} onClick={()=>live.open('permissions')}>Permission rules</button>
          <button disabled={!workspace} onClick={()=>live.open('processes')}>Processes</button></div>
          <strong>Read-only references</strong>
          {live.references.map(path=><div key={path}><code>{path}</code><button disabled={active} onClick={()=>live.reference(path)}>Remove</button></div>)}
          <div><button disabled={active||!workspace} onClick={()=>live.reference()}>Add reference</button>
          <button disabled={active} onClick={()=>{onOpenChange(false);change()}}>Switch workspace</button></div></>:<><strong>Read-only references</strong>
        {refs.map(folder=><code key={folder}>{folder}</code>)}
        <details data-gg-step-group=""><summary><Icon name="chevron-right"/>Manage folders</summary>
          {active ? <small>Finish the current turn to change folders.</small> : <>
            <Input size="sm" aria-label="Absolute directory" placeholder="D:/Projects/docs" value={path} onValueChange={setPath}/>
            <div><button onClick={()=>apply(true)}>Add reference</button><button onClick={()=>apply(false)}>Switch workspace</button></div>
            <small>Preview only. No disk access.</small>
          </>}
          {error && <small role="alert">{error}</small>}
        </details></>}
      </div>
      {usage.length && launch.context_limit ? <><div className="usage-heading"><strong>Context window</strong><b>{last.estimated && '≈'}{percent}%</b></div>
      <div className="segments" aria-hidden="true">{Array.from({length:40},(_,i)=>
        <i key={i} style={{'--fill':Math.min(1,Math.max(0,40*share-i))*100+'%'}}/>
      )}</div>
      <small>{last.estimated && '≈'}{number(last.prompt)} of {number(launch.context_limit)} tokens in the latest prompt</small>
      <div className="usage-heading"><strong>{live?'Session usage':'Run usage'}</strong><strong>{approx}{number(input+output)} tokens</strong></div>
      <div className="breakdown" aria-hidden="true">
        <i style={{flex:input-cached}}/><i style={{flex:cached}}/><i style={{flex:output}}/>
      </div>
      <dl>
        <dt>Fresh input</dt><dd>{number(input-cached)}</dd>
        <dt>Cached input</dt><dd>{number(cached)}</dd>
        <dt>Output</dt><dd>{number(output)}</dd>
      </dl>
      <small>{usage.length} {usage.length===1?'request':'requests'} · {approx ? 'Estimated usage' : 'Reported tokens'}{!live && ' · Mock data'}</small></>:<small>Usage will appear after the first request.</small>}
    </div>
  </Popover>
}
