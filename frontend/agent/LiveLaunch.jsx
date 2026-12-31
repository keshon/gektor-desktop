import React,{useEffect,useState} from 'react'
import {Banner} from '@ggary/react'
import {DisclosureLabel} from './DisclosureLabel'
import {Launch} from './Launch'
import {Panel} from './Panel'
const {request}=window.gektor||{}
const sampling={'Temperature':'temperature','Top P':'top_p','Top K':'top_k','Min P':'min_p','Presence penalty':'presence_penalty','Repetition penalty':'repeat_penalty'}
function fields({Profile:p},network,providers){
  const g=p.generation,i=p.identity||{},b=p.provider
  const draft={Name:p.name,Provider:b.kind,Model:b.model,'Backend URL':b.url,
    Authentication:b.key_mode==='saved'?'Saved':b.api_key_env||b.key_mode==='environment'?'Environment':'None',
    'Key variable':b.api_key_env,'Response tokens':String(g.max_tokens),Context:String(g.context_limit||'Auto'),
    'Reasoning effort':g.reasoning_effort,'Reasoning summary':g.reasoning_summary,'Your name':i.user_name,
    'Share name':i.share_user_name,Persona:i.user_persona,'Prompt preset':i.prompt_preset,
    'System prompt':i.system_prompt,'Post-history directive':i.post_history,
    'Proxy type':network.type?.toUpperCase(),'Proxy host':network.host,'Proxy port':network.port}
  for(const [key,name] of Object.entries(sampling))draft[key]=String(g.sampling?.[name]??'')
  if(g.temperature||!providers.find(item=>item.kind===b.kind)?.samplers)draft.Temperature=String(g.temperature||'')
  return draft
}
// Send the same editor sections as TUI. Go loads the source profile and preserves unedited fields.
function edits(row,before,v){
  const changed=(...keys)=>keys.some(k=>v[k]!==before[k])
  const sections={}
  if(changed('Provider','Backend URL','Model','Authentication','Key variable')){
    sections.model={kind:v.Provider,endpoint:v['Backend URL'],model:v.Model,auth:v.Authentication.toLowerCase(),'key-env':v['Key variable']}
  }
  if(changed('Provider','Response tokens','Context','Reasoning effort','Reasoning summary',...Object.keys(sampling))){
    const g=sections.generation={max:v['Response tokens'],context:v.Context}
    for(const [key,name] of Object.entries(sampling))g[name.replaceAll('_','-')]=v[key]
    if(changed('Reasoning effort'))g['reasoning-effort']=v['Reasoning effort']
    if(changed('Reasoning summary'))g['reasoning-summary']=String(v['Reasoning summary'])
  }
  if(changed('Your name','Share name','Persona'))sections.you={user:v['Your name'],'share-user-name':String(!!v['Share name']),persona:v.Persona}
  if(changed('Prompt preset','System prompt','Post-history directive'))sections.prompts={'prompt-preset':v['Prompt preset'],system:v['System prompt'],post:v['Post-history directive']}
  const update={source:row.Path,name:v.Name,sections}
  if(changed('Proxy type','Proxy host','Proxy port')){
    const type=v['Proxy type']?.toLowerCase()
    update.network=type?{type,host:v['Proxy host'],port:v['Proxy port']}:{}
  }
  return update
}
export function LiveLaunch({panel,settings,busy,close,folders,changed}){
  const [capability,vision]=useState('Unknown')
  const [data,set]=useState(null),[error,warn]=useState(null),[pending,lock]=useState(false)
  const profiles=data?.rows.map(r=>fields(r,data.network,data.providers))
  const notice=error&&<Banner tone="error" live="alert" title={error.title} onDismiss={data?()=>warn(null):undefined}>
    {error.detail&&<details><DisclosureLabel>Details</DisclosureLabel>{error.detail}</details>}
  </Banner>
  async function browseModel(current){
    warn(null)
    try{
      return await request('pickModel',{current})
    }catch(e){warn({title:'Could not open the model picker. Enter the path manually.',detail:e.message||String(e)})}
  }
  async function change(action,index,v,source){
    const row=data?.rows[index]
    const path=row?.Path||''
    if(action==='save'&&row&&!row.Editable){warn({title:'Duplicate this read-only profile under Profiles before saving.'});return false}
    lock(true);warn(null)
    try{
      const from=row?index:source
      const patch=v?edits(data.rows[from],profiles[from],v):{}
      const next=await request('profiles',{action,path,...patch})
      if(action==='delete'){
        next.path=data.path
        next.active=Math.max(0,next.rows.findIndex(r=>r.Path===data.path))
      }
      set({...next,revision:(data?.revision||0)+1})
      if(action==='save'||action==='activate'){vision('Unknown');changed()}
      return true
    }catch(e){
      const title=action==='list'?'Could not load profiles':'Could not '+action+' profile'
      warn({title,detail:e.message||String(e)})
      return false
    }
    finally{lock(false)}
  }
  useEffect(()=>{
    change('list')
    if(settings.workspace)request('agent.status').then(s=>vision(s.vision?'Supported':s.vision_known?'Unsupported':'Unknown')).catch(()=>vision('Unknown'))
  },[])
  if(!data)return <Panel title="Launch settings" close={close}>{notice||'Loading...'}</Panel>
  return <Launch live browseModel={browseModel} initialSection={{about:'About',profile:'Profiles'}[panel.command]} readOnly={data.rows.map(r=>!r.Editable)} vision={capability} providers={data.providers} key={data.revision} profiles={profiles} active={data.active}
    notice={notice} blocked={busy||pending} onSave={(i,v,source)=>change('save',i,v,source)} onRemove={i=>change('delete',i)}
    onActivate={i=>change('activate',i)} workspace={settings.workspace} onWorkspace={folders} close={close}/>
}
