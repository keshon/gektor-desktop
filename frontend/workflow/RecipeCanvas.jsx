import {Hint} from './Hint'
import React,{useState,useRef,useEffect} from 'react'
import {ReactFlow,ViewportPortal,useViewport,Background,MiniMap,Handle,Position,useNodesState,useEdgesState,BaseEdge,useUpdateNodeInternals,useNodeConnections} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {Button,Icon,Menu,Input} from '@ggary/react'
import {Brand} from '../Navigation'
import './canvas.css'
import './silk.css'
import './bench.css'
import './flow.css'
import {Bench,HistoryPanel,Insert} from './Bench'
import {cable} from './cables'
import {duration,useCamera} from './camera'
const Obstacles=React.createContext([])
import {groupOf,projectGraph,lineage,lanes} from './graphLens'
import {newsroom} from './stress'


import {canLinkGraph,graphGrid} from '@ggary/react'
import {mockScenarios,catalog as tools,ports,normalize,bind,arrange,simulate,parameter} from './workflowModel'
import {Inspector,Library} from './GraphPanels'
const RunContext=React.createContext({})
const Lens=React.createContext(null)
function Fold({data}){
  const states=React.useContext(RunContext)
  const {toggle}=React.useContext(Lens)
  const progress=data.items.filter(id=>states[id]==='Done').length
  return <div className="fold-card">
    <Handle type="target" id="in" isConnectable={false} position={Position.Left}/>
    <button className="nodrag" onClick={()=>toggle(data.label)} aria-label={'Expand '+data.label}>
      <Icon name="chevron-right"/><strong>{data.label}</strong><small>{data.items.length} steps</small>
    </button>
    <div>{Object.keys(states).length?progress+' completed':data.inputs+' in · '+data.outputs+' out'}</div>
    <Handle type="source" id="out" isConnectable={false} position={Position.Right}/>
  </div>
}
const layout=[
  ['state','record_read',0,210],['fetch','http_request',0,20],
  ['prepare','script_transform',230,100],['draft','model_generate',470,20],
  ['package','script_transform',710,100],['save_draft','artifact_write',940,100],
  ['remember','record_write',1190,340],['remember_idle','record_write',470,340]
]
function node(id,tool,x,y){
  return {id,type:'task',position:{x:x*1.35,y:y*1.65},data:{tool,label:id}}
}
const initialNodes=layout.map(row=>node(...row))
const links=[
  ['state','prepare'],['fetch','prepare'],['prepare','draft','/generate','condition'],
  ['prepare','draft','/posts'],['prepare','package'],['draft','package','/data'],
  ['package','save_draft','/text'],['package','remember','/state'],
  ['save_draft','remember','','order'],['state','remember','/revision'],
  ['state','remember_idle','/revision'],['prepare','remember_idle','/idle','condition'],
  ['prepare','remember_idle','/state']
]
function connection(source,target,pointer='',kind='data'){
  return {id:crypto.randomUUID(),source,target,type:'wire',data:{kind,pointer}}
}
const initialEdges=links.map(row=>connection(...row))
function Task({id,data}){
  const [icon,label]=tools[data.tool]
  const {inputs,outputs}=ports({id,data})
  const status=React.useContext(RunContext)[id]
  const caption=data.tool==='http_request'?'GET · '+parameter({id,data}).replace(/^https?:\/\//,'').split('/')[0]:
    data.tool==='script_transform'?(parameter({id,data})==='package'?'Package draft':'Check for new posts'):
    data.tool==='model_generate'?'Summarize posts':parameter({id,data})
  const {highlight,toggle,point,browse,locked,edit,fields}=React.useContext(Lens)
  const refresh=useUpdateNodeInternals()
  React.useLayoutEffect(()=>{refresh(id)},[fields,id,refresh,inputs.join(),outputs.join()])
  const group=groupOf({id,data})
  const active=(out,field)=>out?highlight?.source===id&&highlight.sourceHandle===field:highlight?.target===id&&highlight.targetHandle===field
  const connections=useNodeConnections()
  const connected=(i,key)=>connections.some(c=>i?c.source===id&&c.sourceHandle===key:c.target===id&&c.targetHandle===key)
  return <div className="ice-task" onDoubleClick={()=>{if(!locked)edit(id)}} data-status={status} data-family={tools[data.tool][2]}>
    {!locked&&<div className="step-tools nodrag" data-terminal={!fields&&!connections.some(c=>c.source===id)}><button title="Edit step" onClick={e=>{e.stopPropagation();edit(id)}}><Icon name="edit"/></button><button title="Add next step" aria-label={'Add next step after '+data.label} onClick={e=>{e.stopPropagation();browse({source:id})}}><Icon name="plus"/></button></div>}
    {!fields&&<div className="face"><Icon name={icon}/><strong title={data.label}>{data.label}</strong><small>{status||(data.pin?'Pinned':caption)}</small></div>}
    <div className="ice-head"><span className="ice-symbol"><Icon name={icon}/></span>
      {group&&<button type="button" className="collapse-group nodrag" aria-label={'Collapse '+group+' from '+data.label} title={'Collapse '+group} onClick={e=>{e.stopPropagation();toggle(group)}}><Icon name="chevron-down"/></button>}<strong title={data.label+" · "+label}>{data.label}</strong><small title={status||label} aria-label={status}>{status||(data.pin?"Pinned":null)||({record_read:"Read",record_write:"Write",script_transform:"JS",model_generate:"AI",http_request:"HTTP",artifact_write:"File"})[data.tool]}</small></div>
    <div className="ice-fields">
      {[inputs,outputs].map((fields,i)=><div key={i}>
        {(i?['all',...fields]:['when','after',...fields]).map(field=><div key={field} className="ice-port" data-field={field} data-linked={connected(i,field)} data-lit={active(i,field)} title={field}
          onMouseEnter={()=>{
            const matches=connections.filter(c=>i?c.source===id&&c.sourceHandle===field:c.target===id&&c.targetHandle===field)
            if(matches.length===1)point(matches[0].edgeId)
          }} onMouseLeave={()=>point(null)}>
          <Handle id={field} type={i?'source':'target'} position={i?Position.Right:Position.Left}/>{field}
        </div>)}
      </div>)}
    </div>
    {data.group&&<small className="group-caption">{data.group}</small>}
  </div>
}
function Note({data}){return <div className="ice-note"><Icon name="chat"/>{data.label}</div>}
function InsertButton({id,path,browse}){
  const {edges}=React.useContext(Lens)
  const pos=React.useMemo(()=>{
    const line=document.createElementNS('http://www.w3.org/2000/svg','path')
    line.setAttribute('d',path)
    return line.getPointAtLength(line.getTotalLength()/2)
  },[path])
  const edge=edges.find(e=>e.id===id)
  return edge&&<foreignObject className="edge-insert" x={pos.x-13} y={pos.y-13} width="26" height="26"><button title="Insert step" onClick={e=>{e.stopPropagation();browse({source:edge.source,out:edge.sourceHandle,edge})}}><Icon name="plus"/></button></foreignObject>
}
function Wire({id,sourceX:x,sourceY:y,targetX:u,targetY:v,data,selected}){
  const {browse,locked}=React.useContext(Lens)
  const {boxes,dragging}=React.useContext(Obstacles)
  // Unrelated node movements must not invalidate every cable on a large graph.
  const region=boxes.filter(b=>b.right>=Math.min(x,u)-48&&b.left<=Math.max(x,u)+48)
  const shape=region.map(b=>[b.left,b.top,b.right,b.bottom].join(',')).join(';')
  // Keep the settled route in graph coordinates while both ends travel together.
  const settled=useRef(null)
  const base=dragging&&settled.current
  const rigid=base&&Math.abs((u-x)-(base.u-base.x))<.01&&Math.abs((v-y)-(base.v-base.y))<.01
  const path=React.useMemo(()=>{
    if(rigid)return base.path
    if(base){
      const lead=Math.max(36,Math.abs(u-x)*.48)
      return `M ${x} ${y} C ${x+lead} ${y} ${u-lead} ${v} ${u} ${v}`
    }
    return cable({x,y},{x:u,y:v},region,data.lane)
  },[x,y,u,v,shape,base,rigid,data.lane?.source,data.lane?.target,data.lane?.pair])
  React.useLayoutEffect(()=>{
    if(!dragging)settled.current={x,y,u,v,path}
  },[dragging,x,y,u,v,path])
  return <g transform={rigid?`translate(${x-base.x} ${y-base.y})`:undefined}>
    <BaseEdge id={id} path={path} className={'cable '+data.kind+(selected?' chosen':'')}/>
    {data.kind!=='order'&&<path d={path} className="current-flow" fill="none" pointerEvents="none"/>}{!locked&&!data.members&&<InsertButton id={id} path={path} browse={browse}/>}
  </g>
}
const nodeTypes={task:React.memo(Task),note:Note,fold:Fold},edgeTypes={wire:React.memo(Wire)}
function CanvasGrid(){
  const {zoom}=useViewport()
  return <Background {...graphGrid(zoom)} color="color-mix(in srgb, var(--graph-dot) 86%, var(--graph-group))"/>
}

export function RecipeCanvas({simple}){
  const [recipe,selectRecipe]=useState(()=>new URLSearchParams(location.search).get('recipe'))
  const stress=recipe==='newsroom', blank=recipe==='blank'
  function changeRecipe(value){
    const url=new URL(location.href)
    if(['newsroom','blank'].includes(value))url.searchParams.set('recipe',value)
    else url.searchParams.delete('recipe')
    window.history.replaceState(window.history.state,'',url)
    selectRecipe(value)
  }
  return <Editor key={recipe} {...{simple,stress,blank,changeRecipe}}/>
}
function Editor({simple,stress,blank,changeRecipe}){
  const [example]=useState(()=>blank?{nodes:[],edges:[]}:stress?newsroom():{nodes:initialNodes,edges:initialEdges})
  const key=blank?'gektor.canvas.blank.v1':stress?'gektor.canvas.newsroom.v1':'gektor.canvas.preview.v1'
  const [initial]=useState(()=>{
    try{
      const cached=JSON.parse(localStorage.getItem(key))
      if(stress&&cached&&!cached.frames&&cached.nodes.every(n=>{
        const template=example.nodes.find(t=>t.id===n.id)
        return template&&template.position.x===n.position.x&&template.position.y===n.position.y+94*(['dev','ops','lab'].indexOf(n.id.split('_')[0])<0?0:['dev','ops','lab'].indexOf(n.id.split('_')[0]))
      }))cached.nodes=cached.nodes.map(n=>({...n,position:example.nodes.find(t=>t.id===n.id).position}))
      return cached||example
    }
    catch{return example}
  })
  const [nodes,setNodes,onNodesChange]=useNodesState(initial.nodes)
  const [edges,setEdges,onEdgesChange]=useEdgesState(initial.edges.map(normalize))
  const [folded,setFolded]=useState([])
  const [hover,point]=useState(null)
  const view=React.useMemo(()=>projectGraph(nodes,edges,folded),[nodes,edges,folded])
  const toggle=React.useCallback(group=>{
    inspect(null);point(null)
    setNodes(list=>list.map(n=>n.selected?{...n,selected:false}:n))
    setEdges(list=>list.map(e=>e.selected?{...e,selected:false}:e))
    setFolded(old=>old.includes(group)?old.filter(g=>g!==group):[...old,group])
  },[])
  const [menu,popup]=useState(null)
  const [pinned,pin]=useState(null)
  const [logs,expandLogs]=useState(false)
  const [fields,showFields]=useState(false)
  const [quick,showQuick]=useState(false)
  const [library,toggleLibrary]=useState(false)
  const [detail,edit]=useState(false)

  const [log,showLog]=useState(false)
  const [savedSandbox]=useState(()=>{
    try{return !!JSON.parse(localStorage.getItem('gektor.canvas.blank.v1'))?.nodes?.length}
    catch{return false}
  })
  const sandboxLabel=(blank?nodes.length:savedSandbox)?'My recipe - resume draft':'Start from scratch'
  const [records,record]=useState(()=>{try{return JSON.parse(localStorage.getItem(key+'.runs'))||[]}catch{return []}})
  const draft=useRef(null)
  const [pending,insert]=useState(null)
  useEffect(()=>{
    if(!detail&&!pending)return
    const escape=e=>{if(e.key==='Escape'){edit(false);insert(null)}}
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[detail,pending])
  function browse(context=true){popup(null);showQuick(false);
    inspect(null);point(null);find(false);showLog(false);toggleLibrary(context)
  }
  function review(entry){
    draft.current??=snapshot()
    restore(entry);showLog(false);toggleLibrary(false)
    setRun({...entry,index:entry.steps.length})
    requestAnimationFrame(()=>requestAnimationFrame(fit))
  }
  function exit(){
    if(draft.current){restore(draft.current);draft.current=null;requestAnimationFrame(()=>requestAnimationFrame(fit))}
    setRun(null);inspect(null)
  }
  const [scenario,scenarioChange]=useState('posts')
  const [run,setRun]=useState(null)
  const [busy,working]=useState(false)
  const [message,notify]=useState('')
  const [selectMode,select]=useState(false)
  const moving=useRef(null)
  const [editingGroup,editGroup]=useState(null)
  function saveFrame(form,group){
    const name=form.elements.titleText.value.trim()
    const description=form.elements.description.value.trim()
    if(!name||(name!==group&&view.groups.has(name))){
      form.elements.titleText.setCustomValidity(name?'Name already used':'Enter a name')
      form.elements.titleText.reportValidity()
      return
    }
    checkpoint()
    setNodes(old=>old.map(n=>groupOf(n)===group?
      {...n,data:{...n.data,group:name,groupDescription:description}}:n))
    editGroup(null)
  }
  const dragFrame=useRef(null)
  function grabFrame(e,list){
    if(locked||e.button!==0)return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragFrame.current={x:e.clientX,y:e.clientY,z:api.getZoom(),positions:new Map(list.map(n=>[n.id,n.position]))}
  }
  function shiftFrame(e){
    const d=dragFrame.current
    if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
    const dx=(e.clientX-d.x)/d.z,dy=(e.clientY-d.y)/d.z
    if(!d.started){if(Math.hypot(dx,dy)<2)return;checkpoint();freeze(boxes);d.started=true}
    setNodes(old=>old.map(n=>{
      const pos=d.positions.get(n.id)
      return pos?{...n,position:{x:pos.x+dx,y:pos.y+dy}}:n
    }))
  }
  const clickTimer=useRef()
  useEffect(()=>()=>clearTimeout(clickTimer.current),[])
  const [api,init]=useState(null)
  const [search,find]=useState(false)
  const [query,filter]=useState('')
  function locate(n){
    find(false);filter('')
    setFolded(old=>old.filter(group=>group!==groupOf(n)))
    point(null)
    requestAnimationFrame(()=>{
      const width=area.current?.clientWidth||window.innerWidth
      const overlay=window.innerWidth<=980&&window.innerWidth>520?145:0
      api.setCenter(n.position.x+95+overlay/1.1,n.position.y+75+(window.innerWidth<=520?90:0),{zoom:Math.min(1.1,width/280),duration:duration(280)})
    })
    setNodes(list=>list.map(item=>({...item,selected:item.id===n.id})))
    setEdges(list=>list.map(e=>e.selected?{...e,selected:false}:e))
    inspect(n.id)
  }
  const area=useRef(null)

  useCamera(area,api)
  // Only update the editor when a detail threshold changes.
  const [detailBand,setDetailBand]=useState(2)
  const zoomLabel=useRef(null)
  const onMove=React.useCallback((_,{zoom})=>{
    if(zoomLabel.current)zoomLabel.current.textContent=Math.round(zoom*100)+'%'
    setDetailBand(zoom<.4?0:zoom<.58?1:2)
  },[])
  const [dragBoxes,freeze]=useState(null)
  const boxes=React.useMemo(()=>view.nodes.map(n=>({
    left:n.position.x+(!fields&&n.type==="task"?56:0),top:n.position.y,right:n.position.x+(!fields&&n.type==="task"?134:(n.measured?.width||n.width||190)),
    bottom:n.position.y+(!fields&&n.type==="task"?135:(n.measured?.height||n.height||150))
  })),[view,fields])
  const [focus,inspect]=useState(null)
  const [stack,history]=useState([])
  const [redo,future]=useState([])

  const fixed=nodes.find(n=>n.id===pinned)
  const task=nodes.find(n=>n.id===focus)
  const wire=edges.find(e=>e.id===focus)
  const highlight=edges.find(e=>e.id===hover)||wire
  const lens=React.useMemo(()=>({fields,edges,highlight,toggle,point,browse,locked:!!run||busy,edit:id=>{clearTimeout(clickTimer.current);inspect(id);edit(true)}}),[fields,edges,highlight,toggle,!!run,busy])
  const trace=React.useMemo(()=>task?.type==='task'||wire?lineage(edges,focus):null,[edges,focus,task?.type,wire])
  function openLink(id){
    point(null)
    setNodes(list=>list.map(n=>n.selected?{...n,selected:false}:n))
    setEdges(list=>list.map(e=>e.selected?{...e,selected:false}:e))
    const edge=edges.find(e=>e.id===id)
    if(!edge){inspect(id);return}
    const ends=nodes.filter(n=>n.id===edge.source||n.id===edge.target)
    setFolded(old=>old.filter(g=>!ends.some(n=>groupOf(n)===g)))
    inspect(id)
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const bounds=api.getNodesBounds(ends)
      const width=area.current.clientWidth-(window.innerWidth>520&&window.innerWidth<=980?290:0)
      const height=area.current.clientHeight*(window.innerWidth<=520?.56:1)
      const z=Math.max(.18,Math.min(1.1,(width-48)/bounds.width,(height-90)/bounds.height))
      api.setViewport({x:width/2-(bounds.x+bounds.width/2)*z,y:height/2-(bounds.y+bounds.height/2)*z,zoom:z},{duration:duration(260)})
    }))
  }
  function connect(c){
    if(locked||!valid(c))return
    const edge=bind(c)
    checkpoint();setEdges(list=>[...list,edge]);inspect(edge.id)
  }
  const chosen=nodes.filter(n=>n.selected&&n.type==='task')
  const locked=!!run||busy
  const last=records[0]
  const result=last?.steps.find(s=>s.error)??last?.steps.findLast(s=>!s.skipped)
  const signature=({nodes,edges})=>JSON.stringify([nodes.map(n=>[n.id,n.data]),edges.map(e=>[e.source,e.sourceHandle,e.target,e.targetHandle,e.data])])
  const lastSignature=React.useMemo(()=>last&&signature(last),[last])
  const latest=React.useMemo(()=>last&&last.scenario===scenario&&lastSignature===signature({nodes,edges})?last:null,
    [last,scenario,lastSignature,nodes,edges])
  const states=React.useMemo(()=>{
  const states={}
  const active=run??(latest&&{...latest,index:latest.steps.length})
  if(active)active.steps.forEach((step,i)=>{
    states[step.id]=i>active.index?'Waiting':i===active.index?'Running':step.skipped?'Skipped':step.error?'Failed':'Done'
  })
  return states
  },[run,latest])
  useEffect(()=>{
    if(!run||run.index>=run.steps.length)return
    const t=setTimeout(()=>setRun({...run,index:run.index+1}),650)
    return ()=>clearTimeout(t)
  },[run])
  function preview(){
    try{
      const steps=simulate(nodes,edges,scenario)
      const entry={...snapshot(),steps,scenario,time:Date.now()}
      const list=[entry,...records].slice(0,12)
      record(list)
      try{localStorage.setItem(key+'.runs',JSON.stringify(list))}catch{notify('Run history is temporary')}
      showLog(false);setRun({...entry,index:0});inspect(null);toggleLibrary(false);notify('')
    }catch(error){notify(error.message)}
  }
  async function autoLayout(){
    setFolded([])
    working(true);notify('')
    try{
      const {placed,routed}=await arrange(nodes,edges)
      checkpoint()
      const ms=duration(360),start=performance.now()
      await new Promise(resolve=>{
        function animate(now){
          const t=ms?Math.min(1,Math.max(0,(now-start)/ms)):1
          const k=t*t*(3-2*t)
          setNodes(placed.map((n,i)=>{
            const a=nodes[i].position,b=n.position
            return {...n,position:{x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}}
          }))
          if(t<1)requestAnimationFrame(animate)
          else resolve()
        }
        requestAnimationFrame(animate)
      })
      setEdges(routed);requestAnimationFrame(fit)
    }catch(e){notify(e.message)}finally{working(false)}
  }
  function group(){
    checkpoint()
    let index=1
    while(nodes.some(n=>n.data.group==='Group '+index))index++
    const label='Group '+index
    setNodes(nodes.map(n=>chosen.includes(n)?{...n,selected:false,data:{...n.data,group:label,groupDescription:""}}:n))
    inspect(null)
  }
  function ungroup(){
    checkpoint();setNodes(nodes.map(n=>n.data.group===task.data.group?{...n,data:{...n.data,group:null}}:n))
  }
  function startMove(_,n){
    checkpoint()
    // Keep unrelated cables fixed until the drop. Incident paths still follow live port coordinates.
    freeze(boxes.filter((_,i)=>view.nodes[i].id!==n.id&&!view.nodes[i].selected&&(!n.data.group||view.nodes[i].data.group!==n.data.group)))
    moving.current=n.data.group?{nodes,group:n.data.group,start:n.position}:null
  }
  function settle(_,n,dragged){
    freeze(null)
    const group=moving.current?.group
    moving.current=null
    const ids=new Set((dragged?.length?dragged:[n]).map(item=>item.id))
    setNodes(list=>{
      const movingNodes=list.filter(item=>ids.has(item.id)||(group&&item.data.group===group))
      const fixed=list.filter(item=>!movingNodes.includes(item))
      const width=item=>item.measured?.width||190
      const height=item=>item.measured?.height||150
      const free=(dx,dy)=>movingNodes.every(a=>fixed.every(b=>{
        const x=a.position.x+dx-b.position.x,y=a.position.y+dy-b.position.y
        return x>=width(b)+52||x<=-width(a)-52||y>=height(b)+32||y<=-height(a)-32
      }))
      if(free(0,0))return list
      // Translate the selection as one object to preserve its internal layout.
      for(let d=8;d<=1600;d+=8){
        for(const [x,y] of [[0,d],[0,-d],[d,0],[-d,0],[d,d],[-d,d],[d,-d],[-d,-d]]){
          if(free(x,y))return list.map(item=>movingNodes.includes(item)?
            {...item,position:{x:item.position.x+x,y:item.position.y+y}}:item)
        }
      }
      return list
    })
  }
  function move(_,n){
    const m=moving.current
    if(!m)return
    setNodes(list=>list.map(item=>{
      if(item.id===n.id||item.data.group!==m.group)return item
      const old=m.nodes.find(v=>v.id===item.id).position
      return {...item,position:{x:old.x+n.position.x-m.start.x,y:old.y+n.position.y-m.start.y}}
    }))
  }
  const name=id=>nodes.find(n=>n.id===id)?.data.label
  const snapshot=()=>({nodes,edges})
  function checkpoint(){
    history(s=>[...s.slice(-39),snapshot()])
    future([])
  }
  function restore(next){
    setFolded([]);point(null)
    setNodes(next.nodes);setEdges(next.edges);inspect(null)
  }
  function undo(){
    if(locked||!stack.length)return
    future([...redo,snapshot()]);history(stack.slice(0,-1));restore(stack.at(-1))
  }
  function repeat(){
    if(locked||!redo.length)return
    history([...stack,snapshot()]);future(redo.slice(0,-1));restore(redo.at(-1))
  }
  useEffect(()=>{
    if(!run&&!busy&&!nodes.some(n=>n.dragging)){
      try { localStorage.setItem(key,JSON.stringify({nodes,edges,frames:true})) }
      catch { notify('Browser storage unavailable. Changes are temporary.') }
    }
  },[nodes,edges,busy,run])
  function fit(){
    if(!api || !area.current)return
    if(!api.getNodes().length)return
    const box=api.getNodesBounds(api.getNodes())
    const {clientWidth:w,clientHeight:h}=area.current
    const z=Math.max(.18,Math.min(1.1,(w-76)/box.width,(h-170)/(box.height+(stress?24:100))))
    api.setViewport({x:(w-box.width*z)/2-box.x*z,y:(h-(box.height+(stress?24:100))*z)/2-box.y*z-12,zoom:z},{duration:duration(260)})
  }
  useEffect(()=>{
    if(!api)return
    let width=0
    const observer=new ResizeObserver(()=>{
      if(area.current?.clientWidth && width!==window.innerWidth){
        width=window.innerWidth
        requestAnimationFrame(fit)
      }
    })
    observer.observe(area.current)
    return ()=>observer.disconnect()
  },[api])
  function add(tool,point){
    if(locked)return
    if(library?.source&&tool!=='note'){
      const src=nodes.find(n=>n.id===library.source)
      const outputs=ports(src).outputs
      const input=tools[tool][3].find(k=>outputs.includes(k)&&(!library.out||library.out===k))
      const text=tool==='artifact_write'&&outputs.includes('data')&&(!library.out||library.out==='data')
      if(!library.edge&&(input||text)){
        create(tool,point,{...library,out:text?'data':input,input:text?'text':input})
        return
      }
      insert({...library,tool});toggleLibrary(false);return
    }
    create(tool,point||library?.point)
  }
  function create(tool,point,link){
    if(locked)return
    const box=area.current.getBoundingClientRect()
    const pos=api.screenToFlowPosition(point||{x:box.x+box.width/2-70,y:box.y+box.height/2-40})
    const id=crypto.randomUUID()
    const source=nodes.find(n=>n.id===link?.source)
    if(source)Object.assign(pos,{x:source.position.x+320,y:source.position.y})
    const shifted=link?.edge?nodes.map(n=>n.position.x>source.position.x?{...n,position:{...n.position,x:n.position.x+320}}:n):nodes
    while(shifted.some(n=>Math.abs(n.position.x-pos.x)<232 && Math.abs(n.position.y-pos.y)<208))pos.y+=220
    const next={...node(id,tool,0,0),position:pos}
    if(link?.operation)next.data.param=link.operation
    if(tool==='note'){next.type='note';next.data.label='Add a comment'}
    else {
      const base=tools[tool][1]
      next.data.label=base
      for(let i=2;nodes.some(n=>n.data.label===next.data.label);i++)next.data.label=base+' '+i
    }
    if(link){
      const updated=edges.filter(e=>e.id!==link.edge?.id)
      updated.push(bind({source:link.source,target:id,sourceHandle:link.out,targetHandle:link.input}))
      if(link.edge)updated.push(bind({source:id,target:link.edge.target,sourceHandle:link.output,targetHandle:link.edge.targetHandle}))
      setEdges(updated);insert(null)
    }
    checkpoint();setNodes([...shifted,next]);toggleLibrary(false);locate(next);if(tool!=='note')edit(true)
  }
  function valid(c,except){
    if(c.source===c.target)return false
    const remaining=edges.filter(e=>e.id!==except)
    return !remaining.some(e=>e.target===c.target&&e.targetHandle===c.targetHandle&&(c.targetHandle!=='after'||e.source===c.source)) &&
      canLinkGraph(nodes.map(n=>n.id),remaining,c)
  }
  function remove(){
    checkpoint()
    setNodes(nodes.filter(n=>n.id!==focus))
    setEdges(edges.filter(e=>![e.id,e.source,e.target].includes(focus)))
    inspect(null)
  }
  function change(data){
    if(task)setNodes(list=>list.map(n=>n.id===focus?{...n,data:{...n.data,...data}}:n))
    if(wire)setEdges(list=>list.map(e=>e.id===focus?normalize({...e,data:{...e.data,...data}}):e))
  }
  function selectAll(){
    setNodes(list=>list.map(n=>({...n,selected:n.type==='task'&&!folded.includes(groupOf(n))})))
    inspect(null)
  }
  function fitSelection(){
    if(!chosen.length)return fit()
    api.fitView({nodes:chosen,padding:.24,maxZoom:1.35,duration:duration(300)})
  }
  function openMenu(event,canvas=false){
    event.preventDefault()
    popup({canvas,x:Math.max(8,Math.min(event.clientX,window.innerWidth-220)),
      y:Math.max(8,Math.min(event.clientY,window.innerHeight-312))})
  }
  function shortcut(e){
    if(menu){if(e.key==="Escape")popup(null);return}
    if(detail||pending){if(e.key==='Escape'){edit(false);insert(null)}return}
    if(e.key==='Escape'&&log){showLog(false);return}

    if(e.key==='Escape'){select(false);expandLogs(false);showQuick(false);find(false);toggleLibrary(false);inspect(null);return}
    if(e.target.closest('input,textarea,select'))return
    if(locked)return
    if(e.target.closest('[contenteditable=true]')||library||log||search)return
    const key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
    if(!mod&&!e.altKey&&key==='/'){e.preventDefault();find(true)}
    if(!mod&&!e.altKey&&key==='f'){e.preventDefault();fitSelection()}
    if(!mod&&!e.altKey&&key==='a'){e.preventDefault();browse()}
    if(mod&&key==='a'){e.preventDefault();selectAll()}
    if(mod&&key==='g'&&chosen.length>1){e.preventDefault();group()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();e.shiftKey?repeat():undo()
    }
  }
  const displayNodes=React.useMemo(()=>view.nodes.map(n=>{
    const relevant=n.type==='fold'?n.data.items.some(id=>trace?.nodes.has(id)):trace?.nodes.has(n.id)
    const endpoint=highlight&&(n.id===highlight.source||n.id===highlight.target)
    return {...n,className:endpoint||n.id===focus?'focused-step':trace&&!relevant?'dim-step':''}
  }),[view,trace,highlight,focus])
  const visibleEdges=React.useMemo(()=>{
    const offsets=lanes(view.nodes,view.edges)
    const byId=new Map(edges.map(edge=>[edge.id,edge]))
    return view.edges.map(e=>{
      const members=e.data.members||[e.id]
      const lit=members.includes(highlight?.id)
      const relevant=members.some(id=>trace?.links.has(id))
      const crossed=members.some(id=>{
        const link=byId.get(id)
        return states[link.source]==='Done'&&['Running','Done','Failed'].includes(states[link.target])
      })
      const state=members.map(id=>byId.get(id)).map(link=>states[link.target]==='Running'?'active':states[link.source]==='Failed'||states[link.target]==='Failed'?'error':states[link.target]==='Skipped'?'skipped':'').find(Boolean)
      const cls=lit?'lit-wire':trace&&!relevant?'unrelated':run&&state?'wire-'+state:run&&crossed?'traversed':relevant?'incident':run?'unrelated':''
      return {...e,data:{...e.data,lane:offsets.get(e.id)},animated:false,className:cls}
    })
  },[view,edges,states,run,trace,highlight])
  return <div className="studio" data-fields={fields} onPointerDown={e=>{if(!e.target.closest(".context-actions"))popup(null)}} data-style="orem" data-overview={detailBand<2} data-far={detailBand===0} data-dragging={!!dragBoxes} onKeyDown={shortcut}>
    <Brand workflow inert={detail||!!pending}/>
    <div className="graph-head" data-gg-scroll="x" inert={detail||!!pending}>
      <Menu label="Recipe" items={[{value:'blank',label:sandboxLabel},{value:'newsroom',label:'Newsroom · 26 steps'},{value:'graph',label:'Moltbook draft'},{value:'simple',label:'Transform and review'}]} onSelect={v=>{if(v==='simple')simple();else changeRecipe(v)}}
        trigger={props=><Button {...props} size="sm" emphasis="minimal">{blank?'My recipe':stress?'Newsroom':'Moltbook draft'}<Icon name="chevron-down"/></Button>}/>
      <small>{run?'Mock run':'Local draft'}</small>
      <span className="head-divider" aria-hidden="true"/>
      <Button size="sm" emphasis={!log?'subtle':'minimal'} onClick={()=>{showLog(false);if(run)exit()}}>Editor</Button>
      <Button size="sm" disabled={busy} emphasis={log?'subtle':'minimal'} onClick={()=>{toggleLibrary(false);showLog(!log)}}>Executions</Button>
      <div className="wf-spacer"/>
      {!locked&&<>
        <Button size="sm" emphasis="minimal" iconOnly aria-label="Undo" title="Undo" disabled={!stack.length} onClick={undo}><Icon name="undo"/></Button>
        <Button size="sm" emphasis="minimal" iconOnly aria-label="Redo" title="Redo" disabled={!redo.length} onClick={repeat}><Icon name="redo"/></Button>
        <Button size="sm" emphasis="subtle" aria-label="Add step" onClick={()=>library?toggleLibrary(false):browse()}><Icon name="plus"/>Add step</Button>
      </>}
      <span className="head-divider" aria-hidden="true"/>
      <Button size="sm" emphasis={fields?'subtle':'minimal'} aria-pressed={fields} onClick={()=>showFields(!fields)}>{fields?'Hide ports':'Show ports'}</Button>
      <span className="head-divider" aria-hidden="true"/>
      <div className="mock-choice">
        <span>Mock data</span>
        {run?<strong>{mockScenarios[run.scenario]}</strong>:
          <Menu label="Mock scenario" items={Object.entries(mockScenarios).filter(([id])=>stress||id!=='ops failure').map(([value,label])=>({value,label}))} onSelect={scenarioChange}
            trigger={p=><Button {...p} size="sm" emphasis="minimal" aria-label={'Mock data: '+mockScenarios[scenario]} title="Choose the sample response for step tests and mock runs">{mockScenarios[scenario]}<Icon name="chevron-down"/></Button>}/>}
      </div>
    </div>
    <div data-scope="graph" data-part="root" className="graph-area" ref={area} inert={detail||!!pending} tabIndex={0} aria-label="Recipe canvas" onPointerDown={e=>{if(e.target.matches('.react-flow__pane'))e.currentTarget.focus({preventScroll:true})}} onDoubleClick={e=>{if(!locked&&e.target.matches('.react-flow__pane'))browse({point:{x:e.clientX,y:e.clientY}})}} onDragOver={e=>e.preventDefault()} onDrop={e=>{
      e.preventDefault()
      const tool=e.dataTransfer.getData('application/gektor')
      if(Object.hasOwn(tools,tool))add(tool,{x:e.clientX,y:e.clientY})
    }}>
      <Lens.Provider value={lens}><Obstacles.Provider value={{boxes:dragBoxes||boxes,dragging:!!dragBoxes}}><RunContext.Provider value={states}>
      <ReactFlow nodes={displayNodes} edges={visibleEdges}
        onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
        selectionOnDrag={selectMode} panOnDrag={selectMode?[1,2]:true} multiSelectionKeyCode={['Meta','Control']}
        nodesDraggable={!locked} nodesConnectable={!locked} edgesReconnectable={!locked}
        onSelectionDragStart={()=>{checkpoint();freeze(boxes)}} onNodeDragStart={startMove} onNodeDrag={move} onNodeDragStop={settle} onSelectionDragStop={(event,items)=>{if(items.length)settle(event,items[0],items)}}
        nodeTypes={nodeTypes} edgeTypes={edgeTypes} onInit={init} fitView={initial.nodes.length>0} fitViewOptions={{maxZoom:1.1}} minZoom={.18} maxZoom={2.2}
        onMove={onMove} onBeforeDelete={async()=>{checkpoint();inspect(null);return true}}
        zoomOnDoubleClick={false} onNodeDoubleClick={(_,n)=>{if(n.type==='task'&&!locked){inspect(n.id);edit(true)}}}
        onConnectEnd={(e,s)=>{if(!locked&&!s.isValid&&s.fromHandle?.type==='source'&&e.target.matches?.('.react-flow__pane'))browse({source:s.fromNode.id,out:s.fromHandle.id})}}
        onConnect={connect}
        isValidConnection={c=>valid(c)} onReconnect={(old,c)=>{if(valid(c,old.id)){checkpoint();setEdges(edges.map(e=>e.id===old.id?{...bind(c),id:e.id}:e))}}}
        onPaneContextMenu={event=>{if(!locked)openMenu(event,true)}}
        onSelectionContextMenu={event=>{if(!locked)openMenu(event,true)}}
        onNodeContextMenu={(event,n)=>{if(locked||n.type!=='task')return;inspect(n.id);openMenu(event)}}
        onNodeClick={(event,n)=>{if(n.type==='fold'||event.target.closest('.collapse-group'))return;clearTimeout(clickTimer.current)
          if(event.detail===2&&!locked&&n.type==='task'){inspect(n.id);edit(true);return}
          const zoom=api.getZoom()
          const open=()=>{inspect(n.id);showQuick(false)
          if(!selectMode&&!event.ctrlKey&&!event.metaKey&&(zoom<.58||n.position.x*zoom+api.getViewport().x+190*zoom>window.innerWidth-310))locate(n)}
          if(!locked&&n.type==='task'&&(zoom<.58||event.clientX>window.innerWidth-320||window.innerWidth<=520))clickTimer.current=setTimeout(open,235)
          else open()
        }} onEdgeMouseEnter={(_,e)=>point(e.data.members?.[0]||e.id)} onEdgeMouseLeave={()=>point(null)}
        onEdgeClick={(_,e)=>{if(e.data.members){toggle((e.source.startsWith('fold:')?e.source:e.target).slice(5));return} openLink(e.id)}} onPaneClick={()=>{inspect(null);point(null);find(false)}}
        deleteKeyCode={locked||detail||pending?null:['Backspace','Delete']} zoomOnScroll={false} zoomOnPinch={false} >
        <ViewportPortal>{[...view.groups].map(([group,list])=>{
          if(folded.includes(group))return null
          const x=Math.min(...list.map(n=>n.position.x))-20,y=Math.min(...list.map(n=>n.position.y))-56
          const width=Math.max(...list.map(n=>n.position.x+210))-x
          const height=Math.max(...list.map(n=>n.position.y+(fields?n.measured?.height||150:128)))-y+10
          const failed=list.filter(n=>states[n.id]==='Failed').length
          return <div key={group} className="branch-frame" style={{left:x,top:y,width,height}}>
            {editingGroup===group&&!locked?<form className="frame-editor nodrag nopan"
              onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')editGroup(null)}}
              onSubmit={e=>{e.preventDefault();saveFrame(e.currentTarget,group)}}
              onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))saveFrame(e.currentTarget,group)}}>
              <input autoFocus aria-label="Group name" name="titleText" maxLength={36} defaultValue={group} onChange={e=>e.target.setCustomValidity('')}/>
              <input aria-label="Group description" placeholder="Add description" name="description" maxLength={100} defaultValue={list[0].data.groupDescription}/>
              <button type="submit" style={{display:'none'}}/>
            </form>:<div className="frame-heading nodrag nopan" onDoubleClick={e=>{e.stopPropagation();if(!locked)editGroup(group)}}><button title={'Collapse '+group} aria-label={'Collapse '+group} onClick={()=>toggle(group)}><Icon name="chevron-down"/></button>
            <div className="frame-grip" title={locked?group:'Drag to move '+group+' - Double-click to edit'} onPointerDown={e=>grabFrame(e,list)} onPointerMove={shiftFrame} onLostPointerCapture={()=>{dragFrame.current=null;freeze(null)}}>{group}<span>{list.length} steps{failed?' · '+failed+' failed':''}</span>{list[0].data.groupDescription&&<small>{list[0].data.groupDescription}</small>}</div></div>}
          </div>
        })}</ViewportPortal>
        <CanvasGrid/>
        {nodes.length>0&&<MiniMap width={138} height={84} pannable zoomable nodeColor="var(--ggarry-border-control)" nodeBorderRadius={6}/>}
      </ReactFlow>
      </RunContext.Provider></Obstacles.Provider></Lens.Provider>
      {nodes.length>0&&<div className="launch"><Button size="sm" emphasis="high" disabled={busy||!nodes.some(n=>n.type==="task")} onClick={()=>{showLog(false);run?exit():preview()}}><Icon name={run?'stop':'play'}/>{busy?'Layout…':run?'Back to editor':'Run mock'}</Button></div>}
      {menu?.canvas&&<div className="context-actions" data-gg-scroll="" style={{left:menu.x,top:menu.y}}>
        {[
          ['Add step','A',()=>browse()],
          ['Select all','Ctrl / Cmd + A',selectAll],
          [chosen.length?'Fit selection':'Fit canvas','F',fitSelection],
          ...(chosen.length>1?[['Group selection','Ctrl / Cmd + G',group]]:[]),
          ['Auto layout','',autoLayout]
        ].map(([label,key,act])=><button key={label} onClick={()=>{popup(null);act()}}>{label}<small>{key}</small></button>)}
      </div>}
      {menu&&!menu.canvas&&task&&<div className="context-actions" data-gg-scroll="" style={{left:menu.x,top:menu.y}}>
      {Object.entries({'Open step':()=>edit(true),'Quick settings':()=>showQuick(true),...(task.data.tool!=='script_transform'?{'Focus parameter':()=>{pin(task.id);showQuick(false)}}:{}),'Add next step':()=>browse({source:task.id}),'Duplicate':()=>{checkpoint();const copy={...task,id:crypto.randomUUID(),data:{...task.data,label:task.data.label+' copy'},position:{...task.position,y:task.position.y+220}};setNodes([...nodes,copy]);locate(copy)},'Auto layout':autoLayout,'Delete step':remove}).map(([label,action])=><button key={label} onClick={()=>{popup(null);action()}}>{label}</button>)}</div>}
      {!nodes.length&&!library&&<div className="empty-start"><Button onClick={()=>browse()}><Icon name="plus"/>Add first step</Button><small>Try HTTP request → Generate → Write artifact</small></div>}
      {log&&<HistoryPanel {...{records,review}} close={()=>showLog(false)}/>}
      {library&&<Library source={nodes.find(n=>n.id===library.source)} context={library} add={add} close={()=>toggleLibrary(false)}/>}
      {message&&<div className="graph-message" role="alert">{message}</div>}
      {!locked&&nodes.length>0&&<div className="ice-actions">
        <Button size="sm" emphasis="minimal" iconOnly round aria-label="Auto layout" title="Auto layout" onClick={autoLayout}><Icon name="columns"/></Button>
        <Button size="sm" emphasis={selectMode?'subtle':'minimal'} iconOnly round aria-pressed={selectMode} aria-label="Box select" title="Box select · Shift + drag" onClick={()=>select(!selectMode)}><Icon name="expand"/></Button>
        <Button size="sm" emphasis="minimal" iconOnly round aria-label="Comment" title="Comment" onClick={()=>create('note')}><Icon name="chat"/></Button>
        {chosen.length>1&&<Button className="group-selection" size="sm" onClick={group}>Group {chosen.length}</Button>}
      </div>}
      {run&&<RunStrip {...{run,setRun,states,name,focus}} jump={id=>locate(nodes.find(n=>n.id===id))}/>}
      {nodes.length>0&&<div className="graph-info">
        <Button size="sm" emphasis="minimal" aria-label="Find step" onClick={()=>find(!search)}><Icon name="search"/>{nodes.filter(n=>n.type==='task').length} step{nodes.filter(n=>n.type==='task').length===1?'':'s'} · {edges.length} link{edges.length===1?'':'s'}</Button>
        {run?<Hint label="Run progress">Blue is running, teal is done, red failed and grey is waiting or skipped. Pick a segment to inspect it. Open the step list for exact states.</Hint>:<Hint label="Canvas shortcuts">A adds a step, / searches, F fits the selection or canvas. Shift-drag to select, Ctrl/Cmd+G to group. Double-click a step to edit it. Use + to continue, right-click for actions or turn on Ports to wire individual fields. Drag a group title to move it, double-click to edit, or use the chevron to fold.</Hint>}
      </div>}
      {search && <div className="graph-search" data-gg-scroll="">
        <Input autoFocus size="sm" aria-label="Search steps" value={query} onValueChange={filter} placeholder="Find step or tool…"/>
        {nodes.filter(n=>(n.data.label+' '+n.data.tool).toLowerCase().includes(query.toLowerCase())).map(n=>
          <button key={n.id} className="graph-link" onClick={()=>locate(n)}>{n.data.label}<small>{n.data.tool}</small></button>)}
      </div>}
      {nodes.length>0&&<div className="graph-controls">
        {view.groups.size>0&&<Button size="sm" emphasis="minimal" aria-label={folded.length?'Expand groups':'Collapse groups'} title={folded.length?'Expand groups':'Collapse groups'} onClick={()=>{inspect(null);setFolded(folded.length?[]:[...view.groups.keys()]);requestAnimationFrame(()=>requestAnimationFrame(fit))}}><Icon name={folded.length?'expand':'collapse'}/><span className="groups-label">Groups</span></Button>}
        {[[ 'minus','Zoom out',()=>api.zoomOut({duration:duration(220)}) ],['plus','Zoom in',()=>api.zoomIn({duration:duration(220)})],['expand','Fit canvas',fit],['refresh',blank?'Clear canvas':'Restore example',()=>{checkpoint();restore({nodes:example.nodes,edges:example.edges.map(normalize)});requestAnimationFrame(fit)}]].map(([icon,label,click],i)=><React.Fragment key={icon}>
          {i===1 && <button className="action" onClick={()=>api.zoomTo(1,{duration:duration(220)})}><span ref={zoomLabel}>{Math.round((api?.getZoom()??1)*100)}%</span></button>}
          <Button size="sm" emphasis="minimal" iconOnly aria-label={label} title={label} disabled={locked&&icon==='refresh'} onClick={click}><Icon name={icon}/></Button>
        </React.Fragment>)}
      </div>}
    </div>
        {fixed&&!detail&&!pending&&!wire&&!quick&&!run&&<aside className="wf-inspector graph-inspector" data-gg-scroll="">
      <div className="wf-heading"><strong>Focus</strong><Button size="sm" iconOnly aria-label="Close focus" onClick={()=>pin(null)}><Icon name="close"/></Button></div>
      <button className="graph-link" onClick={()=>locate(fixed)}>{fixed.data.label}<Icon name="expand"/></button>
      <label>{tools[fixed.data.tool][5]}<textarea data-gg-scroll="" value={parameter(fixed)} onFocus={checkpoint} onChange={e=>setNodes(nodes.map(n=>n===fixed?{...n,data:{...n.data,param:e.target.value}}:n))}/></label>
      <Button size="sm" onClick={()=>{inspect(fixed.id);edit(true)}}>Open step</Button>
    </aside>}
    <div className="bottom-log"><button onClick={()=>expandLogs(!logs)} aria-expanded={logs}><Icon name={logs?'chevron-down':'chevron-right'}/>Logs · {run?run.index+' / '+run.steps.length:records.length+(records.length===1?' run':' runs')}</button>
      {!run&&result&&<button className="last-result" onClick={()=>{review(last);inspect(result.id);expandLogs(false)}}><Icon name={result.error?'close':'check'}/>{result.error?'Last run failed':'Last run complete'} - View result<Icon name="chevron-right"/></button>}
      {logs&&<div data-gg-scroll="">{(run?.steps.slice(0,run.index)||records[0]?.steps||[]).map(r=><button key={r.id} onClick={()=>{const n=nodes.find(n=>n.id===r.id);if(n){locate(n);showQuick(true)}}}>{name(r.id)||r.id} · {r.error||r.reason||'Done'}</button>)}{!run&&!records.length&&<small>Run a mock to see step results.</small>}</div>}</div>
    {pending&&<Insert {...{pending,nodes,create}} close={()=>insert(null)}/>}
    {detail&&task&&<Bench key={focus} pin={pin} next={()=>{edit(false);browse({source:task.id})}} {...{task,nodes,edges,scenario,change,checkpoint,setEdges,valid,locate}} close={()=>edit(false)}/>}
    {!detail&&!pending&&(wire||task&&(run||quick||task.type==="note"))&&<Inspector key={focus+String(!!run)} edit={()=>edit(true)} browse={browse} steps={run?.steps.slice(0,run.index)} {...{task,wire,nodes,edges,name,change,checkpoint,remove,locked,ungroup,point,locate,connect,valid,toggle,highlight}} inspect={openLink}
      result={run?.steps.slice(0,run.index).find(r=>r.id===focus)}/>}
  </div>
}

