import test from 'node:test'
import assert from 'node:assert/strict'
import {readHistory,toolEvent,verdict,prefill,finishStep,contextStats,runStats,addUsage,emptyUsage} from './events.js'

test('only the final result supplies a verdict, even when call IDs repeat',()=>{
  const past={role:'tool',call:'a',text:'old'}
  let rows=[past,{role:'tool',call:'a'}]
  const emit=(event,fields)=>rows=toolEvent(rows,{event,call_id:'a',...fields})
  emit('tool_output',{text:'one'})
  emit('tool_output',{text:'two'})
  assert.equal(rows[1].preview,'onetwo')
  emit('tool_finished')
  assert.equal(verdict(rows[1],true).finished,true)
  emit('tool_result',{status:'skipped_for_input',failed:false,text:'skipped'})
  assert.deepEqual(verdict(rows[1],false),{skipped:true})
  assert.equal(rows[1].preview,undefined)
  assert.equal(rows[0],past)
  assert.equal(verdict({status:'rejected',text:''},false).error,'rejected')
  assert.equal(verdict({},false).error,'Stopped')
})

test('child events stay on their parent after delegate_start returns',()=>{
  const rows=finishStep([{role:'assistant',streaming:true,text:'preview'}],
    {text:'final',reasoning:'thinking',tool_calls:[{id:'one'},{id:'two'}]})
  assert.deepEqual(rows.slice(0,2).map(r=>r.text),['thinking','final'])
  const started=toolEvent(rows,{event:'child',call_id:'worker-id',kind:'status',fields:{text:'running',parent_call_id:'one'}})
  const done=toolEvent(started,{event:'tool_result',call_id:'one',text:'started'})
  const result=toolEvent(done,{event:'child',call_id:'worker-id',kind:'status',fields:{text:'completed'}})
  assert.equal(result[2].child.status,'completed')
  assert.equal(result[2].text,'started')
  assert.equal(result[3].child,undefined)
})

test('prefill excludes cached prefix only for valid measured counts',()=>{
  const p={phase:'prefill',cache_known:true,prompt:90100,cached:6806,processed:32406}
  assert.equal(prefill(p).total,83294)
  assert.equal(prefill(p).done,25600)
  assert.equal(prefill({...p,processed:66}).cached,undefined)
  assert.equal(prefill({...p,estimated:true}),undefined)
  assert.equal(prefill({...p,cache_known:false}).cached,undefined)
  const budget={event:'prompt_budget',report:{request:1}}
  let s=contextStats(contextStats({},budget),p)
  s=contextStats(s,{phase:'request_done',cache_known:true,cached:0})
  assert.equal(contextStats(s,budget).cache,0)
  const next=contextStats(s,{...budget,report:{request:2}})
  assert.equal(next.reading,null)
  assert.equal(next.cache,null)
})

test('literal transcript examples never create calls or reasoning',async()=>{
  const text='Example\nTool call a write_file {}\nHistorical reasoning: text'
  const rows=await readHistory(async()=>({rows:[{role:'assistant',text}],total:1}),'s')
  assert.deepEqual(rows.map(r=>[r.role,r.text]),[['assistant',text]])
})

test('continuations preserve call slots, reasoning and repeated IDs across pages',async()=>{
  const calls=args=>args.map((args,i)=>({id:'a',name:'tool'+i,args}))
  const pages=[
    [{id:1,role:'system',text:''},{id:2,role:'assistant',text:'ok',reasoning:'why',tool_calls:calls(['{','']),next_offset:4}],
    [{id:2,role:'assistant',text:'',offset:4,reasoning:'?',tool_calls:calls(['}','[]'])}],
    [{id:3,role:'tool',call_id:'a',text:'second',status:'skipped_for_input'},{id:4,role:'tool',call_id:'a',text:'error: quoted',failed:false}]
  ]
  const requests=[]
  const rows=await readHistory(async(method,p)=>{
    assert.equal(method,'session.open')
    assert.equal(p.structured,true)
    requests.push([p.start,p.count,p.offset])
    return {rows:pages.shift(),total:4}
  },'s')
  assert.deepEqual(requests,[[1,10,0],[2,1,4],[3,10,0]])
  assert.deepEqual(rows.map(r=>r.text),['why?','ok','error: quoted','second'])
  assert.deepEqual(rows.slice(2).map(r=>r.args),['{}','[]'])
  assert.equal(rows[2].failed,false)
  assert.equal(verdict(rows[3],false).skipped,true)
})

test('rejected arguments and orphan results remain separate',async()=>{
  const messages=await readHistory(async()=>({total:2,rows:[
    {role:'assistant',text:'',tool_calls:[{name:'bad',id:'a',args:'{',input_error:'malformed'}]},
    {role:'tool',call_id:'a',text:'orphan'}
  ]}),'s')
  assert.equal(messages[0].failed,true)
  assert.equal(messages[0].args,'{')
  assert.equal(messages[1].text,'orphan')
})

test('a stalled continuation stops recovery instead of repeating a fragment',async()=>{
  const read=async()=>({total:1,rows:[{id:1,role:'user',text:'a',next_offset:1,offset:1}]})
  await assert.rejects(readHistory(read,'s'),/History changed/)
})

test('run counters distinguish planned calls from executed tools and unique files',()=>{
  let s=runStats({steps:0,calls:0},{event:'step',tool_calls:[{},{}]})
  assert.equal(s.files,undefined)
  s=runStats(s,{event:'outcome',outcome:'completed',tools_executed:1,files:['a','','a']})
  assert.deepEqual([s.steps,s.calls,s.executed,s.files],[1,2,1,1])
  assert.equal(runStats(s,{event:'outcome',files:null}).files,0)
})

test('request diagnostics keep retry cause and distinguish known zero cache',()=>{
  const s=runStats({},{event:'progress',retry_reason:'busy',retry_delay_ms:120})
  const done=runStats(s,{event:'progress',phase:'request_done',request:1,attempt:2,cache_known:true,cached:0,duration_ms:50})
  assert.deepEqual([done.retry,done.delay,done.attempt,done.cache,done.duration],['busy',120,2,0,50])
})

test('new turns count only their own usage, independently of session totals',()=>{
  const first={event:'usage',prompt:100,completion:5,cached:25,estimated:true}
  const second={event:'usage',prompt:200,completion:5,cached:0}
  const session=[first,second].reduce(addUsage,emptyUsage)
  const turn=runStats({},second).usage
  assert.deepEqual([session.input,session.output,session.cached,session.count,session.estimated],[300,10,25,2,true])
  assert.deepEqual([turn.input,turn.output,turn.cached,turn.count,turn.estimated],[200,5,0,1,false])
  assert.equal(turn.last,second)
  assert.equal(emptyUsage.last,undefined)
})

test('archive image references survive continuations without interpreting user text',async()=>{
  const rows=await readHistory(async(method,p)=>{
    assert.equal(method,'session.open')
    assert.ok(p.attachments)
    return {total:2,rows:p.offset?[{id:1,role:'user',offset:1,text:'b'}]:[
      {id:1,role:'user',text:'a',next_offset:1,images:[{id:'attachment:2',name:'screen.png'}]},
      {id:2,role:'user',text:'[image: fake.png]'}
    ]}
  },'tui:abc')
  assert.equal(rows[0].text,'ab')
  assert.deepEqual(rows[0].images,[{session_id:'tui:abc',attachment:'attachment:2',name:'screen.png'}])
  assert.equal(rows[1].images,undefined)
})
