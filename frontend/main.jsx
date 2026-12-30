import './desktop'
import React from 'react'
import { createRoot } from 'react-dom/client'
import '@ggary/theme-ggarry'
import './workspace.css'
import { LiveAgent } from './agent/LiveAgent'

const Workflows = React.lazy(() => import('./workflow/Workflows').then(module => ({default:module.Workflows})))
const Agent = import.meta.env.DEV ? React.lazy(() => import('./agent/Preview')) : LiveAgent
createRoot(document.getElementById('root')).render(
  <React.Suspense fallback={null}><Agent Workflows={Workflows}/></React.Suspense>
)
