import {graphOrder} from '@ggary/react'

export const catalog={
  record_read:['database','Read record','Storage',['key'],['value','revision'],'Record key','feed'],
  http_request:['globe','HTTP request','Sources',['url'],['posts','status'],'Endpoint','https://example.invalid/posts'],
  script_transform:['code','Transform','Logic',['state','posts','draft','input'],['generate','idle','state','posts','text'],'Operation','prepare'],
  model_generate:['chat','Generate','AI',['posts'],['data'],'Prompt','Summarize recent posts'],
  artifact_write:['file','Write artifact','Storage',['text'],['path'],'Filename','draft.md'],
  record_write:['save','Write record','Storage',['revision','state'],['saved'],'Record key','feed']
}
export function ports(node){
  const [, , ,inputs,outputs]=catalog[node.data.tool]
  if(node.data.tool!=='script_transform')return {inputs,outputs}
  return parameter(node)==='package'?{inputs:['input','draft'],outputs:['state','text']}:
    {inputs:['posts','state'],outputs:['generate','idle','state','posts']}
}
export function parameter(n){
  return n.data.param ?? (n.id==='package'?'package':catalog[n.data.tool][6])
}
export function normalize(edge){
  const {source,target,data}=edge
  const output=data.pointer?.split('/')[1]||'all'
  const input=data.kind==='condition'?'when':data.kind==='order'?'after':
    data.input || (source==='draft'?'draft':source==='fetch'?'posts':source==='state'&&target==='prepare'?'state':output==='all'?'input':output)
  return {...edge,sourceHandle:output,targetHandle:input,data:{...data,input}}
}
export function bind(c){
  const input=c.targetHandle||'input'
  return normalize({...c,id:crypto.randomUUID(),type:'wire',data:{
    kind:input==='when'?'condition':input==='after'?'order':'data',
    input,pointer:c.sourceHandle && c.sourceHandle!=='all'?'/'+c.sourceHandle+(c.path||[]).map(k=>'/'+k.replaceAll('~','~0').replaceAll('/','~1')).join(''):''
  }})
}
export function simulate(nodes,edges,scenario,until){
  const required=new Set()
  function visit(id){
    if(required.has(id))return
    required.add(id)
    if(!nodes.find(n=>n.id===id)?.data.pin)
      edges.filter(e=>e.target===id).forEach(e=>visit(e.source))
  }
  if(until)visit(until)
  const tasks=nodes.filter(n=>n.type==='task')
  const ids=graphOrder(tasks.map(n=>n.id),edges)
  const results={}
  return ids.filter(id=>!until||required.has(id)).map(id=>{
    const n=tasks.find(t=>t.id===id)
    const input={}
    if(n.data.pin)return {id,input:{},output:n.data.pin,pinned:true}
    let skipped=false,reason,cause
    for(const edge of edges.filter(e=>e.target===id)){
      const previous=results[edge.source]
      const pointer=edge.data.pointer??(edge.sourceHandle==='all'?'':'/'+edge.sourceHandle)
      const value=pointer.split('/').slice(1).reduce((obj,part)=>{
        const key=part.replaceAll('~1','/').replaceAll('~0','~')
        return obj!=null&&Object.hasOwn(obj,key)?obj[key]:undefined
      },previous.output)
      if(!skipped&&(previous.skipped||previous.error||(edge.data.kind==='condition'&&!value))){
        cause=edge.source
        reason=previous.error|| (previous.skipped?'Previous step skipped':edge.sourceHandle+' = '+String(value))
        skipped=true
      }
      if(edge.data.kind!=='order')input[edge.data.input]=value
    }
    const param=parameter(n)
    const posts=scenario==='idle'?[]:[{title:'New release',id:42},{title:'Design notes',id:43}]
    let output={},error
    if(!skipped&&n.data.tool==='model_generate'&&!Array.isArray(input.posts))error='Connect an array to posts'
    if(!skipped&&n.data.tool==='artifact_write'&&typeof input.text!=='string'&&id!=='publish')error='Connect a string to text'
    if(!skipped&&!error)switch(n.data.tool){
      case 'record_read':output={value:{key:param,last:41},revision:7};break
      case 'http_request':
        if(scenario==='failure'||(scenario==='ops failure'&&id==='ops_fetch'))error='Mock HTTP 503'
        else output={posts,status:200,url:input.url||param}
        break
      case 'script_transform':{
        const items=input.posts?.posts??input.posts??[]
        if(!Array.isArray(items)){error='Expected a list of posts';break}
        output=param==='package'?{text:input.draft,state:input.input?.state}:
          {posts:items,generate:!!items.length,idle:!items.length,state:{last:items.at(-1)?.id??input.state?.value?.last}}
        break
      }
      case 'model_generate':output={data:param+' · '+(input.posts||[]).map?.(p=>p.title)?.join(', ')};break
      case 'artifact_write':output={path:param,content:input.text};break
      case 'record_write':output={saved:param,value:input.state,revision:Number(input.revision||0)+1};break
    }
    return results[id]={id,input,output,error,skipped,reason,cause}
  })
}

export async function arrange(nodes,edges){
  const {default:ELK}=await import('elkjs/lib/elk-api.js')
  const {default:url}=await import('elkjs/lib/elk-worker.min.js?url')
  const elk=new ELK({workerUrl:url})
  try{
    const children=nodes.filter(n=>n.type==='task').map(n=>{
      const {inputs,outputs}=ports(n)
      const sides=[['when','after',...inputs],['all',...outputs]]
      return {id:n.id,width:190,height:n.measured?.height||200,
        layoutOptions:{'elk.portConstraints':'FIXED_POS'},
        ports:sides.flatMap((fields,side)=>fields.map((field,i)=>({
          id:[n.id,side,field].join(':'),x:side*190,y:54+i*24,width:0,height:0,
          layoutOptions:{'elk.port.side':side?'EAST':'WEST'}
        })))}
    })
    const graph=await elk.layout({id:'root',layoutOptions:{
      'elk.algorithm':'layered','elk.direction':'RIGHT','elk.spacing.nodeNode':'76',
      'elk.layered.spacing.nodeNodeBetweenLayers':'100','elk.edgeRouting':'ORTHOGONAL',
      'elk.layered.crossingMinimization.strategy':'LAYER_SWEEP'
    },children,edges:edges.map(e=>({id:e.id,sources:[e.source+':1:'+e.sourceHandle],targets:[e.target+':0:'+e.targetHandle]}))})
    const placed=nodes.map(n=>{
      const pos=graph.children.find(p=>p.id===n.id)
      return pos?{...n,position:{x:pos.x,y:pos.y}}:n
    })
    return {placed,routed:edges}
  }finally{elk.terminateWorker()}
}

export const mockScenarios = {
  posts: 'New posts',
  idle: 'Empty feed',
  'ops failure': 'OPS feed error (503)',
  failure: 'All feeds fail (503)'
}
