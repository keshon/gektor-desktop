import {DataTree as Tree} from '@ggary/react'
import {Hint} from './Hint'
import React,{useState} from 'react'
import {Button,Icon,Input,SegmentedControl} from '@ggary/react'
import {mockScenarios,catalog,parameter,ports,bind,simulate} from './workflowModel'

function Select({label,items,value,set}){
  return <label>{label}<select value={value} onChange={e=>set(e.target.value)}>{items.map(i=><option key={i} value={i}>{({prepare:'Check for new posts',package:'Package draft for storage'})[i]||i}</option>)}</select></label>
}
export function Insert({pending,nodes,create,close}){
  const {source,tool,edge}=pending
  const src=nodes.find(n=>n.id===source),dest=nodes.find(n=>n.id===edge?.target)
  const [operation,setOperation]=useState('prepare')
  const a=ports(src).outputs,b=ports({data:{tool,param:operation}})
  const [out,setOut]=useState(pending.out||a.find(k=>b.inputs.includes(k))||a[0])
  const [input,setInput]=useState(b.inputs.includes(out)?out:edge?.targetHandle==='after'?'after':b.inputs[0])
  const [output,setOutput]=useState(b.outputs.find(k=>k===edge?.targetHandle)||b.outputs[0])
  return <div className="bench-mask"><div className="link-sheet">
    <strong>{edge?'Insert':'Add'} {catalog[tool][1]}</strong>
     {tool==='script_transform'&&<Select label="Operation" value={operation} items={['prepare','package']} set={op=>{
      setOperation(op);setInput(op==='prepare'?'posts':'draft');setOutput(op==='prepare'?'posts':'text')
    }}/>}
    <div><Select label={src.data.label} items={['all',...a]} value={out} set={setOut}/><Icon name="arrow-right"/>
    <Select label={catalog[tool][1]} items={[...b.inputs,'when','after']} value={input} set={setInput}/></div>
    {edge&&<div><Select label="Output" items={['all',...b.outputs]} value={output} set={setOutput}/><Icon name="arrow-right"/><label>{dest.data.label}<code>{edge.targetHandle}</code></label></div>}
    <small>when checks a condition · after sets order only</small>
    <div><Button autoFocus onClick={close}>Cancel</Button><Button emphasis="high" onClick={()=>create(tool,null,{...pending,out,input,output,operation:tool==='script_transform'?operation:null})}>Connect</Button></div>
  </div></div>
}
export function HistoryPanel({records,review,close}){
  return <div className="graph-library runs" data-gg-scroll=""><div className="wf-heading"><strong>Executions</strong><Button size="sm" iconOnly aria-label="Close history" emphasis="minimal" onClick={close}><Icon name="close"/></Button></div>
    <small>Local mock snapshots · last 12</small>
    {!records.length&&<p>Run a mock to record its results here.</p>}
    {records.map(r=><button key={r.time} onClick={()=>review(r)}><strong>{mockScenarios[r.scenario]}</strong> · {r.steps.some(s=>s.error)?'Failed':'Done'}<small>{new Date(r.time).toLocaleString()} · {r.steps.length} steps</small></button>)}
  </div>
}
function FieldPreview({value}){
  if(Array.isArray(value))return <span>{value.length} {value.length===1?'item':'items'}</span>
  if(value && typeof value==='object')return <span>{Object.keys(value).length} {Object.keys(value).length===1?'field':'fields'}</span>
  return <code>{JSON.stringify(value)??'—'}</code>
}
export function Bench({next,pin,task,nodes,edges,scenario,change,checkpoint,setEdges,valid,close}){
  const {id,data}=task
  const [tab,view]=useState('Parameters')
  const [test,result]=useState(null)
  const [chosen,setChosen]=useState(null)
  const [mappingError,setMappingError]=useState('')
  function pick(value){setMappingError('');setChosen(value)}
  const [raw,json]=useState('Tree')
  const [fixture,write]=useState(null)
  const [invalid,warn]=useState(false)
  const [source,select]=useState(edges.find(e=>e.target===id)?.source||'')
  const available=nodes.filter(n=>n.type==='task'&&valid({source:n.id,target:id,targetHandle:'__probe'}))
  const src=available.find(n=>n.id===source)||available[0]
  const http=data.tool==='http_request'
  const bound=edges.find(e=>e.target===id&&e.targetHandle==='url')
  const [icon,label,,,,title]=catalog[data.tool]
  const sources=React.useMemo(()=>src?simulate(nodes,edges,scenario,src.id).at(-1):null,[src,nodes,edges,scenario])
  const output=data.pin||test?.output
  function map(selection,key){
    const field=typeof selection==='string'?selection:selection?.field
    const path=selection?.path||[]
    if(!field||!src||!['all',...ports(src).outputs].includes(field))return
    const sample=path.reduce((item,k)=>item?.[k],field==='all'?sources.output:sources.output?.[field])
    if(key==='posts'&&sample!==undefined&&!Array.isArray(data.tool==='script_transform'?sample?.posts??sample:sample)){
      setMappingError('Posts needs a list. Select the whole posts field instead of a single value.')
      return
    }
    if(key==='text'&&sample!==undefined&&typeof sample!=='string'){
      setMappingError('Text needs a string. Select a title inside a post or the text from Generate.')
      return
    }
    const c={source:src.id,sourceHandle:field,target:id,targetHandle:key,path:key==='after'?[]:path}
    const old=edges.find(e=>e.target===id&&e.targetHandle===key&& (key!=='after'||e.source===src.id))
    if(!valid(c,old?.id)){setMappingError('This connection would create a loop or duplicate an input.');return}
    checkpoint();setEdges([...edges.filter(e=>e!==old),bind(c)]);pick(null);result(null)
  }
  const selectedPath=typeof chosen==='string'?chosen:chosen&&[chosen.field,...chosen.path].join('/')
  function update(key,value){write(null);change({[key]:value});result(null)}
  const run=()=>{write(null);result(simulate(nodes,edges,scenario,id).at(-1));view('Output')}
  return <div className="bench-mask"><section className="bench" role="dialog" aria-label="Step editor">
    <header data-family={catalog[data.tool][2]}><span className="tool-symbol"><Icon name={icon}/></span><strong>{data.label}</strong><small className="step-type">{label}</small><span className="wf-spacer"/><small>Local simulation · {mockScenarios[scenario]}</small><Button autoFocus size="sm" emphasis="minimal" iconOnly aria-label="Close step" onClick={close}><Icon name="close"/></Button></header>
    <nav><SegmentedControl size="sm" value={tab} onValueChange={view} label="Panels" items={['Input','Parameters','Output'].map(value=>({label:value,value}))}/></nav>
    <main>
      <section data-gg-scroll="" data-hidden={tab!=='Input'}><h3>Input<Hint label="Choose a source">Select a previous step. Drag a field onto a parameter or click the field, then its destination. “all” passes the entire result.</Hint></h3>
        {src?<><select aria-label="Source step" value={src.id} onChange={e=>{select(e.target.value);pick(null)}}>{available.map(n=><option key={n.id} value={n.id}>{n.data.label}</option>)}</select>
        <small>{sources.reason||sources.error||(sources.pinned?'Pinned values':'Mock preview')} · Drag a field or select a nested value</small>
        {['all',...ports(src).outputs].map(k=><div className="source-field" key={k}>
          <button className="field-key" draggable onDragStart={e=>e.dataTransfer.setData('text/gektor-field',k)} aria-pressed={chosen===k} onClick={()=>{pick(chosen===k?null:k);view('Parameters')}}><b>{k==='all'?'Entire result':k}</b><FieldPreview value={k==='all'?sources.output:sources.output?.[k]}/><Icon name="arrow-right"/></button>
          {k!=='all'&&sources.output?.[k]!==null&&typeof sources.output?.[k]==='object'&&<Tree value={sources.output?.[k]} onSelectPath={path=>{pick({field:k,path});view('Parameters')}}/>}</div>)}</>:<small>This step starts the workflow. No input is required.</small>}
      </section>
      <section data-gg-scroll="" data-hidden={tab!=='Parameters'}><div className="row-title"><h3>Parameters<Hint label="Testing a step">Test step simulates this step and its dependencies. Pinned outputs are reused. No network calls or files are created.</Hint></h3><Button emphasis="high" size="sm" disabled={!!data.pin} onClick={run}><Icon name="play"/>Test step</Button></div>
        <label>Step name<Input size="sm" value={data.label} onFocus={checkpoint} onValueChange={v=>update('label',v)}/></label>
        {data.tool==='script_transform'?<><Select label="Operation" items={['prepare','package']} value={parameter(task)} set={op=>{
          const next=ports({data:{...data,param:op}})
          const kept=edges.filter(e=>(e.source!==id||['all',...next.outputs].includes(e.sourceHandle))&&(e.target!==id||['when','after',...next.inputs].includes(e.targetHandle)))
          if(kept.length!==edges.length&&!window.confirm('Remove '+(edges.length-kept.length)+' incompatible bindings?'))return
          checkpoint();setEdges(kept);update('param',op)
        }}/><small>{parameter(task)==='package'?'Combine a draft and state for storage.':'Check for new posts and split generate / idle.'}</small></>:http?<><label>Request URL<Input size="sm" disabled={!!bound} value={bound?'From '+nodes.find(n=>n.id===bound.source)?.data.label+' · '+bound.sourceHandle:parameter(task)} onFocus={checkpoint} onValueChange={v=>update('param',v)}/></label>
        <small>GET · Sample posts only. No live request.</small></>:<label>{title}{data.tool!=='model_generate'?<Input size="sm" value={parameter(task)} onFocus={checkpoint} onValueChange={v=>update('param',v)}/>:<textarea data-gg-scroll="" rows={5} value={parameter(task)} onFocus={checkpoint} onChange={e=>update('param',e.target.value)}/>}</label>}
         {data.tool!=='script_transform'&&!bound&&<Button size="sm" emphasis="minimal" onClick={()=>{pin(id);close()}} className="focus-link" title="Keep this parameter visible on the canvas">Show in Focus</Button>}
        <details className="bindings" open={!!chosen||!!bound||!http}><summary><Icon name="chevron-right"/>{http?'Use a URL from another step or set conditions':'Connected fields'}</summary>{chosen&&<small>Choose a destination for <code>{src?.data.label} / {selectedPath}</code></small>}
        {mappingError&&<small role="alert">{mappingError}</small>}
        {[ports(task).inputs,['when','after']].map((keys,i)=><div className="binding-set" key={i}>{i===1&&<h3>Run conditions<Hint label="Run conditions">When checks a true or false value. After waits for a step without passing its data.</Hint></h3>}{keys.map(key=><div key={key} className="drop-field" onDragOver={e=>{e.preventDefault();e.currentTarget.dataset.over='true'}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))delete e.currentTarget.dataset.over}} onDrop={e=>{e.preventDefault();delete e.currentTarget.dataset.over;map(e.dataTransfer.getData('text/gektor-field'),key)}}>
          <button onClick={()=>chosen?map(chosen,key):view('Input')}><b>{key}</b> <small>{chosen&&key!=='after'?'Map here':key==='after'?'Execution order':key==='when'?'Condition':'Value'}</small></button>
          {edges.filter(e=>e.target===id&&e.targetHandle===key).map(e=><button key={e.id} title="Remove binding" onClick={()=>{checkpoint();setEdges(edges.filter(v=>v!==e));result(null)}}>{key==='after'?'Wait for ':''}{nodes.find(n=>n.id===e.source)?.data.label}{key==='after'?'':' · '+(e.data.pointer?.slice(1)||e.sourceHandle)}<Icon name="close"/></button>)}
        </div>)}</div>)}
        </details>
      </section>
      <section data-gg-scroll="" data-hidden={tab!=='Output'}><div className="row-title"><h3>Output<Hint label="Reuse a result">Pin a successful result to reuse it while testing later steps. Unpin it before retesting this step.</Hint></h3>{output&&<SegmentedControl size="sm" label="Output view" value={raw} onValueChange={json} items={['Tree','Table','JSON'].map(value=>({value,label:value}))}/>}</div>
        {output&&!test?.error&&!test?.skipped&&<>{data.tool==='artifact_write'&&<small>Preview only · No file was written.</small>}<Button size="sm" emphasis="subtle" onClick={next}><Icon name="plus"/>Add next step</Button></>}
        {data.pin&&<small>Frozen output · unpin to test changes</small>}
        {test?.error||test?.reason?<p role="alert">{test.error||test.reason}</p>:output?<>{raw==='Table'?<OutputTable output={output}/>:raw==='JSON'?<pre data-gg-scroll="x">{JSON.stringify(output,null,2)}</pre>:<Tree value={output}/>}<Button size="sm" onClick={()=>{checkpoint();update('pin',data.pin?null:output)}}>{data.pin?'Unpin':'Pin output'}</Button></>:<div className="no-output" data-family={catalog[data.tool][2]}><span><Icon name={icon}/></span><strong>Preview {label.toLowerCase()}</strong><small>{({record_read:'Inspect the stored value and its revision.',http_request:'Inspect sample posts and the response status.',model_generate:'See how the sample posts appear in the draft.',script_transform:'Check which fields continue to the next step.',artifact_write:'Review the filename and text before saving.',record_write:'Review the updated record and its revision.'})[data.tool]}</small><Button size="sm" onClick={run}>Preview result</Button></div>}
         {output&&!test?.error&&!test?.skipped&&<Button size="sm" emphasis="minimal" onClick={()=>{write(JSON.stringify(output,null,2));warn(false)}}>Edit mock data</Button>}
        {fixture!==null&&<><textarea data-gg-scroll="" aria-label="Mock output" rows={10} value={fixture} onChange={e=>write(e.target.value)}/>
          {invalid&&<small role="alert">Enter a JSON object with the original output fields.</small>}
          <Button size="sm" onClick={()=>{
            try{
              const value=JSON.parse(fixture)
              if(!value||Array.isArray(value)||typeof value!=='object'||!Object.keys(output||{}).every(k=>Object.hasOwn(value,k)))throw Error()
              checkpoint();update('pin',value);write(null)
            }catch{warn(true)}
          }}>Save and pin</Button><Button size="sm" onClick={()=>write(null)}>Cancel</Button></>}
        {test&&<><h3>Resolved input</h3>{Object.keys(test.input).length?<Tree value={test.input}/>:<small>No input fields used</small>}</>}
      </section>
    </main>
  </section></div>
}

function OutputTable({output}){
  return Object.entries(output).map(([field,value])=>Array.isArray(value)
    ? <div key={field} className="result-table"><strong>{field} ({value.length})</strong><Tree value={value} table/></div>
    : <Tree key={field} value={{[field]:value}}/>)
}
