import React,{useEffect,useRef} from 'react'
import {Button,Icon,Input,Dialog} from '@ggary/react'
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
export function Panel({title,close,children,back,size}){
  const body=useRef(null)
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>body.current?.querySelector('input:not(:disabled)')?.focus())
    return ()=>cancelAnimationFrame(frame)
  },[title])
  return <Dialog size={size} key={title} open closeOnOutside={false} onOpenChange={open=>{if(!open)close()}}
    title={<span className="op-head">
      {back&&<Action iconOnly aria-label="All commands" onClick={back}><Icon name="arrow-left"/></Action>}
      {title}{import.meta.env.DEV&&<small>Preview</small>}
    </span>}>
    <div ref={body} className="op-body">{children}</div>
  </Dialog>
}
export function Facts({rows,compact=false}){
  return <dl className="op-facts">{Object.entries(rows).filter(([,v])=>!compact||(v!=null&&v!=='')).map(([k,v])=><React.Fragment key={k}><dt>{k}</dt><dd>{v??'Unavailable'}</dd></React.Fragment>)}</dl>
}
export function Confirm({message,action,accept,cancel}){
  return <div className="op-card" role="alert"><strong>{message}</strong><div className="op-actions">
    <Action onClick={cancel}>Cancel</Action><Action primary onClick={accept}>{action}</Action>
  </div></div>
}
