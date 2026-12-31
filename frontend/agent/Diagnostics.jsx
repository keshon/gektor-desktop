import {DisclosureLabel} from './DisclosureLabel'
import React,{useEffect,useState} from 'react'
import {Action,Field,Facts} from './Panel'

import {Timeline} from '@ggary/react'
import {WorkspacePanel,Pick,GroupTitle} from './WorkspacePanel'

const pages={run:'Run',usage:'Usage & limits',spend:'API spend',context:'Model & context',status:'Session'}
export function Diagnostics({kind,facts,events,stage,onSelect,close,children,subtitle}){
  const page=({activity:'run',model:'context',about:'status'})[kind]||kind
  const items=events.map((event,i)=>{
    const [timeLabel,...title]=event.split(' \u00b7 ')
    return {id:String(i),timeLabel,title:title.join(' '),tone:i===events.length-1 && stage ? (stage==='Review'?'warn':stage==='Failed'?'error':'running') : undefined}
  }).reverse()
  return <WorkspacePanel compact title="Run details" icon="clock" sections={Object.values(pages)} current={pages[page]} close={close}
    subtitle={subtitle} select={s=>onSelect(Object.keys(pages).find(k=>pages[k]===s))}>
    {page==='run'&&<Metrics rows={facts.run}/>}
    {page==='run'&&<>
      <div className="diag-events"><GroupTitle>Recent events</GroupTitle>
        {items.length?<Timeline label="Run activity" items={items}/>:<small>No events yet</small>}
      </div>
    </>}
    {page==='context'&&<Facts rows={facts.model}/>}
    {page==='context'&&<>
      <div className="diag-section"><GroupTitle hint="The latest prompt uses part of the window. The rest is available for the response.">Context window · tokens</GroupTitle><Facts rows={facts.context}/></div>
    </>}
    {page==='status'&&<Facts rows={facts.status}/>}
    {page==='status'&&<details open={kind==='about'}><summary>About GEKTOR</summary><Facts rows={facts.about}/></details>}
    {children}
  </WorkspacePanel>
}

export function Elapsed({started}){
  const [now,tick]=useState(Date.now)
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[])
  return Math.max(0,now-started).toLocaleString('en-US')
}

function Metrics({rows}){
  return <dl className="diag-metrics">{Object.entries(rows).map(([label,value])=>
    <div key={label}><dt>{label}</dt><dd>{typeof value==='number'?value.toLocaleString('en-US'):value??'—'}</dd></div>)}</dl>
}

export function Limits({usage,budget,steps,apply,blocked}){
  const [cap,set]=useState(String(budget||''))
  const [count,change]=useState(String(steps||''))
  const valid=s=>s===''||/^\d+$/.test(s)&&Number.isSafeInteger(+s)
  const total=usage.input+usage.output
  return <>
    <Metrics rows={{'Total tokens':total,'Fresh input':usage.input-usage.cached,'Cached input':usage.cached,Output:usage.output}}/>
    <div className="diag-section">
      <div className="diag-setting">
        <Field label="Session token warning" placeholder="Off" inputMode="numeric" value={cap} set={set}/>
        <Action emphasis="medium" disabled={!valid(cap)||+cap===budget} onClick={()=>apply({budget:+cap})}>Set warning</Action>
      </div>
      <small>{!valid(cap)?'Enter a whole number or leave blank.':budget?'Warn at '+budget.toLocaleString('en-US')+' tokens. Clear to turn off.':'Off. A warning lets the run continue.'}</small>
      {!!budget&&total>=budget&&<div role="alert">Session token warning reached.</div>}
    </div>
    <div className="diag-section">
      <div className="diag-setting">
        <Field label="Steps per turn" placeholder="Unlimited" inputMode="numeric" value={count} set={change} disabled={blocked}/>
        <Action emphasis="medium" disabled={blocked||!valid(count)||+count===steps} onClick={()=>apply({steps:+count})}>Apply & restart</Action>
      </div>
      <small>{blocked?'Finish the run and stop managed jobs before restarting.':!valid(count)?'Enter a whole number or leave blank.':(steps?'Current limit is '+steps+'. ':'')+'Leave blank for unlimited steps.'}</small>
    </div>
  </>
}

export function Spend({value,onChange,onSync,blocked}){
  const [amount,set]=useState(String(value.amount))
  const [mode,choose]=useState(value.mode)
  const [starting,baseline]=useState('')
  const [start,date]=useState(value.start)
  const unavailable=['Local backend','No account'].includes(value.state)
  return <>
    {value.live&&!unavailable&&<small>Enter fresh amounts from your provider. Saving restarts the agent.</small>}<Metrics rows={{Account:unavailable?value.state:value.account??'API',Spent:unavailable||value.spent==null?null:'$'+value.spent.toFixed(2),Updated:unavailable?null:value.updated}}/>
    {unavailable?<small>{value.state==='Local backend'?'Local models do not report API spend.':'Connect an API account to track costs.'}</small>:<>
      <div className="work-fields"><Pick label="Tracking" options={['Off','Budget','Balance']} value={mode} set={choose}/>
      {mode!=='Off'&&<Field label={mode==='Balance'?'Available balance (USD)':'Budget (USD)'} value={amount} set={set}/>}
      {mode==='Budget'&&value.live&&<Field label="Already spent (USD)" value={starting} set={baseline}/>}
      {mode==='Budget'&&!value.live&&<Field type="date" label="Start date · optional" value={start} set={date}/>}
      </div><div className="op-actions"><Action primary disabled={blocked||value.busy||mode!=='Off'&&(!/^\d+(\.\d{1,2})?$/.test(amount)||+amount<=0)} onClick={()=>onChange({mode,starting,amount:mode==='Off'?value.amount:+amount,start:mode==='Budget'?start:'',message:'Tracking updated in this preview.'})}>Save</Action>
        <Action emphasis="medium" disabled={value.busy||value.mode==='Off'} onClick={onSync}>{value.live?'Refresh ledger':'Sync now'}</Action>
      </div>
      {blocked&&<small>Finish the run and stop managed jobs before changing tracking.</small>}
      {value.state==='Stale data'&&<small>Last known amount. Sync to refresh.</small>}
      {value.message&&<small role="status">{value.message}</small>}
    </>}
    {!value.live&&<details className="diag-section"><DisclosureLabel>Preview scenarios · {value.state}</DisclosureLabel><Pick label="Preview account state" value={value.state} options={['Connected','Local backend','No account','Stale data','Sync failure']} set={state=>onChange({state,message:''})} disabled={value.busy}/></details>}
  </>
}
