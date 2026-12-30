import React from 'react'
import {Approval,Diff,Icon} from '@ggary/react'
import {proposalRows} from './proposal'

export function Review({gate,control,decision}) {
  const rows=React.useMemo(()=>proposalRows(gate.proposal||''),[gate.proposal])
  if(gate.kind==='ask_user')return <p>{gate.prompt}</p>
  const path=gate.resource || gate.tool
  const preview=rows?<Diff path={path} rows={rows}/>:gate.proposal?<pre>{gate.proposal}</pre>:null
  if(decision)return <details data-gg-review="">
    <summary><Icon name="chevron-right"/>{decision==='approved'?'Approved':'Declined'} by you · {path || gate.kind}</summary>
    {preview || <pre>{gate.prompt}</pre>}
  </details>
  return <div data-gg-review="">
    {preview}
    <Approval state="pending" title={rows?'Apply this patch?':gate.proposal?'Allow this change?':gate.prompt}
      what={[gate.tool,gate.resource].filter(Boolean).join(' ')}
      words={{allow:rows?'Apply patch':'Allow once',deny:'Decline'}}
      onDecide={decision=>control('respond',{answer:decision==='approved'?'y':'n'})}/>
  </div>
}
