import {useEffect,useState} from 'react'
import {useMemory} from './Memory'
import {exampleProfile} from './Launch'

export function usePreviewState(workspace,waiting,decide,title){
  const [profiles,save]=useState([exampleProfile,{...exampleProfile,Name:'Offline',Provider:'Local',Model:'Local Q4',Vision:false,Authentication:'None','Backend URL':'http://localhost:8080'}])
  const [active,activate]=useState(0)
  const [jobs,updateJobs]=useState([])
  const [servers,change]=useState([{name:'Docs',url:'https://docs.example.invalid',connected:true,enabled:true,tools:['search','read']},{name:'Offline',url:'https://offline.invalid',enabled:true,connected:false,tools:[]}])
  const [pending,wait]=useState('')
  const [error,fail]=useState('')
  const [preferences,configure]=useState({policy:'Ask before changes',review:true,Files:true,Search:true,Shell:true,'Lazy loading':true,'Shell executable':'pwsh','Search executable':'rg'})
  const [spend,account]=useState({state:'Connected',mode:'Budget',amount:20,start:'',spent:3.72,updated:'Yesterday',busy:false})
  const [limits,limit]=useState({budget:0,steps:0})
  const [display,toggle]=useState({thinking:'Collapsed',sys:false,labels:true})
  const [owner,setOwner]=useState(null)
  const [phase,setStage]=useState('')
  const stage=owner===title?phase:''
  const [startedAt,start]=useState()
  const [events,log]=useState(['14:02 · Request received','14:03 · Read two files','14:03 · Patch review requested'])
  const [failed,setFailed]=useState(null)
  const failure=failed?.title===title?failed.message:''
  const setFailure=message=>setFailed(message?{title,message}:null)
  const [compact,shrink]=useState(false)
  const record=event=>log(old=>[...old,new Date().toTimeString().slice(0,8)+' · '+event])
  const running=!!stage||waiting
  const memory=useMemory(workspace,!running)
  const blocked=running||jobs.some(j=>j.running)
  function stop(){
    if(waiting)decide('stopped')
    setStage('');record('Turn stopped')
  }
  function simulate(){
    setOwner(title);setFailure('');start(Date.now());setStage('Thinking');record('Thinking')
  }
  useEffect(()=>{
    if(!phase)return
    const next={'Thinking':'Reading','Reading':'Running tools','Running tools':'Generating','Generating':''}[phase]
    const timer=setTimeout(()=>{setStage(next);record(next||'Preview completed')},2500)
    return ()=>clearTimeout(timer)
  },[phase])
  const profile=profiles[active]
  return {profile,display,toggle,limits,apply:v=>limit(old=>({...old,...v})),compact,shrink,events,record,
    stage:stage||(waiting?'Review':''),startedAt,stop,simulate,running,blocked,memory,failure,setFailure,
    launch:{profiles,active,blocked,workspace,onActivate:activate,onSave:(i,p)=>{
      save(i<0?[...profiles,p]:profiles.map((row,j)=>i===j?p:row));activate(i<0?profiles.length:i);record('Launch restarted')
    },onRemove:i=>{save(profiles.filter((_,j)=>i!==j));if(active>i)activate(active-1)}},
    processes:{jobs,stop:id=>updateJobs(jobs.map(j=>j.id===id?{...j,running:false}:j))},
    addJob:()=>updateJobs(old=>[...old,{id:old.length+1,name:'Watch probe tests',running:true,output:'Watching internal/probe/…\n18 tests passed. Waiting for changes.'}]),
    tools:{value:preferences,change:v=>configure({...preferences,...v}),blocked},
    mcp:{rows:servers,change:rows=>{change(rows);fail('')},pending,error,blocked:running,connect:item=>{
      wait(item.name);fail('')
      setTimeout(()=>{
        wait('')
        if(item.url?.includes('offline')){fail(item.name+' is unavailable. Edit the URL and retry.');return}
        change(old=>old.map(s=>s===item?{...s,connected:true,tools:['search','read']}:s))
      },800)
    }},
    spend:{value:spend,blocked,onChange:v=>account({...spend,...v}),onSync:()=>{
      account({...spend,busy:true,message:''})
      setTimeout(()=>account(v=>v.state==='Sync failure'?{...v,busy:false,message:'Sync failed. Keeping last known amount.'}:{...v,state:'Connected',busy:false,updated:'Just now',message:'Preview account refreshed.'}),850)
    }}
  }
}
