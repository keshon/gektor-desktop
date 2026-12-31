// Only packaged builds have a Wails host. Vite dev keeps the browser fixtures.
if (import.meta.env.PROD) {
  document.documentElement.dataset.mode=localStorage.getItem('agent-theme')||'light'
  const path = '/wails/runtime.js'
  const runtime = import(/* @vite-ignore */ path)
  const agent = 'github.com/keshon/gektor-desktop/internal/desktop.Agent.'
  window.gektor = {
    async request(method, params = {}) {
      const {Call,Application} = await runtime
      if(method==='quit')return Application.Quit()
      if(method==='search')return Call.ByName(agent+'Search',params.query)
      if (method === 'steps') return Call.ByName(agent+'SetStepLimit',params.steps)
      if (method === 'library') return Call.ByName(agent+'Library')
      if (method === 'selectSession') return Call.ByName(agent+'SelectSession',params.id)
      if (method === 'pickModel') return Call.ByName(agent+'PickModel',params.current)
      if (method === 'pickFile') return Call.ByName(agent+'PickFile')
      if (method === 'reference') return Call.ByName(agent+'Reference',params.remove || '',params.add||'')
      if (method === 'settings') {
        return Call.ByName(agent+'Configure', !!params.browse, params.plan ?? null, params.review ?? null)
      }
      return Call.ByName(agent+'Request', method, params)
    },
    subscribe(handler) {
      let off, closed = false
      runtime.then(({Events}) => {
        if (!closed) off = Events.On('agent-event', event => handler(event.data))
      })
      return () => { closed = true; off?.() }
    }
  }
}
