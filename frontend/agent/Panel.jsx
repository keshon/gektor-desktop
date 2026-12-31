import React,{useEffect,useRef} from 'react'
import {Button,Icon,Input} from '@ggary/react'
import './panel.css'

export function Action({children,primary, ...props}){
  return <Button size="sm" emphasis={primary?'high':'minimal'} {...props}>{children}</Button>
}
export function Field({label,value,set,options,...props}){
  return <label className="op-field">{label}
    {options?<select value={value} onChange={e=>set(e.target.value)} {...props}>
      {options.map(x=><option key={x} value={x}>{x||'Inherit'}</option>)}
    </select>:<Input size="sm" value={value} onValueChange={set} {...props}/>}
  </label>
}
export function Panel({title,close,children,back}){
  const ref=useRef(null)
  useEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  useEffect(()=>{
    const root=ref.current
    root.querySelector('.op-body').scrollTop=0
    ;(root.querySelector('[data-start] input')||root.querySelector('input:not(:disabled)')||root.querySelector('button')).focus()
  },[title])
  return <dialog ref={ref} className="agent-panel" aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
    <div className="op-head">
      {back&&<Action iconOnly aria-label="All commands" onClick={back}><Icon name="arrow-left"/></Action>}
      <strong>{title}</strong>{import.meta.env.DEV&&<small>Preview</small>}
      <Action round iconOnly aria-label="Close" onClick={close}><Icon name="close"/></Action>
    </div>
    <div className="op-body" data-gg-scroll="">{children}</div>
  </dialog>
}
export function Facts({rows,compact=false}){
  return <dl className="op-facts">{Object.entries(rows).filter(([,v])=>!compact||(v!=null&&v!=='')).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v??'Unavailable'}</dd></React.Fragment>)}</dl>
}
export function Confirm({message,action,accept,cancel}){
  return <div className="op-card" role="alert"><strong>{message}</strong><div className="op-actions">
    <Action onClick={cancel}>Cancel</Action><Action primary onClick={accept}>{action}</Action>
  </div></div>
}
