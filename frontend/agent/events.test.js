import test from 'node:test'
import assert from 'node:assert/strict'
import {toolEvent,verdict,prefill,finishStep,contextStats} from './events.js'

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
