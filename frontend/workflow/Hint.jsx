import React,{useState} from 'react'
import {createPortal} from 'react-dom'
export function Hint({label,children}){
 const [pos,place]=useState(null)
 const id=React.useId()
 function reveal(e){
   const b=e.currentTarget.getBoundingClientRect()
   place({left:Math.max(10,Math.min(innerWidth-282,b.left-80)),...(b.bottom+156<innerHeight?{top:b.bottom+7}:{bottom:innerHeight-b.top+7})})
 }
 React.useEffect(()=>{
   if(!pos)return
   const hide=()=>place(null)
   window.addEventListener('scroll',hide,true)
   return ()=>window.removeEventListener('scroll',hide,true)
 },[pos])
 return <><button type="button" className="info-tip" aria-label={label} aria-describedby={pos?id:undefined} onFocus={reveal} onClick={reveal} onMouseEnter={reveal} onMouseLeave={()=>place(null)} onBlur={()=>place(null)} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();place(null)}}}>
 <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 6v.2"/></svg></button>
 {pos&&createPortal(<div className="tip-card" role="tooltip" id={id} style={pos}><b>{label}</b>{children}</div>,document.body)}</>
}
