import React from 'react'
import {Button, Icon, MessageActions, Prose, Turn} from '@ggary/react'

export function Answer({children}){
  return <MessageBlock>{body=><div ref={body}><Prose>{children}</Prose></div>}</MessageBlock>
}

export function UserTurn({children,attachment,...props}){
  const ru=props.who==='Вы'
  return <MessageBlock user ru={ru}>{body=>
    <Turn {...props} from="user">
      <div ref={body} className="raw">{children}</div>
      {attachment}
    </Turn>
  }</MessageBlock>
}

function MessageBlock({children,user=false,ru=false}) {
  const copyLabel=ru?'Копировать сообщение':user?'Copy message':'Copy response'
  const quoteLabel=ru?'Цитировать сообщение':user?'Quote message':'Quote in reply'
  const body=React.useRef(null)
  const [notice,setNotice]=React.useState('')
  React.useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>setNotice(''),1800)
    return ()=>clearTimeout(timer)
  },[notice])
  async function copy(){
    try {
      await navigator.clipboard.writeText(body.current.innerText)
      setNotice(ru?'Скопировано':'Copied')
    } catch {setNotice(ru?'Буфер обмена недоступен':'Clipboard unavailable')}
  }
  function quote(){
    const field=body.current.closest('main').querySelector('.draft textarea')
    const selection=window.getSelection()
    const value=selection?.toString() && body.current.contains(selection.anchorNode) && body.current.contains(selection.focusNode)
      ? selection.toString() : body.current.innerText
    field?.dispatchEvent(new CustomEvent('quote',{detail:value}))
  }
  return <div className="answer">
    {children(body)}
    <MessageActions label={ru?"Действия с сообщением":user?"Message actions":"Response actions"}>
      <Button size="sm" emphasis="minimal" iconOnly aria-label={copyLabel} title={copyLabel} onClick={copy}><Icon name="copy"/></Button>
      <Button size="sm" emphasis="minimal" iconOnly aria-label={quoteLabel} title={user?quoteLabel:"Quote selection or response"} onMouseDown={e=>e.preventDefault()} onClick={quote}><Icon name="chat"/></Button>
      <span role="status">{notice}</span>
    </MessageActions>
  </div>
}
