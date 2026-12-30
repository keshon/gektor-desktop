// The editable model never contains proxy steps or bundled links.
export function groupOf(n){
  return n?.data.group || (/^(dev|lab|ops)_/.test(n?.id)?n.id.split('_')[0].toUpperCase():null)
}

export function projectGraph(nodes,edges,folded){
  const groups=new Map(),alias=new Map()
  for(const node of nodes){
    const group=groupOf(node)
    if(!group)continue
    if(!groups.has(group))groups.set(group,[])
    groups.get(group).push(node)
    if(folded.includes(group))alias.set(node.id,'fold:'+group)
  }
  const visible=nodes.filter(n=>!alias.has(n.id))
  const bundles=new Map(),links=[]
  for(const edge of edges){
    const source=alias.get(edge.source)||edge.source,target=alias.get(edge.target)||edge.target
    if(source===target)continue
    if(source===edge.source&&target===edge.target){links.push(edge);continue}
    const id=JSON.stringify([source,target,alias.has(edge.source)?null:edge.sourceHandle,alias.has(edge.target)?null:edge.targetHandle])
    if(!bundles.has(id))bundles.set(id,{
      id:'bundle:'+id,type:'wire',source,target,sourceHandle:alias.has(edge.source)?'out':edge.sourceHandle,
      targetHandle:alias.has(edge.target)?'in':edge.targetHandle,selectable:false,deletable:false,reconnectable:false,
      data:{kind:edge.data.kind,members:[]}
    })
    bundles.get(id).data.members.push(edge.id)
  }
  for(const [group,items] of groups){
    if(!folded.includes(group))continue
    const id='fold:'+group
    const center=axis=>items.reduce((sum,n)=>sum+n.position[axis],0)/items.length
    const position={x:center('x'),y:center('y')+32}
    while(visible.some(n=>Math.abs(n.position.x-position.x)<225&&position.y<n.position.y+(n.measured?.height||170)+20&&position.y+108>n.position.y))position.y+=110
    visible.push({id,type:'fold',position,width:190,height:88,measured:{width:190,height:88},
      handles:[{id:'in',type:'target',position:'left',x:-3,y:39,width:10,height:10},
        {id:'out',type:'source',position:'right',x:183,y:39,width:10,height:10}],draggable:false,selectable:false,deletable:false,connectable:false,
      data:{label:group,items:items.map(n=>n.id),inputs:edges.filter(e=>alias.get(e.target)===id&&alias.get(e.source)!==id).length,
        outputs:edges.filter(e=>alias.get(e.source)===id&&alias.get(e.target)!==id).length}})
  }
  return {nodes:visible,edges:[...links,...bundles.values()],groups,alias}
}

// Traverse each direction separately so a common parent does not light up siblings.
export function lineage(edges,focus){
  const wire=edges.find(e=>e.id===focus)
  const nodes=new Set(),links=new Set()
  if(wire)links.add(wire.id)
  for(const upstream of [true,false]){
    const from=upstream?'target':'source',to=upstream?'source':'target'
    const queue=new Set([wire?wire[to]:focus])
    for(const id of queue){
      nodes.add(id)
      for(const edge of edges)if(edge[from]===id){
        links.add(edge.id)
        queue.add(edge[to])
      }
    }
  }
  return {nodes,links}
}

// Order siblings by the physical position of the opposite socket.
export function lanes(nodes,edges){
  const positions=new Map(nodes.map(n=>[n.id,n.position]))
  const groups=new Map(),result=new Map()
  for(const edge of edges){
    for(const side of ['source','target']){
      const key=[side,edge[side],edge[side+'Handle']].join(':')
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push({edge,other:positions.get(edge[side==='source'?'target':'source']),side})
    }
  }
  for(const list of groups.values()){
    if(list.length<2)continue
    list.sort((a,b)=>a.other.y-b.other.y||a.other.x-b.other.x||a.edge.id.localeCompare(b.edge.id))
    list.forEach(({edge,side},i)=>{
      const value=result.get(edge.id)||{}
      value[side]=(i-(list.length-1)/2)*Math.min(14,56/list.length)
      result.set(edge.id,value)
    })
  }
  // Spread bindings between the same two steps even when sockets differ.
  const pairs=new Map()
  for(const e of edges){
    const key=JSON.stringify([e.source,e.target])
    if(!pairs.has(key))pairs.set(key,[])
    pairs.get(key).push(e)
  }
  for(const list of pairs.values()){
    if(list.length<2)continue
    list.forEach((e,i)=>{
      const lane=result.get(e.id)||{}
      lane.pair=(i-(list.length-1)/2)*Math.min(16,54/list.length)
      result.set(e.id,lane)
    })
  }
  return result
}
