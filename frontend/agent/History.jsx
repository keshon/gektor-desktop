import React from 'react'
import {Answer,UserTurn} from './Answer'
import { Approval, Badge, Failure, Icon, Stack, StepGroup, Step, Turn } from '@ggary/react'

export const projects = [
 ['Today','Probe timeout','Retry failed checks','Audit alert rules','Clean up staging logs','Canary rollout','Debug slow TLS negotiation'],
 ['Yesterday','Normalize hostnames','Review DNS errors','Add TLS fixtures','Certificate expiry report','Trace uneven load across availability zones','Set safe defaults'],
 ['Last 7 days','Refactor notification queue','Reduce probe memory','Rate limit retries','Export incident report','Split client pools','Tune worker limits','HTTP redirect loop','Check IPv6 routing','Investigate empty response bodies','Rotate fixture credentials','Port dashboard to React','Remove flaky sleeps','Validate alert thresholds'],
 ['June','Fix UTC offsets','Compact history retention','Proxy support','Test CA bundle','Offline replay','Runbook for DNS','Parse region labels','Benchmark cold starts','Chart packet loss','Shard by hostname','Review retry PR','Update dependencies','Trace dropped connections','Handle missing status','Baseline test coverage','Cache DNS results','Timeout regression','Validate webhook signatures'],
 ['May','Probe CLI','Review crawler limits','Backfill latency data','Transport interface','Audit TLS policy','Parallelize integration tests','Scaffold fixtures','Web status page','Trace sampling','First probe']
]
export const paths=['internal/probe/client.go','internal/probe/singapore.go','internal/probe/client_test.go','internal/probe/transport.go','configs/regions.yaml','reports/latency.png','reports/SG incident.md','go.mod','README.md']
const phases=[
  ['13:05','Trace the overnight alerts. Which regions actually failed?', 'I found 43 alerts. Singapore accounts for 39. The other four recovered on the first retry.', ['logs/alerts.jsonl','configs/regions.yaml','internal/alert/rules.go','internal/probe/retry.go'], 'go test ./internal/alert','PASS · 24 tests'],
  ['13:11','Compare the connection phases with Tokyo and Frankfurt.', 'DNS and TLS are stable. Most of the extra time is spent waiting for the first byte.', ['reports/sg.csv','reports/tyo.csv','reports/fra.csv','internal/probe/timings.go'], 'go run ./cmd/compare -region sg','p95 6.8s · p99 8.1s'],
  ['13:18','Have a second agent check whether the retry loop amplifies the issue.', 'The retry policy is shared. Changing it would affect every region. I would leave it alone.', ['internal/probe/backoff.go','internal/probe/retry_test.go','configs/defaults.yaml'], 'go test ./internal/probe -run Retry','PASS · 8 tests','Retry audit'],
  ['13:26','Can we reproduce this locally without contacting production?', 'The fixture loader failed because the captured response was missing. I rebuilt it from the sanitized trace.', ['fixtures/schema.json','internal/replay/load.go','reports/SG incident.md'], 'go test ./internal/replay','open fixtures/sg.json: no such file or directory',null,'ENOENT'],
  ['13:32','Use the sanitized trace and keep the real hostname out of the fixture.', 'The replay now reproduces a timeout at exactly five seconds. The fixture contains no hostnames.', ['fixtures/sg.json','internal/replay/redact.go','internal/replay/redact_test.go'],'go test ./internal/replay -count=3','PASS · 3 replays'],
  ['13:37','Check the cost of a longer timeout under load.', 'At 100 concurrent probes, peak memory stays under 40 MB. No goroutines remain after the final response.', ['benchmarks/baseline.txt','internal/pool/worker.go','internal/pool/worker_test.go','internal/probe/limits.go'],'go test -bench Probe ./internal/probe','100 workers · 38 MB peak','Load analysis'],
  ['13:44','Look for a regression in the cancellation path as well.', 'The race detector could not start in this sandbox. The ordinary cancellation tests passed. Race coverage is still unverified.', ['internal/probe/cancel.go','internal/probe/cancel_test.go','go.mod'],'go test -race ./internal/probe','-race requires cgo; enable cgo by setting CGO_ENABLED=1',null,'CGO_DISABLED'],
  ['13:51','Review the patch scope. Do not change the global client.', 'There is a separate constructor for Singapore. Only one line needs to change.', ['internal/probe/client.go','internal/probe/singapore.go','internal/probe/transport.go','configs/regions.yaml'],'go test ./internal/probe -run Client','PASS · 12 tests','Scope review'],
  ['13:57','Summarize what we can verify after the patch.', 'Run the local replay and the client tests. The race check needs a different environment.', ['internal/replay/replay_test.go','internal/probe/client_test.go','README.md'],'go test ./internal/probe -list Client','TestSingaporeClient · TestGlobalClient']
]
const excerpts = [
  ['{"region":"sg","status":504,"elapsed_ms":5001}', 'regions: [sg, tyo, fra]', 'const failureThreshold = 3', 'const retryLimit = 1'],
  ['dns,tls,first_byte\n12,74,6813','dns,tls,first_byte\n9,40,520','dns,tls,first_byte\n16,53,780','firstByte := time.Since(start)'],
  ['delay := base << attempt','func TestRetryLimit(t *testing.T) { /* … */ }','retry_limit: 1'],
  ['{"required":["status","elapsed_ms"]}','return os.ReadFile(path)','Capture redacted responses only.'],
  ['{"status":200,"elapsed_ms":6813}','delete(headers, "Host")','func TestNoHostnames(t *testing.T) { /* … */ }'],
  ['workers=100 rss_mb=38','defer workers.Done()','func TestWorkerExit(t *testing.T) { /* … */ }','const maxWorkers = 100'],
  ['defer cancel()','func TestCancel(t *testing.T) { /* … */ }','module lighthouse'],
  ['func singaporeClient() *http.Client { /* … */ }','transport := singaporeClient()','transport := globalClient()','sg: singapore'],
  ['func TestReplayTimeout(t *testing.T) { /* … */ }','func TestSingaporeClient(t *testing.T) { /* … */ }','Run tests with go test ./internal/probe']
]
export const history = phases.map(([time,question,answer,files,cmd,output,agent,error],index)=>{
  const calls=files.map((path,i)=>({name:'read_file',path,duration:42+index*7+i*19,output:excerpts[index][i]}))
  calls.push({name:'shell',path:cmd,duration:1210+index*341,output,error})
  if(error) calls.push({name:'shell',path:index===3?'go run ./cmd/redact -fixture sg':'go test ./internal/probe -run Cancel',duration:790,output:index===3?'Wrote fixtures/sg.json':'PASS · 6 tests'})
  if(agent) for(const call of calls) Object.assign(call,{agent,assignment:question,conclusion:answer})
  const review = index===3 ? {state:'approved',title:'Rebuild the local fixture',what:'go run ./cmd/redact -fixture sg',decidedAt:'13:27'}
    : index===6 ? {state:'denied',title:'Install a system compiler',what:'Install gcc',decidedAt:'13:45'} : null
  calls.forEach((call,i)=>Object.assign(call,{id:"tool-"+index+"-"+i,time}))
  return {review,time,question,answer,calls,agent,error}
})
export function Tool({call,inspect,selected}) {
  return <div className="tool">
    <Step id={call.id} name={call.name || 'read_file'} state={call.skipped||call.finished?undefined:call.pending?'running':call.error?'failed':'ok'}
      words={{pending:call.skipped?'Skipped after user input':'Awaiting result',failed:call.error||'Failed'}}
      detail={call.child?.status||call.child?.phase} streaming={!!(call.pending&&!call.finished&&call.output)} argument={call.path} output={call.output} duration={call.duration}/>
    <button className="inspect" aria-label={'Inspect '+call.path} title={selected===call?'Close inspector':'Open in inspector'} aria-controls="details" aria-expanded={selected===call} aria-pressed={selected===call} onClick={e=>inspect(selected===call?null:call,e.currentTarget)}><Icon name="expand"/></button>
  </div>
}
export const Past = React.memo(function Past({inspect,selected,density}) {
  return history.map(({time,question,answer,calls,agent,error,review},i)=><div id={'turn-'+i} key={time} className="past">
    <Stack gap="loose">
      <UserTurn who="You" time={time}>{question}</UserTurn>
      <Turn who="GEKTOR" time={time}>
        <Stack>
          {review && <Approval {...review} decidedBy="You"/>}
          <StepGroup key={density} title={agent || 'Tool calls'} open={density==="Detailed" || (density==="Standard" && !!error)}
            prefix={agent && <Badge tone="neutral">Subagent</Badge>}
            status={<><small>{calls.length} calls</small><Badge tone={error?'error':'ok'}>{error?'1 failed':'Completed'}</Badge></>}>
            {calls.map(c=><Tool key={c.path} call={c} inspect={inspect} selected={selected}/>)}
          </StepGroup>
          {error && <Failure state={i===3?'resolved':'given-up'} code={error} title={i===3?'Replay fixture missing':'Race detector unavailable'} reason={calls.at(-2).output} resolvedAt={i===3?'13:28':'13:46'}/>}
          {i===5 && <div id="steer-note" className="clarification"><strong>Steer · You</strong> Keep the test local and cap it at 100 workers.</div>}
          <Answer><p>{answer}</p></Answer>
        </Stack>
      </Turn>
    </Stack>
  </div>)
})
