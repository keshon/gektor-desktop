import React from 'react'
import {Icon} from '@ggary/react'

export function DisclosureLabel({children}){
  return <summary className="agent-disclosure"><Icon name="chevron-right"/>{children}</summary>
}
