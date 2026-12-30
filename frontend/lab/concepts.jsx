import {News} from './LabNews'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import '@ggary/theme-ggarry'
import {Icon,trackHorizontalScroll} from '@ggary/react'
import './concepts.css'

const modes=['Flow','Studio','Builder']
const steps=[
 ['globe','Получить страницу','HTTP Request','Адрес страницы','Проверить запрос','Текст страницы'],
 ['chat','Сделать выжимку','Generate','Инструкция для модели','Проверить ответ','Ответ модели'],
 ['file','Сохранить результат','Write Artifact','Имя файла','Посмотреть файл','Файл']
]
const defaults=['https://example.org/news','Выдели главное в одном предложении на русском языке.','digest.md']
const article='Городская библиотека открыла читальный зал на крыше. С июня по сентябрь он работает ежедневно до 21:00. Вход свободный. В дождь занятия переносят в главный корпус.'
const summary='До конца сентября на крыше библиотеки можно бесплатно читать каждый день до 21:00.'
function Mark({i}){return <span className={'mark m'+i}><Icon name={steps[i][0]}/></span>}
function App(){
 React.useEffect(()=>trackHorizontalScroll(document.getElementById('root'),'[data-gg-scroll="x"]'),[])
 const [large,load]=useState(location.search.includes('newsroom'))
 const [tick,check]=useState(0)
 const [mode,switchMode]=useState(Math.max(0,modes.indexOf(location.hash.slice(1))))
 const [values,set]=useState(defaults),[count,size]=useState(3),[active,pick]=useState(0)
 const [done,finish]=useState(0),[open,show]=useState(false),[error,fail]=useState(''),[bad,breakIt]=useState(false)
 const source=1
 const items=steps.slice(0,count)
 const output=[article,summary,source?summary:article]
 const step=steps[active]
 function choose(i){pick(i);show(true);fail('')}
 function add(){size(count+1);choose(count)}
 function run(i){
   const issue=bad?0:values.findIndex((v,j)=>!v.trim()||(j===0&&!/^https?:\/\/[^\s/]+/i.test(v)))
   if(issue>=0&&issue<=i){choose(issue);finish(issue);fail(issue===0?(bad?'HTTP 503. Выберите успешный ответ и повторите запрос.':'Укажите адрес с http:// или https://.'):'Заполните поле для проверки.');return}
   fail('');finish(i+1);pick(i);show(true)
 }
 function reset(n){size(n);set(defaults);finish(0);pick(0);show(false);fail('');breakIt(false)}
 const title=i=>i===0?values[i].replace(/^https?:\/\//,''):i===1?'Модель · демо':values[i]
 const result=i=><div className="result"><div className="row"><b>{steps[i][5]}</b>{done>i&&<small className="success">✓ {i===0?'200 OK':'Готово'}</small>}</div>
 {done>i?<><p>{output[i]}</p>{i===2&&<code>{values[2]} · предпросмотр</code>}</>:<p className="hint">Здесь появится {['текст тестовой страницы','пример ответа модели','содержимое файла'][i]}.</p>}</div>
 const next=count<3&&<button className="add" onClick={add}><Icon name="plus"/>{steps[count][1]}</button>
 const editor=count>0&&<aside data-gg-scroll="">
 <div className="row"><Mark i={active}/><div><b>{step[1]}</b><small>{step[2]}</small></div>{mode===0&&<button aria-label="Закрыть" onClick={()=>show(false)}><Icon name="close"/></button>}</div>
 <div className="body" data-gg-scroll="">
 {active>0&&<><small>Откуда взять текст</small><button className="origin" onClick={()=>choose(active-1)}><Icon name={steps[active-1][0]}/>{steps[active-1][5]}<Icon name="arrow-right"/></button>
 {done>(active===1?0:source)&&<p className="sample">{output[active===1?0:source]}</p>}</>}
 <label>{step[3]}{React.createElement(active===1?'textarea':'input',{value:values[active],rows:4,onChange:e=>{set(values.map((v,j)=>j===active?e.target.value:v));finish(Math.min(active,done));fail('')}})}</label>
 {active===0&&<label>Тестовый ответ<select value={+bad} onChange={e=>{breakIt(Boolean(+e.target.value));finish(0);fail('')}}><option value="0">200 · Новость о библиотеке</option><option value="1">503 · Сайт недоступен</option></select></label>}
 <small>{['Адрес сохраняется в рецепте. Для проверки используем выбранный пример без обращения к сайту.','Пример ответа фиксированный. Инструкция сохранится до сброса эскиза.','Файл останется в предпросмотре.'][active]}</small>
 {error&&<p role="alert">{error}</p>}

 {result(active)}
 {done>active&&active<2&&(active+1<count?<button className="add" onClick={()=>choose(active+1)}>{steps[active+1][1]}<Icon name="arrow-right"/></button>:next)}
 </div><button className="primary" onClick={()=>run(active)}><Icon name="play"/>{step[4]}</button></aside>
 return <div className={'lab v'+mode} onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
 <header data-gg-scroll="x"><img src="/gektor.png" width="28"/><strong>GEKTOR</strong><select aria-label="Рецепт" value={large?'newsroom':'digest'} onChange={e=>load(e.target.value==='newsroom')}><option value="digest">Дайджест · 3</option><option value="newsroom">Newsroom · 26</option></select><nav>{modes.map((m,i)=><button key={m} aria-pressed={i===mode} onClick={()=>{switchMode(i);location.hash=m;show(false)}}>{m}</button>)}</nav>
 {!large&&<button onClick={()=>reset(count?0:3)}>{count?'С нуля':'Загрузить пример'}</button>}<button className="primary" disabled={!large&&!count} onClick={()=>large?check(tick+1):run(count-1)}><Icon name="play"/>Проверить всё</button></header>
 <div hidden={!large} className="large"><News mode={mode} tick={tick}/></div>{!large&&<main>{!count?<div className="start"><Mark i={0}/><h2>С какой страницы начать?</h2>{next}</div>:<>
 {mode===2?<article data-gg-scroll=""><small>Рецепт · {count} из 3</small><h2>Из статьи в короткую заметку</h2>{items.map(([icon,name],i)=><button key={icon} aria-pressed={active===i} onClick={()=>choose(i)}><Mark i={i}/><div><b>{name}</b><small>{i===1?values[i]:title(i)}</small></div>{done>i?'✓':<Icon name="chevron-right"/>}</button>)}{next}</article>:
 <div className="board" data-gg-scroll="x"><div className="chain">{items.map(([icon,name,type],i)=><React.Fragment key={icon}>
 {i>0&&<div className="wire"><span>{i===1||!source?'Текст':'Ответ'}</span></div>}
 <button className="node" aria-pressed={active===i&&(open||mode===1)} onClick={()=>choose(i)}><Mark i={i}/><b>{name}</b><small>{title(i)}</small>
 {mode===1&&<div className="ports"><span>{['URL','Текст','Содержимое'][i]}</span><span>{['Текст','Ответ','Файл'][i]}</span></div>}
 {done>i&&<em>✓</em>}</button></React.Fragment>)}{next}</div>
 {mode===1&&<div className="tray">{items.map((s,i)=><section key={i}>{result(i)}</section>)}</div>}</div>}
 {(mode!==0||open)&&editor}</>}</main>}
 <footer>Локальный прототип · ответы подготовлены заранее · без сетевых запросов и записи файлов</footer></div>
}
createRoot(document.getElementById('root')).render(<App/>)
