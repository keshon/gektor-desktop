import React from 'react'
import {Button, Icon, MessageActions, Prose} from '@ggary/react'

export function Answer({children}) {
  const body=React.useRef(null)
  const [notice,setNotice]=React.useState('')
  async function copy(){
    try {
      await navigator.clipboard.writeText(body.current.innerText)
      setNotice('Copied')
    } catch {setNotice('Clipboard unavailable')}
  }
  function quote(){
    const field=body.current.closest('main').querySelector('textarea')
    const selection=window.getSelection()
    const value=selection?.toString() && body.current.contains(selection.anchorNode) && body.current.contains(selection.focusNode)
      ? selection.toString() : body.current.innerText
    field?.dispatchEvent(new CustomEvent('quote',{detail:value}))
  }
  return <div className="answer">
    <div ref={body}><Prose>{children}</Prose></div>
    <MessageActions label="Response actions">
      <Button size="sm" emphasis="minimal" iconOnly aria-label="Copy response" title="Copy response" onClick={copy}><Icon name="copy"/></Button>
      <Button size="sm" emphasis="minimal" iconOnly aria-label="Quote in reply" title="Quote selection or response" onClick={quote}><Icon name="chat"/></Button>
      <span role="status">{notice}</span>
    </MessageActions>
  </div>
}
