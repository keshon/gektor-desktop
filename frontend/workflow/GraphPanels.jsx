import {Hint} from './Hint'
import React,{useState} from 'react'
import {DataTree,Icon,Input,Button,SegmentedControl} from '@ggary/react'
import {groupOf} from './graphLens'
import {catalog,ports,parameter} from './workflowModel'
const help={http_request:'Fetch a page or API response',record_read:'Load saved state by key',script_transform:'Check for posts or package a draft',model_generate:'Summarize posts with a prompt',artifact_write:'Save text as a file',record_write:'Remember state for the next run'}
export function Library({add,close,context,source}){
  const [query,filter]=useState('')
  const entries=Object.entries(catalog).filter(([id,def])=>(id+' '+help[id]+' '+def[1]+' '+def[2]).toLowerCase().includes(query.toLowerCase()))
  const outputs=context.out?[context.out]:source?ports(source).outputs:[]
  const matches=!source?entries.filter(([id])=>['http_request','record_read'].includes(id)).reverse():entries.filter(([id])=>ports({data:{tool:id}}).inputs.some(i=>outputs.includes(i)||(i==='text'&&outputs.includes('data'))))
  const groups=entries.sort(([a],[b])=>Number(b==="http_request")-Number(a==="http_request")).map(e=>[...e,matches.includes(e)?'Suggested':e[1][2]]).sort((a,b)=>Number(b[2]==='Suggested')-Number(a[2]==='Suggested'))
  return <div className="graph-library tool-picker" data-gg-scroll="" onKeyDown={e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&groups.length)add(groups[0][0])}}>
    <div className="wf-heading"><strong>{context.edge?'Insert step':context.source?'What happens next?':'Choose an action'}</strong><Button iconOnly size="sm" emphasis="minimal" aria-label="Close library" onClick={close}><Icon name="close"/></Button></div>
    <Input size="sm" autoFocus aria-label="Search library" placeholder="Find a tool…" value={query} onValueChange={filter}/>
    <div className="tools-scroll" data-gg-scroll="">{[...new Set(groups.map(([,def,category])=>category))].map(category=><div key={category}>
      <small>{category}</small>
      {groups.filter(([,def,c])=>c===category).map(([id,[icon,label]])=>
        <button key={id} data-family={catalog[id][2]} draggable onDragStart={e=>e.dataTransfer.setData('application/gektor',id)} onClick={()=>add(id)}>
          <span className="tool-symbol"><Icon name={icon}/></span><span>{label}<small>{help[id]}</small></span><Icon name="plus"/>
        </button>)}
    </div>)}
    {!entries.length&&<small>No matching tools</small>}
    </div><small>{source?'From '+source.data.label:'Choose an action or drag it onto the canvas.'}</small>
  </div>
}
export function Inspector({task,wire,edit,browse,steps,nodes,edges,name,inspect,change,checkpoint,remove,result,locked,ungroup,point,locate,connect,valid,toggle,highlight}){
  const [tab,setTab]=useState(steps?'Data':'Setup')
  const [slot,setSlot]=useState('')
  const [from,setFrom]=useState('')
  const [fieldName,setField]=useState('')
  const origin=nodes.find(n=>n.id===from)
  const note=task?.type==='note'
  const source=wire&&nodes.find(n=>n.id===wire.source)
  const target=wire&&nodes.find(n=>n.id===wire.target)
  const field=(title,key,value)=><label>{title}<Input size="sm" disabled={locked} aria-label={title} value={value}
    onFocus={checkpoint} onValueChange={v=>change({[key]:v})}/></label>
  const picker=(label,value,items,update)=><label>{label}<select disabled={locked} value={value} onChange={e=>{checkpoint();update(e.target.value)}}>
    {items.map(item=><option key={item} value={item}>{item}</option>)}</select></label>
  return <div className="wf-inspector graph-inspector" data-gg-scroll="">
    <div className="wf-heading"><Hint label="Inspect a step">Setup lists connections. Data shows the latest mock result. Select a skipped step to trace its cause.</Hint><strong>{note?'Comment':task?task.data.label:'Field mapping'}</strong>
      <Button size="sm" emphasis="minimal" iconOnly aria-label="Close inspector" onClick={()=>inspect(null)}><Icon name="close"/></Button></div>
    {note?<textarea data-gg-scroll="" aria-label="Comment" disabled={locked} value={task.data.label} onFocus={checkpoint} onChange={e=>change({label:e.target.value})}/>:
      task?<><div className="step-meta"><small>{task.data.tool}</small>
          <Button size="sm" emphasis="minimal" iconOnly aria-label="Center step" title="Center step" onClick={()=>locate(task)}><Icon name="expand"/></Button></div>
        <SegmentedControl size="sm" fullWidth label="Inspector view" value={tab} onValueChange={setTab} items={['Setup','Data','Code'].map(value=>({value,label:value}))}/>
        {tab==='Setup'&&<>
          {!locked&&<Button size="sm" onClick={edit}>Open step editor</Button>}
          {field('Step name','label',task.data.label)}
          {task.data.tool==='script_transform'?<small>Operation · {parameter(task)}</small>:field(catalog[task.data.tool][5],'param',parameter(task))}
          {['Inputs','Outputs'].map((title,i)=>{
            const list=edges.filter(e=>(i?e.source:e.target)===task.id)
            return <div key={title} className="mapping-section"><strong>{title} · {list.length}</strong>
              {list.map(e=>{
                const neighbor=nodes.find(n=>n.id===(i?e.target:e.source))
                return <div key={e.id} className="mapping-row" data-lit={highlight?.id===e.id} onMouseEnter={()=>point(e.id)} onMouseLeave={()=>point(null)}
                  onFocus={()=>point(e.id)} onBlur={()=>point(null)}>
                  <button title="Show connection" onClick={()=>inspect(e.id)}><span>{neighbor.data.label}</span>
                    <code>{e.data.pointer?.slice(1)||e.sourceHandle} → {e.targetHandle}</code></button>
                  <Button size="sm" emphasis="minimal" iconOnly aria-label={'Go to '+neighbor.data.label} title="Go to step" onClick={()=>locate(neighbor)}><Icon name="arrow-right"/></Button>
                </div>
              })}
              {!i&&!locked&&<details className="map-add"><summary>Connect input</summary>
                {picker('Destination',slot,['',...ports(task).inputs,'when','after'].filter(v=>v==='after'||!list.some(e=>e.targetHandle===v)),v=>{setSlot(v);setFrom('');setField('')})}
                {slot&&<label>Source step<select value={from} onChange={event=>{setFrom(event.target.value);setField('')}}>
                  <option value="">Choose a step</option>
                  {nodes.filter(n=>n.type==='task'&&valid({source:n.id,target:task.id,targetHandle:slot})).map(n=><option key={n.id} value={n.id}>{n.data.label}</option>)}
                </select></label>}
                {origin&&picker('Output',fieldName,['','all',...ports(origin).outputs],setField)}
                <Button size="sm" disabled={!slot||!origin||!fieldName} onClick={()=>connect({source:from,target:task.id,sourceHandle:fieldName,targetHandle:slot})}>Connect</Button>
              </details>}
            </div>
          })}
          {groupOf(task)&&<Button size="sm" emphasis="subtle" onClick={()=>toggle(groupOf(task))}>Collapse {groupOf(task)}</Button>}
        </>}
        {tab==='Data'&&(result?<><strong>{result.skipped?'Skipped · '+result.reason:result.error|| (result.pinned?'Pinned output':'Input')}</strong>
          {result.cause&&<Button size="sm" onClick={()=>locate(nodes.find(n=>n.id===result.cause))}>Trace to {name(result.cause)}</Button>}<DataTree value={result.input}/><strong>Output</strong><DataTree value={result.output}/></>:<small>{steps?'Waiting for this step…':'Run the mock to see this step’s input and output.'}</small>)}
        {tab==='Code'&&<><small>Preview JSON · read only</small><pre data-gg-scroll="x">{JSON.stringify({id:task.data.label,tool:task.data.tool,parameter:parameter(task),bindings:edges.filter(e=>e.target===task.id).map(e=>({from:name(e.source),input:e.targetHandle,pointer:e.data.pointer,kind:e.data.kind}))},null,2)}</pre></>}
        {task.data.group&&!locked&&<Button size="sm" onClick={ungroup}>Ungroup</Button>}
      </>:<>
        {!locked&&<Button size="sm" onClick={()=>browse({source:source.id,edge:wire,out:wire.sourceHandle})}><Icon name="plus"/>Insert step</Button>}
        {steps&&<><strong>Transferred value</strong><pre data-gg-scroll="x">{steps.filter(r=>r.id===wire.source).map(r=>r.error||r.reason||(wire.targetHandle==='after'?'Order only':JSON.stringify(wire.sourceHandle==='all'?r.output:r.output[wire.sourceHandle],null,2)))}</pre></>}
        <div className="wire-ends">{[source,target].map((n,i)=><button key={n.id} onClick={()=>locate(n)}>
          <small>{i?'To':'From'}</small><strong>{n.data.label}</strong><code>{i?wire.targetHandle:wire.sourceHandle}</code>
        </button>)}</div>
        {picker('Output field',wire.sourceHandle,['all',...ports(source).outputs],v=>change({pointer:v==='all'?'':'/'+v}))}
        {picker('Input field',wire.targetHandle,[...ports(target).inputs,'when','after'].filter(v=>v==='after'||v===wire.targetHandle||!edges.some(e=>e.target===target.id&&e.targetHandle===v)),v=>change({input:v,kind:v==='when'?'condition':v==='after'?'order':'data'}))}
        <small>when · condition<br/>after · execution order only</small>
        <pre data-gg-scroll="x">{JSON.stringify({kind:wire.data.kind,input:wire.targetHandle,pointer:wire.data.pointer},null,2)}</pre>
      </>}
    {!locked&&<Button size="sm" emphasis="subtle" onClick={remove}><Icon name="trash"/>Delete {note?'comment':task?'step':'connection'}</Button>}
  </div>
}
