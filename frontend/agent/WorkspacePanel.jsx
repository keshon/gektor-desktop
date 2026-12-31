import React from 'react'
import {Dialog,NavRow,Select,Icon,Tooltip} from '@ggary/react'
import './workspace-panel.css'

const sectionIcons={
  'Model connection':'cloud','Response settings':'settings','Identity and persona':'user',
  'Agent instructions':'file',Network:'globe',Workspace:'folder',Profiles:'users',
  Run:'clock',Activity:'clock',Model:'cloud',Context:'chart',About:'chat','Usage & limits':'chart','API spend':'database',Session:'chat'
}

export function GroupTitle({children,hint}){
  return <div className="work-group-title">{children}
    {hint&&<Tooltip content={hint} openDelay={200} trigger={props=>
      <button {...props} type="button" aria-label={'About '+children}><Icon name="status-info"/></button>}/>}
  </div>
}

export function Pick({label,options,value,set,disabled}){
  return <Select size="sm" label={label} fullWidth disabled={disabled}
    items={options.map(item=>({label:item||'Inherit',value:item||'__inherit__'}))}
    value={value||'__inherit__'} onValueChange={v=>set(v==='__inherit__'?'':v)}/>
}

export function WorkspacePanel({title,icon,sections,current,select,close,children,tools,footer,subtitle,compact}){
  return <Dialog open size="lg" closeOnOutside={false} onOpenChange={next=>{if(!next)close()}}
    title={<span className="work-title"><Icon name={icon}/>{title}{import.meta.env.DEV&&<small>Preview</small>}</span>}>
    <div className="work-layout" data-compact={compact||undefined}>
      <nav className="work-nav" aria-label={title} data-gg-scroll="">
        {tools}
        <div className="work-links">{sections.map(section=><NavRow key={section} label={section} indicator={<Icon name={sectionIcons[section]}/>} current={section===current} onSelect={()=>select(section)}/>)}</div>
        <div className="work-mobile"><Pick label="Section" options={sections} value={current} set={select}/></div>
      </nav>
      <div className="work-main">
        <div className="work-content" data-gg-scroll="" key={current}>
          <div className="work-intro"><strong>{current}</strong>{subtitle&&<small>{subtitle}</small>}</div>
          {children}
        </div>
        {footer&&<div className="work-footer">{footer}</div>}
      </div>
    </div>
  </Dialog>
}
