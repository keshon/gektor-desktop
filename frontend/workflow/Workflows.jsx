import React, {useState} from 'react'
import {Button, Icon, Input, SegmentedControl} from '@ggary/react'
import {Brand} from '../Navigation'
import './workflow.css'
import {RecipeCanvas} from './RecipeCanvas'

const steps=['prepare','double']
const scripts=[
  "return {items: input.map(n => ({code: 'return input * 2;', input: n}))};",
  'return input * 2;'
]
const initialRuns=[
  {id:3,time:'14:03',numbers:[2,3,5],status:'Needs review'},
  {id:2,time:'13:46',numbers:[1,4,8],status:'Completed'},
  {id:1,time:'13:12',numbers:[2,3,5],status:'Rejected'}
]
const tabs=['Properties','Result','Code'].map(label=>({label,value:label}))
function Status({value}){
  return <span className="wf-status" data-status={value}><i/>{value}</span>
}
function Values({numbers}){
  return <div className="wf-values">{numbers.map((n,i)=><code key={i}>{n}</code>)}</div>
}

export function Workflows(){
  const [graph,setGraph]=useState(true)
  const [runs,setRuns]=useState(initialRuns)
  const [id,select]=useState(3)
  const [step,pick]=useState(1)
  const [tab,setTab]=useState('Properties')
  const [input,edit]=useState('2, 3, 5')
  const [details,show]=useState(()=>window.innerWidth>660)
  const [library,browse]=useState(false)
  const run=runs.find(item=>item.id===id)
  const draft=!run
  const parsed=input.split(',').map(s=>s.trim()?Number(s):NaN)
  const valid=parsed.length<=8 && parsed.every(n=>Number.isSafeInteger(n*2))
  const numbers=run?.numbers ?? (valid?parsed:[])
  const status=run?.status ?? 'Draft'
  const pending=status==='Needs review'
  const done=status==='Completed'
  function open(next){
    select(next)
    pick(next?1:0)
    setTab('Properties')
    show(!next || window.innerWidth>660)
    browse(false)
  }
  function start(){
    if(!valid)return
    const next=runs[0].id+1
    setRuns([{id:next,time:new Date().toTimeString().slice(0,5),numbers,status:'Needs review'},...runs])
    open(next)
  }
  function decide(next){
    setRuns(runs.map(item=>item.id===id?{...item,status:next}:item))
    setTab('Result')
  }
  if(graph)return <RecipeCanvas simple={()=>setGraph(false)}/>
  return <div className="wf" data-details={details}>
    <Brand workflow/>
    <div className="wf-bar">
      <Button className="wf-history" size="sm" emphasis="minimal" iconOnly aria-label="Run history" aria-expanded={library} onClick={()=>browse(!library)}><Icon name="clock"/></Button>
      <Button size="sm" emphasis="minimal" onClick={()=>setGraph(true)}><Icon name="arrow-left"/>Canvas</Button>
      <strong>Transform and review</strong>
      <Status value={status}/>
      <div className="wf-spacer"/>
      {draft?<Button size="sm" emphasis="high" disabled={!valid} onClick={start}><Icon name="play"/>Run preview</Button>:
        <Button size="sm" emphasis="subtle" onClick={()=>open(null)}><Icon name="edit"/>Draft</Button>}
      <Button size="sm" emphasis="minimal" iconOnly aria-label="Step inspector" aria-expanded={details} onClick={()=>show(!details)}><Icon name="sidebar"/></Button>
    </div>
    <div className="wf-library" data-open={library} data-gg-scroll="">
      <div className="wf-section"><Icon name="folder-open"/>Example workspace</div>
      <button className="wf-recipe" onClick={()=>open(null)}><Icon name="code"/>recipe.json</button>
      <div className="wf-section"><Icon name="clock"/>Run history <small>{runs.length}</small></div>
      {runs.map(item=><button key={item.id} aria-current={item.id===id?'page':undefined} onClick={()=>open(item.id)}>
        <span>Run #{item.id}</span><small>{item.time}</small><Status value={item.status}/>
      </button>)}
      <small className="wf-note">Local preview · simulated runs</small>
    </div>
    <div className="wf-canvas" data-gg-scroll="">
      <div className="wf-caption">{draft?'Draft':('Run #'+id+' · '+run.time)}<span>2 steps</span></div>
      <div className="wf-graph">
        <div className="wf-input"><Icon name="list"/>numbers <Values numbers={numbers}/></div>
        <div className="wf-edge"/>
        {steps.map((name,i)=><React.Fragment key={name}>
          {i===1 && <div className="wf-edge long"><code>/items</code></div>}
          <button className="wf-node" aria-pressed={step===i && details} onClick={()=>{pick(i);show(true);setTab('Properties')}}>
            <span className="wf-symbol"><Icon name={i?'refresh':'code'}/></span>
            <strong>{name}</strong>
            <Status value={draft?(i?'Review required':'Ready'):i?status:'Completed'}/>
            <small>script_transform</small>
            <div className="wf-port">{i?'For each':'Prepare arguments'}<span>{numbers.length} items</span></div>
          </button>
        </React.Fragment>)}
        <div className="wf-edge"/>
        <div className="wf-input"><Icon name="arrow-down"/>Output {done?<Values numbers={numbers.map(n=>n*2)}/>:<small>{pending?'Awaiting review':draft?'Not run':'Stopped'}</small>}</div>
      </div>
    </div>
    {details && <div className="wf-inspector" data-gg-scroll="">
      <div className="wf-heading"><Icon name="code"/><strong>{steps[step]}</strong>
        <Button size="sm" emphasis="minimal" iconOnly aria-label="Close step inspector" onClick={()=>show(false)}><Icon name="close"/></Button>
      </div>
      <SegmentedControl fullWidth size="sm" label="Step details" items={tabs} value={tab} onValueChange={setTab}/>
      {tab==='Properties' && <>
        <dl><dt>Tool</dt><dd>script_transform</dd><dt>Source</dt><dd>{step?'prepare → /items':'numbers'}</dd>
        <dt>Execution</dt><dd>{step?'For each item':'Once'}</dd></dl>
        {draft && !step?<label>Input numbers
          <Input value={input} onValueChange={edit} aria-label="Input numbers"/>
          <small>{valid?'Up to 8 comma-separated integers':'Enter 1–8 small integers separated by commas.'}</small>
        </label>:<><strong>Input values</strong><Values numbers={numbers}/></>}
        <strong>Transform</strong><pre>{scripts[step]}</pre>
      </>}
      {tab==='Code' && <><strong>Script</strong><pre>{scripts[step]}</pre><small>Read-only example · script_transform</small></>}
      {tab==='Result' && (draft?<p>Run a preview to inspect the output.</p>:step && !done?<p>{pending?'Waiting for your decision.':'Run stopped before double.'}</p>:
        <><strong>{numbers.length} items</strong><pre>{JSON.stringify(step?numbers.map(n=>({output:n*2})):{items:numbers.map(input=>({code:scripts[1],input}))},null,2)}</pre></>)}
      {step===1 && pending && <div className="wf-review">
        <strong>Approve all {numbers.length} items?</strong>
        <p>Run double once per item. Rejecting stops this run.</p>
        <div><Button size="sm" emphasis="high" onClick={()=>decide('Completed')}>Approve step</Button>
        <Button size="sm" onClick={()=>decide('Rejected')}>Reject</Button></div>
      </div>}
    </div>}
  </div>
}
