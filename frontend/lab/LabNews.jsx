import React,{useState} from 'react'
import {Icon} from '@ggary/react'
import {newsroom} from '../workflow/stress'
import {simulate,parameter,catalog} from '../workflow/workflowModel'
const original=newsroom()
const names={settings:'Настройки',publish:'Общий индекс',fetch:'Загрузить ленту',state:'Прочитать историю',parse:'Найти новые записи',draft:'Написать обзор',idle:'Отметить проверку',pack:'Собрать выпуск',save:'Сохранить выпуск',commit:'Обновить историю'}
const label=id=>names[id.split('_').at(-1)]
const groups=['DEV','OPS','LAB']
const branch=id=>id.includes('_')?id.split('_')[0].toUpperCase():''
const edges=original.edges
const positions={fetch:[0,0],state:[0,1],parse:[1,0],draft:[2,0],idle:[2,1],pack:[3,0],save:[4,0],commit:[4,1]}
const captions={posts:'Публикации',generate:'Создать обзор',idle:'Нет новых записей',state:'Состояние',last:'Последний ID',status:'Код ответа',url:'Адрес',text:'Текст',data:'Ответ модели',revision:'Версия',path:'Путь',content:'Содержимое',saved:'Ключ записи',value:'Значение',key:'Ключ',all:'Весь результат',when:'Условие',after:'Дождаться завершения',draft:'Черновик',input:'Данные'}
function Values({data}){
 return <dl>{Object.entries(data).map(([k,v])=><React.Fragment key={k}><dt>{captions[k]||k}{Array.isArray(v)&&' · '+v.length}</dt><dd className={typeof v==="object"||String(v).length>14?"wide":"short"}>{Array.isArray(v)?v.map(item=><div key={item.id}><code>#{item.id}</code> {item.title}</div>):v&&typeof v==='object'?<Values data={v}/>:typeof v==='boolean'?(v?'Да':'Нет'):String(v??'—')}</dd></React.Fragment>)}</dl>
}
export function News({mode,tick}){
 const [nodes,update]=useState(original.nodes),[scenario,change]=useState('ops failure')
 const [id,select]=useState('ops_fetch'),[fold,toggle]=useState([]),[opened,open]=useState(false)
 const [mobile,narrow]=useState(window.innerWidth<=600)
 React.useEffect(()=>{const resize=()=>narrow(window.innerWidth<=600);window.addEventListener('resize',resize);return ()=>window.removeEventListener('resize',resize)},[])
 const [query,filter]=useState('')
 const [partial,test]=useState(null)

 const [revision,invalidate]=useState(tick)
 const all=tick>revision
 const results=all?simulate(nodes,edges,scenario):partial?.tick===tick?partial.data:[]
 const result=k=>results.find(r=>r.id===k)
 const status=k=>{const r=result(k);return !r?'':r.error?'Ошибка':r.skipped?'Пропуск':'Готово'}
 const current=nodes.find(n=>n.id===id),r=result(id),tool=current.data.tool
 const go=k=>{select(k);open(true);toggle(f=>f.filter(g=>g!==branch(k)))
 requestAnimationFrame(()=>document.getElementById('lab-'+k)?.scrollIntoView({block:'nearest',inline:'nearest'}))}
 React.useEffect(()=>{if(opened||mode!==0)document.getElementById('lab-'+id)?.scrollIntoView({block:'nearest',inline:'nearest'})},[mode])
 const clear=()=>{invalidate(tick);test(null)}
 const node=n=><button key={n.id} id={'lab-'+n.id} className="job" data-state={status(n.id)} aria-pressed={id===n.id&&(mode!==0||opened)} onClick={()=>go(n.id)}>
 <Icon name={catalog[n.data.tool][0]}/><div><b>{label(n.id)}</b><small><code>{n.id}</code> <span>{status(n.id)}</span></small></div></button>
 const failure=results.find(v=>v.error)
 return <main className="news">
 <div className="workspace">
 <div className="summary"><div className="lookup"><input type="search" aria-label="Найти шаг" placeholder="Найти шаг по имени или ID" value={query} onChange={e=>filter(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')filter('');if(e.key==='Enter')e.target.nextElementSibling?.querySelector('button')?.click()}}/>
 {query&&<div data-gg-scroll="">{nodes.filter(n=>(n.id+' '+label(n.id)).toLowerCase().includes(query.toLowerCase())).map(n=><button key={n.id} onClick={()=>{filter('');go(n.id)}}>{label(n.id)} <code>{n.id}</code></button>)}<small>Совпадений больше нет</small></div>}</div>
 <select aria-label="Тестовые данные" value={scenario} onChange={e=>{change(e.target.value);clear()}}><option value="posts">Новые записи</option><option value="ops failure">Сбой ленты OPS</option><option value="idle">Нет записей</option></select>
 </div><div className="counts"><small>{results.length?(all?'Весь рецепт':''+partial.id+' и зависимости')+' · '+results.length+' из 26 · Успешно '+results.filter(v=>!v.skipped&&!v.error).length+' · Пропущено '+results.filter(v=>v.skipped).length:'26 шагов · 48 связей · Проверка не запускалась'}</small>
 {failure&&<button onClick={()=>go(failure.id)}>К ошибке · {failure.id}</button>}</div>
 <div className="map" data-gg-scroll="x"><div className="sheet">
 {node(nodes[0])}
 {groups.map(g=>{
 const list=nodes.filter(n=>branch(n.id)===g),closed=fold.includes(g)
 return <section key={g}><button className="group" aria-expanded={!closed} onClick={()=>toggle(closed?fold.filter(v=>v!==g):[...fold,g])}><Icon name={closed?'chevron-right':'chevron-down'}/>{g}<small>8 шагов</small>{failure&&branch(failure.id)===g&&<small>Ошибка</small>}</button>
 {!closed&&(mode===2?list.map(node):<div className="lane">
 <svg viewBox="0 0 1020 152" preserveAspectRatio="none">{edges.filter(e=>branch(e.source)===g&&branch(e.target)===g).map(e=>{
 const [x,y]=positions[e.source.split('_')[1]], [u,v]=positions[e.target.split('_')[1]]
 const a=x*212+172,b=y*78+29,c=u*212,d=v*78+29
 const path=u-x>1&&y===v&&y===0?'M '+(a-86)+' 58 V 68 H '+(c+86)+' V 58':x===u?'M '+(a-86)+' 58 V 78':u-x>1?'M '+a+' '+b+' Q '+(a+20)+' '+b+' '+(a+20)+' 129 Q '+(a+20)+' 142 '+(a+35)+' 142 H '+(c-35)+' Q '+(c-20)+' 142 '+(c-20)+' 122 Q '+(c-20)+' '+d+' '+c+' '+d:'M '+a+' '+b+' C '+(a+24)+' '+b+' '+(c-24)+' '+d+' '+c+' '+d
 return <path key={e.id} d={path} fill="none" stroke={[e.source,e.target].includes(id)?'#2258ed':'#97afe3'} strokeWidth="2"/>})}</svg>
 {list.map(n=>{const [x,y]=positions[n.id.split('_')[1]];return <div key={n.id} style={{gridColumn:x+1,gridRow:y+1}}>{node(n)}</div>})}</div>)}
 </section>})}
 {node(nodes[1])}</div></div></div>
 {((mode!==0&&!mobile)||opened)&&<aside><div className="row"><Icon name={catalog[tool][0]}/><div><b>{label(id)}</b><small>{id} · {catalog[tool][1]}</small></div>{(mode===0||mobile)&&<button aria-label="Закрыть" onClick={()=>open(false)}><Icon name="close"/></button>}</div>
 <div className="body" data-gg-scroll="" key={id}>
 {tool!=='script_transform'&&<label>{({http_request:'Адрес ленты',model_generate:'Инструкция',artifact_write:'Имя файла'})[tool]||'Ключ записи'}<input value={parameter(current)} onChange={e=>{update(nodes.map(n=>n.id===id?{...n,data:{...n.data,param:e.target.value}}:n));clear()}}/></label>}
 {r&&<div className="result"><b>{status(id)}</b>{r.error||r.reason?<p role="alert">{r.error||(r.reason==='Previous step skipped'?'Предыдущий шаг пропущен':r.reason)}</p>:<>{id.endsWith('_parse')&&<p className="outcome">{r.output.generate?'Есть новые записи. Следующий шаг — написать обзор.':'Новых записей нет. Осталось отметить проверку.'}</p>}<Values data={r.output}/><details><summary>Исходный JSON</summary><pre>{JSON.stringify(r.output,null,2)}</pre></details></>}
 {r.cause&&<button onClick={()=>go(r.cause)}>Причина · {r.cause}</button>}</div>}
 {['Входящие связи','Следующие шаги'].map((t,i)=><div key={t}><b>{t}</b>{edges.filter(e=>e[i?'source':'target']===id).map(e=>{const k=i?e.target:e.source;return <button key={e.id} className="relation" onClick={()=>go(k)}><div>{label(k)}<small>{k}</small></div><small>{e.targetHandle==='after'?'Порядок':(captions[e.sourceHandle]||e.sourceHandle)+(e.sourceHandle===e.targetHandle?'':' → '+(captions[e.targetHandle]||e.targetHandle))}</small></button>})}</div>)}
 </div><button className="primary" onClick={()=>{invalidate(tick);test({tick,id,data:simulate(nodes,edges,scenario,id)})}}><Icon name="play"/>Проверить с зависимостями</button></aside>}
 </main>
}