function RunStrip({run,setRun,states,name,focus,jump}){
  const [expanded,show]=useState(false)
  const strip=useRef(null)
  useEffect(()=>{
    if(!expanded)return
    const dismiss=e=>{if(!strip.current?.contains(e.target))show(false)}
    document.addEventListener('pointerdown',dismiss)
    return ()=>document.removeEventListener('pointerdown',dismiss)
  },[expanded])
  const {steps,index}=run
  const failure=steps.slice(0,index).find(r=>r.error)
  const current=steps[index]
  const at=steps.findIndex(r=>r.id===focus)
  const cursor=at<0?Math.min(index,steps.length-1):at
  return <section ref={strip} className="run-strip" onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
    {expanded&&<div className="step-list" data-gg-scroll="">{steps.map((r,i)=><button key={r.id} aria-current={cursor===i} onClick={()=>{jump(r.id);show(false)}}><span>{i+1}</span>{name(r.id)}<small data-status={states[r.id]}>{states[r.id]}</small></button>)}</div>}
    <div className="track">{steps.map((r,i)=><button key={r.id} title={name(r.id)+' · '+states[r.id]} aria-label={name(r.id)+' · '+states[r.id]} aria-pressed={focus===r.id} data-status={states[r.id]} onClick={()=>jump(r.id)}/>)}</div>
    <div className="strip-row">
      <button disabled={!cursor} aria-label="Previous step" onClick={()=>jump(steps[cursor-1].id)}><Icon name="chevron-left"/></button>
      <button aria-expanded={expanded} onClick={()=>show(!expanded)}><span>{index} / {steps.length}</span><b>{current?name(current.id):failure?'Run failed':'Finished'}</b><Icon name="chevron-down"/></button>
      <button disabled={cursor===steps.length-1} aria-label="Next step" onClick={()=>jump(steps[cursor+1].id)}><Icon name="chevron-right"/></button>
      {failure&&<button className="failure" onClick={()=>jump(failure.id)}>Find failure</button>}
      {current&&<button onClick={()=>setRun({...run,index:steps.length})}>Finish mock</button>}
    </div>
  </section>
}
