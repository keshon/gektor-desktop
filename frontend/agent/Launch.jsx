import {Select,Switch,Badge,Icon,Popover,Input,Banner} from '@ggary/react'
import {Pick,WorkspacePanel,GroupTitle,PathLabel} from './WorkspacePanel'
import React,{useState} from 'react'
import {DisclosureLabel} from './DisclosureLabel'
import {Action,Field,Confirm,Facts} from './Panel'

export const exampleProfile={Name:'Default',Provider:'OpenAI',Model:'GPT-5.4','Backend URL':'https://api.example.invalid/v1',Authentication:'Environment','Key variable':'OPENAI_API_KEY','Response tokens':'4096',Context:'64000',Vision:true}
const sampling=['Temperature','Top P','Top K','Min P','Presence penalty','Repetition penalty']
const choices={Provider:['OpenAI','Local','Anthropic'],Authentication:['None','Environment','Saved'], 'Proxy type':['','HTTP','HTTPS','SOCKS5'],'Reasoning effort':['','low','medium','high']}
const toggles=['Vision','Share name','Reasoning summary']
const positive=v=>/^[1-9]\d*$/.test(v)&&Number.isSafeInteger(+v)
function validate(d,profiles,selected){
  if(!d.Name.trim()||profiles.some((p,i)=>i!==selected&&p.Name===d.Name.trim()))return 'Choose a unique profile name.'
  if(!d.Model.trim()||!URL.canParse(d['Backend URL'])||!/^https?:\/\//i.test(d['Backend URL']))return 'Enter a model and an HTTP or HTTPS backend URL.'
  if(d.Authentication==='Environment'&&!/^[A-Za-z_][A-Za-z_0-9]*$/.test(d['Key variable']))return 'Enter an environment variable name.'
  if(!positive(d['Response tokens'])||!(d.Context==='Auto'||positive(d.Context)&&+d.Context>=+d['Response tokens']))return 'Check response tokens and context size. Use Auto or a larger context.'
  if(d['Proxy type']&&(!d['Proxy host']||!positive(d['Proxy port'])||+d['Proxy port']>65535))return 'Check the proxy host and port.'
  for(const name of sampling){
    const v=d[name]
    if(v==null||v==='')continue
    if(!v.trim()||!Number.isFinite(+v)||name!=='Presence penalty'&&+v<0||['Top P','Min P'].includes(name)&&+v>1||name==='Top K'&&!Number.isInteger(+v))return 'Invalid '+name
  }
}
function ModelPicker({disabled,load,select}){
  const [open,show]=useState(false)
  const [models,setModels]=useState(null)
  const [error,warn]=useState('')
  const [query,filter]=useState('')
  const pending=React.useRef(null)
  function toggle(next){
    show(next)
    pending.current=null
    if(!next)return
    filter('');warn('');setModels(null)
    const request=load()
    pending.current=request
    request.then(items=>{
      if(pending.current===request)setModels(items||[])
    }).catch(e=>{
      if(pending.current===request)warn(e.message||String(e))
    })
  }
  const matches=models?.filter(id=>id.toLowerCase().includes(query.trim().toLowerCase()))
  return <Popover compact open={open} onOpenChange={toggle} title="Available models" closeButton placement="bottom-end"
    trigger={button=><Action {...button} iconOnly emphasis="low" aria-label="List available models" title="List available models"
      disabled={disabled}><Icon name="list"/></Action>}>
    <div className="model-options">
      {error?<Banner tone="error" live="alert" title="Could not list models. Enter the ID manually.">
        <details><DisclosureLabel>Details</DisclosureLabel>{error}</details>
      </Banner>:!models?<small role="status">Loading models...</small>:!models.length?
        <small role="status">No models reported. Enter the ID manually.</small>:<>
        <Input size="sm" autoFocus aria-label="Filter models" placeholder="Filter models" value={query} onValueChange={filter}/>
        <div data-gg-panel-list="" data-gg-scroll="">
          {matches.map(id=><button type="button" key={id} onClick={()=>{select(id);toggle(false)}}>{id}</button>)}
          {!matches.length&&<small role="status">No matching models</small>}
        </div>
      </>}
    </div>
  </Popover>
}

export function Launch({initialSection='Model connection',readOnly,discoverModels,vision,providers,live,notice,profiles,active,blocked,onSave,onRemove,onActivate,workspace,onWorkspace,close}){
  const [selected,select]=useState(active)
  const [source,duplicateFrom]=useState(active)
  const [draft,set]=useState(profiles[active])
  const [confirm,ask]=useState(false)
  const dirty=JSON.stringify(profiles[selected])!==JSON.stringify(draft)
  const error=live?null:validate(draft,profiles,selected)
  const pick=i=>{select(i);set(profiles[i]);ask(false)}
  const change=k=>v=>set({...draft,[k]:v})
  const [section,go]=useState(initialSection)
  const disabled=blocked||!!readOnly?.[selected]
  const [leaving,leave]=useState(false)
  const sectionsList=['Model connection','Response settings','Identity and persona','Agent instructions','Network','Workspace','Profiles','About']
  const description={
    Network:live?'Proxy settings apply to all GEKTOR launches.':'Leave the proxy unset to use the environment.',
    Workspace:'Manage the working folder and read-only references for this session.'
  }
  const route=providers?.find(p=>p.kind===draft.Provider)
  const groups={
    'Model connection':[
      [null,['Provider','Model','Backend URL']],
      route?.account?['Account sign-in',[],'Uses your signed-in account.']:['Authentication',['Authentication','Key variable'],'Environment reads a named variable. Enter its name here, never the API key itself.'],
      [null,['Vision']]
    ],
    'Response settings':[
      ['Generation',['Response tokens','Context'],'Context includes the prompt and response. Use Auto for the model default.'],
      ...(!route||route.sampling?[['Sampling',route&&!route.samplers?['Temperature']:sampling,
        route&&!route.samplers?'Leave blank or use zero for the backend default.':'Blank fields inherit server values. Entering zero explicitly overrides the default.']]:[]),
      ...(!route||route.reasoning?[['Reasoning',['Reasoning effort','Reasoning summary'],'Availability depends on the selected model.']]:[])
    ],
    'Identity and persona':[[null,['Your name','Share name']],[null,['Persona']]],
    'Agent instructions':[[null,['Prompt preset','System prompt']],[null,['Post-history directive']]],
    Network:[[null,['Proxy type',...(draft['Proxy type']?['Proxy host','Proxy port']:[])]]]
  }
  const switches={
    Vision:['Image attachments',live?'Reported by the active backend.':'Allow images in messages sent to this model.'],
    'Share name':['Share name','Include your name in requests to the model.'],
    'Reasoning summary':['Reasoning summary','Request a short summary when the model supports it.']
  }
  function renderField(k){
    if(k==='Key variable'&&draft.Authentication!=='Environment')return null
    if(toggles.includes(k)){
      const [title,note]=switches[k]
      return <div key={k} className="wide work-switch">
        <div>{title}<small>{note}</small></div>
        {live&&k==="Vision"?<small>{active===selected?vision:'Check after activation'}</small>:<Switch disabled={disabled} aria-label={title} checked={!!draft[k]} onCheckedChange={change(k)}/>}
      </div>
    }
    const hints={'Post-history directive':'Extra instructions added after the conversation history.',Persona:'Describe the tone and style you prefer.'}
    if(['System prompt','Persona','Post-history directive'].includes(k))return <label className="wide op-field" key={k}>{k}
      <textarea disabled={disabled} placeholder={hints[k]} value={draft[k]??''} onChange={e=>change(k)(e.target.value)}/></label>
    const props={disabled,label:k==='Authentication'?'Method':k,value:draft[k]??'',set:change(k)}
    if(k==='Model'&&discoverModels)return <div key={k} className="work-model">
      <Field {...props}/>
      <ModelPicker disabled={disabled} load={()=>discoverModels(draft)} select={props.set}/>
    </div>
    const inherit=sampling.includes(k)
    return <div key={k} className={['Backend URL','Prompt preset','Your name','Proxy type'].includes(k)?'wide':''}>
      {choices[k]?<Pick {...props} options={live&&k==='Provider'?providers.map(p=>p.kind):choices[k]}/>:<Field {...props} placeholder={inherit?'Inherit':undefined}/>}
    </div>
  }
  async function apply(){
    if(!dirty)return onActivate(selected)
    const saved={...draft,Name:draft.Name.trim()}
    if(await onSave(selected,saved,source)===false)return
    if(selected<0)select(profiles.length)
    set(saved)
  }
  const items=profiles.map((p,i)=>({
    value:String(i),label:profiles.some((other,j)=>j!==i&&other.Name===p.Name)?p.Name+' ('+p.Model+', '+(i+1)+')':p.Name
  }))
  if(selected<0)items.push({value:'-1',label:'New profile'})
  const tools=<Select size="sm" label="Profile" fullWidth disabled={dirty} value={String(selected)}
    onValueChange={v=>pick(Number(v))} items={items}/>
  const footer=leaving?<Confirm message="Discard unsaved changes?" cancel={()=>leave(false)} accept={close} action="Discard & close"/>:<>
    {notice}{error&&<Banner tone="error" live="alert" title={error}/>}
    {blocked?<small>Settings are read-only while GEKTOR is busy.</small>:
      readOnly?.[selected]&&<small>Read-only profile. Duplicate it in Profiles to edit.</small>}
    <div className="op-actions">
      <div className="work-active">
        <Badge tone="ok">Active</Badge>
        <strong title={profiles[active].Name}>{profiles[active].Name}</strong>
        <span><PathLabel value={profiles[active].Model}/></span>
      </div>
      {dirty&&<Action onClick={()=>pick(selected<0?active:selected)}>Discard</Action>}
      {dirty||active!==selected?<Action primary disabled={blocked||!!error} onClick={apply}>{dirty?'Save & restart':'Activate & restart'}</Action>:<Action emphasis="medium" onClick={close}>Done</Action>}
    </div>
  </>
  return <WorkspacePanel title="Launch settings" icon="settings" current={section} sections={sectionsList} select={s=>{ask(false);go(s)}} tools={tools}
    subtitle={description[section]} footer={footer} close={()=>dirty?leave(true):close()}>
    {section==='About'?<Facts rows={{Application:'GEKTOR Desktop',Connection:live?'Local GEKTOR via stdio RPC':'Browser preview',
      ...(live?{'Frontend bundle':new URL(import.meta.url).pathname.split('/').pop()}:{})}}/>:section==='Workspace'?<>
      <Facts rows={{Folder:workspace}}/>
      <div><Action emphasis="medium" disabled={dirty||blocked} onClick={onWorkspace}>Manage folders</Action></div>
      {(dirty||blocked)&&<small>Save or discard changes and finish active jobs first.</small>}
    </>:section==='Profiles'?<>
      <Field disabled={disabled} label="Profile name" value={draft.Name} set={change('Name')}/>
      <div className="op-actions">
        <Action emphasis="medium" disabled={(dirty&&!live)||blocked||selected<0} onClick={()=>{duplicateFrom(selected);select(-1);set({...draft,Name:draft.Name+' copy'})}}>Duplicate</Action>
        <Action disabled={blocked||dirty||!active} onClick={async()=>{if(await onActivate(0)!==false)pick(0)}}>Follow default</Action>
        <Action destructive disabled={disabled||dirty||active===selected||selected===0} onClick={()=>ask(true)}>Delete</Action>
      </div>
      {confirm&&<Confirm message={'Delete '+draft.Name+'?'} cancel={()=>ask(false)} accept={async()=>{if(await onRemove(selected)===false)return;select(active>selected?active-1:active);set(profiles[active]);ask(false)}} action="Delete"/>}
    </>:groups[section].map(([title,keys,hint])=>
      <div className="work-group" data-group={title} key={keys[0]}>
        {title&&<GroupTitle hint={hint}>{title}</GroupTitle>}
        <div className="work-fields">
          {keys.map(renderField)}
          {!live&&title==='Authentication'&&draft.Authentication==='Saved'&&<small>Saved key · ••••••••</small>}
        </div>
      </div>)}
  </WorkspacePanel>
}
