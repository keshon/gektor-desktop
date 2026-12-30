import {DisclosureLabel} from './DisclosureLabel'
import React,{useState} from 'react'
import {Badge,Button,Icon,Input,Stack} from '@ggary/react'

const {request}=window.gektor||{}
export function Rules({rules,settings,setup,busy}){
  const [tool,setTool]=useState('write_file')
  const [resource,setResource]=useState('')
  const [decision,show]=useState('')
  async function check(e){
    e.preventDefault()
    try{show((await request('permission.check',{tool,resource})).decision)}
    catch(err){show(err.message)}
  }
  return <Stack>
    <FileReview {...{settings,setup,busy}}/>
    <small>Last matching rule wins. Unmatched calls are allowed. Plan mode and workspace restrictions still apply.</small>
    <form className="operator-actions" onSubmit={check}>
      <Input size="sm" aria-label="Tool" value={tool} onValueChange={v=>{setTool(v);show('')}}/>
      <Input size="sm" aria-label="Resource" placeholder="Path or command" value={resource} onValueChange={v=>{setResource(v);show('')}}/>
      <Button size="sm" type="submit" disabled={!tool}>Check rule</Button>
    </form>
    {decision && <strong role="status">Policy decision · {decision}</strong>}
    <table><thead><tr><th>Decision</th><th>Tool</th><th>Pattern</th></tr></thead>
      <tbody>{rules.map((r,i)=><tr key={i}><td><Badge tone={r.decision==='deny'?'error':r.decision==='allow'?'ok':'neutral'}>{r.decision}</Badge></td>
        <td>{r.tool}</td><td><code>{r.pattern}</code></td></tr>)}</tbody></table>
  </Stack>
}

export function FileReview({settings,setup,busy}){
  return <div><label className="file-review">
    <input type="checkbox" checked={!!settings.review} disabled={busy} onChange={event=>setup({review:event.target.checked})}/>
    Review file changes</label>
    <small>{busy?'Finish the current run to change settings.':'Ask before writing, patching or moving files. Shell commands use separate rules.'}</small></div>
}

export function Catalog({rows,initial}){
  const [query,filter]=useState(initial)
  const visible=rows.filter(r=>[r.Name,r.Description,r.Agent?.join(' '),r.ID].join(' ').toLowerCase().includes(query.toLowerCase()))
  return <Stack>
    <Input size="sm" aria-label="Filter" placeholder="Filter..." value={query} onValueChange={filter}/>
    {!visible.length && <p>No matching entries.</p>}
    {visible.map(r=><details className="operator-row" key={r.ID}><DisclosureLabel>{r.Name} - {r.Loading || r.Group}</DisclosureLabel>
      <p>{r.Description}</p><small>{r.Connection}</small><pre>{r.Agent?.join('\n')}</pre></details>)}
  </Stack>
}
