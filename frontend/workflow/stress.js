import {bind} from './workflowModel'

// Local fixture: three independent feeds share settings and publish one index.
export function newsroom(){
  const nodes=[],edges=[]
  function task(id,tool,x,y,param){
    nodes.push({id,type:'task',position:{x,y},data:{tool,label:id,param}})
    return id
  }
  function link(source,target,sourceHandle='all',targetHandle='after'){
    edges.push(bind({source,target,sourceHandle,targetHandle}))
  }
  const config=task('settings','record_read',0,488,'newsroom')
  const index=task('publish','artifact_write',2080,488,'index.md')
  for(const [i,feed] of ['dev','ops','lab'].entries()){
    const y=i*530
    const step=(title,type,x,dy,param)=>task(feed+'_'+title,type,x,y+dy,param)
    const fetch=step('fetch','http_request',280,0,'https://example.invalid/'+feed)
    const state=step('state','record_read',280,208,feed)
    const parse=step('parse','script_transform',580,78,'prepare')
    const write=step('draft','model_generate',890,0,'Summarize '+feed)
    const idle=step('idle','record_write',890,248,feed)
    const pack=step('pack','script_transform',1190,78,'package')
    const save=step('save','artifact_write',1480,78,feed+'.md')
    const commit=step('commit','record_write',1780,225,feed)
    link(config,fetch)
    link(config,state)
    link(fetch,parse,'posts','posts')
    link(state,parse,'all','state')
    link(parse,write,'generate','when')
    link(parse,write,'posts','posts')
    link(parse,idle,'idle','when')
    link(parse,idle,'state','state')
    link(state,idle,'revision','revision')
    link(parse,pack,'all','input')
    link(write,pack,'data','draft')
    link(pack,save,'text','text')
    link(pack,commit,'state','state')
    link(state,commit,'revision','revision')
    link(save,commit)
    link(commit,index)
  }
  return {nodes,edges}
}
