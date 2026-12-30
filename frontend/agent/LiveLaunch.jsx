import React,{useEffect,useState} from 'react'
import {Launch} from './Launch'
import {Panel} from './Panel'
const {request}=window.gektor||{}
const sampling={'Temperature':'temperature','Top P':'top_p','Top K':'top_k','Min P':'min_p','Presence penalty':'presence_penalty','Repetition penalty':'repeat_penalty'}
function fields({Profile:p},network){
  const g=p.generation,i=p.identity||{},b=p.provider
  const draft={Name:p.name,Provider:b.kind,Model:b.model,'Backend URL':b.url,
    Authentication:b.key_mode==='saved'?'Saved':b.api_key_env||b.key_mode==='environment'?'Environment':'None',
    'Key variable':b.api_key_env,'Response tokens':String(g.max_tokens),Context:String(g.context_limit||'Auto'),
    'Reasoning effort':g.reasoning_effort,'Reasoning summary':g.reasoning_summary,'Your name':i.user_name,
    'Share name':i.share_user_name,Persona:i.user_persona,'Prompt preset':i.prompt_preset,
    'System prompt':i.system_prompt,'Post-history directive':i.post_history,
    'Proxy type':network.type?.toUpperCase(),'Proxy host':network.host,'Proxy port':network.port}
  for(const [key,name] of Object.entries(sampling))draft[key]=String(g.sampling?.[name]??(key==='Temperature'&&g.temperature||''))
  return draft
}
function encode(base,v){
  const s={...base.generation.sampling}
  for(const [key,name] of Object.entries(sampling))s[name]=v[key]===''?undefined:+v[key]
  return {version:1,name:v.Name,provider:{kind:v.Provider,url:v['Backend URL'],model:v.Model,
    key_mode:v.Authentication.toLowerCase(),api_key_env:v.Authentication==='Environment'?v['Key variable']:undefined},
    generation:{max_tokens:+v['Response tokens'],context_limit:v.Context==='Auto'?0:+v.Context,
      reasoning_effort:v['Reasoning effort'],reasoning_summary:v['Reasoning summary'],sampling:s},
    identity:{...base.identity,user_name:v['Your name'],share_user_name:v['Share name'],user_persona:v.Persona,
      prompt_preset:v['Prompt preset'],system_prompt:v['System prompt'],post_history:v['Post-history directive']}}
}
export function LiveLaunch({settings,busy,close,folders,changed}){
  const [capability,vision]=useState('Unknown')
  const [data,set]=useState(null),[error,warn]=useState(''),[pending,lock]=useState(false)
  async function change(action,index,v){
    const row=data?.rows[index]
    const path=row?.Path||''
    if(action==='save'&&row&&!row.Editable){warn('Duplicate this read-only profile under Profiles before saving.');return false}
    const type=v?.['Proxy type']?.toLowerCase()
    lock(true);warn('')
    try{
      const next=await request('profiles',{action,path,profile:v&&encode(row?.Profile||data.rows[data.active].Profile,v),
        network:type?{type,host:v['Proxy host'],port:v['Proxy port']}:{}})
      if(action==='delete'){
        next.path=data.path
        next.active=Math.max(0,next.rows.findIndex(r=>r.Path===data.path))
      }
      set(next)
      if(action==='save'||action==='activate'){vision('Unknown');changed()}
      return true
    }catch(e){warn(e.message||String(e));return false}
    finally{lock(false)}
  }
  useEffect(()=>{
    change('list')
    if(settings.workspace)request('agent.status').then(s=>vision(s.vision?'Supported':s.vision_known?'Unsupported':'Unknown')).catch(()=>vision('Unknown'))
  },[])
  if(!data)return <Panel title="Launch settings" close={close}>{error||'Loading...'}</Panel>
  return <Launch live vision={capability} providers={data.providers} key={data.rows.map(r=>r.Path).join(',')+data.active} profiles={data.rows.map(r=>fields(r,data.network))} active={data.active}
    errorMessage={error} blocked={busy||pending} onSave={(i,v)=>change('save',i,v)} onRemove={i=>change('delete',i)}
    onActivate={i=>change('activate',i)} workspace={settings.workspace} onWorkspace={folders} close={close}/>
}
