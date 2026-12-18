import {useEffect,useState} from 'react';
import {writeBatch,doc} from 'firebase/firestore';
import {db} from './firebase';
import {DInput,Ring,List,uid} from './ui';
import {today,addDays,monday,weekDays,dow,fmt,diff,weekIndex} from './lib/dates';
import {QUOTES} from './lib/quotes';
import {plan} from './lib/plan';
import Insights from './Insights';

const prog=(k,d={},s)=>{
  const sc=s.scheduled.filter(x=>x.start<=k&&k<=x.end),t=d.tasks||[],sd=d.sdone||{};
  return{all:t.length+sc.length,done:t.filter(x=>x.done).length+sc.filter(x=>sd[x.id]).length,sc};
};
const carryKey=(k,task)=>task.carryId||`${task.carryFrom||task.carried||k}:${task.id}`;
const defaultIdOf=task=>task.defaultId||(typeof task.id==='string'&&task.id.startsWith('d-')?task.id.slice(2):null);

export default function Planner({week,setWeek,days,weeks,s,api,ready,uidv}){
  const t=today(),ks=weekDays(week),[selectedDay,setSelectedDay]=useState(()=>weekDays(week).includes(t)?t:week),w=weeks[week]||{};
  const activeDay=ks.includes(selectedDay)?selectedDay:ks.includes(t)?t:week;
  useEffect(()=>{if(!ks.includes(selectedDay))setSelectedDay(ks.includes(t)?t:week)},[week,t,selectedDay]);
  // Carry unfinished tasks forward and seed defaults without changing historical records.
  useEffect(()=>{
    if(!ready)return;
    const upd={},get=k=>upd[k]||(upd[k]={tasks:[...(days[k]?.tasks||[])]});
    const finished=new Set(),skipped=new Set(),candidates=new Map();
    for(const [k,d] of Object.entries(days)){
      for(const id of d.carrySkipped||[])skipped.add(id);
      for(const task of d.tasks||[])if(task.done)finished.add(carryKey(k,task));
      if(k>=t)continue;
      for(const task of d.tasks||[]){
        if(task.done)continue;
        const id=carryKey(k,task),previous=candidates.get(id);
        if(!previous||k>previous.day)candidates.set(id,{day:k,task});
      }
    }
    const dismissed=new Set([...(days[t]?.carrySkipped||[]),...skipped]);
    for(const [id,{day,task}] of candidates){
      if(finished.has(id)||dismissed.has(id))continue;
      const carryFrom=task.carryFrom||task.carried||day;
      const destination=addDays(day,1);
      if(destination>t)continue;
      const targetTasks=get(destination).tasks;
      if(targetTasks.some(item=>carryKey(destination,item)===id))continue;
      targetTasks.push({...task,done:false,carryId:id,carryFrom});
    }
    const defaults=[...(s.defaults||[])],defaultsVersion=JSON.stringify(defaults.map(({id,title,cat})=>({id,title,cat}))),targets=new Set([t,...weekDays(week).filter(k=>k>=t)]);
    for(const k of targets){
      const old=days[k]||{},u=get(k),previousVersion=old.defaultsVersion;
      if(previousVersion!==defaultsVersion){
        const byId=new Map(defaults.map(item=>[String(item.id),item]));
        u.tasks=u.tasks.flatMap(task=>{
          const id=defaultIdOf(task);
          if(!id)return[task];
          const item=byId.get(String(id));
          if(!item)return task.done||task.carryId||task.carryFrom||task.carried?[task]:[];
          byId.delete(String(id));
          return[{...task,defaultId:String(id),title:item.title,cat:item.cat}];
        });
        if(dow(k)<5)for(const item of byId.values())u.tasks.push({id:`d-${item.id}`,defaultId:String(item.id),title:item.title,cat:item.cat,done:false});
        u.defaultsVersion=defaultsVersion;
      }else if(!old.seeded){
        if(dow(k)<5)for(const item of defaults){
          const id=String(item.id);
          if(!u.tasks.some(task=>defaultIdOf(task)===id))u.tasks.push({id:`d-${item.id}`,defaultId:id,title:item.title,cat:item.cat,done:false});
        }
        u.defaultsVersion=defaultsVersion;
      }
      u.seeded=true;
    }
    for(const k of Object.keys(upd))if(upd[k].defaultsVersion===undefined){
      upd[k].defaultsVersion=days[k]?.defaultsVersion||defaultsVersion;
      upd[k].seeded=days[k]?.seeded||upd[k].seeded;
    }
    const ks=Object.keys(upd).filter(k=>{
      const old=days[k]||{},next=upd[k];
      return !old.seeded&&next.seeded||old.defaultsVersion!==next.defaultsVersion||JSON.stringify(old.tasks||[])!==JSON.stringify(next.tasks||[]);
    });if(!ks.length)return;
    const b=writeBatch(db);
    ks.forEach(k=>b.set(doc(db,'users',uidv,'days',k),{tasks:upd[k].tasks,...(upd[k].seeded?{seeded:true,defaultsVersion:upd[k].defaultsVersion}:{})},{merge:true}));
    b.commit().catch(error=>api.reportError?.(error));
  },[ready,week,days,s.defaults,t]);
  useEffect(()=>{setSelectedDay(t)},[t]);
  const tp=prog(t,days[t],s),pl=plan(s.plan,days,t);
  const q=w.quote||{t:QUOTES[weekIndex(week)%QUOTES.length][0],a:QUOTES[weekIndex(week)%QUOTES.length][1]};
  const setQ=(f,v)=>api.week(week,{quote:{...q,[f]:v}});
  return <>
    <section className="top">
      <div className="card ringcard"><Ring pct={tp.all?tp.done/tp.all:0} label={tp.all?Math.round(100*tp.done/tp.all)+'%':'–'} sub={`${tp.done}/${tp.all} today`}/></div>
      <div className="card">
        <h3>Countdowns</h3>
        {s.countdowns.length?s.countdowns.filter(c=>c.date).sort((a,b)=>a.date<b.date?-1:1).map(c=>{const n=diff(t,c.date);return <div className="cd" key={c.id}><span>{c.name}</span><b>{n>=0?`${n}d`:'passed'}</b></div>}):<p className="mut">Add deadlines in Settings.</p>}
      </div>
      <div className="card">
        <h3>{s.plan.name||'Backlog'}</h3>
        {pl?<><div className="big">{pl.rem}</div><p className="mut">left · finish {pl.fin?fmt(pl.fin,{month:'short',day:'numeric',year:'numeric'}):'never at this rate'}</p></>:<p className="mut">Set totals in Settings.</p>}
      </div>
      <div className="card quote">
        <h3>Quote of the day</h3>
        <DInput area rows={3} value={q.t} onSave={v=>setQ('t',v)} disabled={week<monday(t)}/>
        <DInput value={q.a} onSave={v=>setQ('a',v)} placeholder="Author" disabled={week<monday(t)}/>
      </div>
    </section>
    <Insights days={days} weeks={weeks} s={s}/>
    <nav className="wk">
      <button onClick={()=>setWeek(addDays(week,-7))}>Prev</button>
      <button onClick={()=>setWeek(monday(t))}>Today</button>
      <button onClick={()=>setWeek(addDays(week,7))}>Next</button>
      <input type="date" value={week} onChange={e=>e.target.value&&setWeek(monday(e.target.value))}/>
      <span className="mono">{fmt(week,{month:'short',day:'numeric'})} – {fmt(addDays(week,6),{month:'short',day:'numeric',year:'numeric'})}</span>
    </nav>
    <section className="day-switcher" aria-label="Planner days">
      <div className="day-tabs" role="tablist" aria-label="Choose a day">
        {ks.map(k=>{const p=prog(k,days[k],s);return <button key={k} id={`day-tab-${k}`} role="tab" aria-selected={activeDay===k} aria-controls="planner-day-panel" tabIndex={activeDay===k?0:-1} className={`day-tab${activeDay===k?' active':''}${k===t?' today':''}${k<t?' past':''}`} onClick={()=>setSelectedDay(k)} onKeyDown={e=>{
          const i=ks.indexOf(k);let next;
          if(e.key==='ArrowRight')next=(i+1)%ks.length;else if(e.key==='ArrowLeft')next=(i+ks.length-1)%ks.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=ks.length-1;
          if(next!==undefined){e.preventDefault();setSelectedDay(ks[next]);document.getElementById(`day-tab-${ks[next]}`)?.focus()}
        }}>
          <span className="day-tab-name">{fmt(k,{weekday:'short'})}</span><strong>{fmt(k,{day:'numeric'})}</strong><small>{p.all?`${p.done}/${p.all}`:'—'}</small>
        </button>})}
      </div>
      <div key={activeDay} id="planner-day-panel" className="day-panel" role="tabpanel" aria-labelledby={`day-tab-${activeDay}`}>
        <Day k={activeDay} d={days[activeDay]} s={s} api={api} now={activeDay===t} readOnly={activeDay<t}/>
      </div>
    </section>
    <Week week={week} w={w} s={s} api={api} readOnly={week<monday(t)}/>
  </>;
}

function Day({k,d={},s,api,now,readOnly}){
  const{all,done,sc}=prog(k,d,s),tasks=d.tasks||[],sd=d.sdone||{},ev=d.events||[],log=d.log||{};
  const set=p=>{if(!readOnly)api.day(k,p)},col=id=>s.cats.find(c=>c.id===id)?.color||'#888';
  return <article className={'card day'+(now?' now':'')}>
    <header><h2>{fmt(k,{weekday:'long'})}</h2><span className="mono">{fmt(k,{month:'short',day:'numeric'})}</span></header>
    {readOnly&&<p className="readonly-note">Read-only · past day</p>}
    <fieldset className="readonly-fields" disabled={readOnly}>
    <DInput className="focus" placeholder="Today's focus" value={d.focus} onSave={v=>set({focus:v})}/>
    <div className="bar"><i style={{width:all?100*done/all+'%':0}}/></div>
    <h4>Events</h4>
    {[...ev].sort((a,b)=>(a.time||'')<(b.time||'')?-1:1).map(e=><div className="row" key={e.id}><span className="mono tm">{e.time}</span><span>{e.what}</span>
      <button className="x" onClick={()=>set({events:ev.filter(y=>y.id!==e.id)})}>×</button></div>)}
    <form className="ef" onSubmit={e=>{e.preventDefault();const f=e.target;if(f.what.value.trim())set({events:[...ev,{id:uid(),time:f.time.value,what:f.what.value.trim()}]});f.reset()}}>
      <input name="time" type="time"/><input name="what" placeholder="Add event"/></form>
    <h4>Tasks</h4>
    {tasks.map(x=><div className="row" key={x.id}>
      <input type="checkbox" checked={x.done} onChange={()=>set({tasks:tasks.map(y=>y.id===x.id?{...y,done:!y.done}:y)})}/>
      <i className="dot" style={{background:col(x.cat)}}/><span className={x.done?'done':''}>{x.title}{x.carried&&<em className="tag">carried from {fmt(x.carried,{month:'short',day:'numeric'})}</em>}</span>
      {(()=>{const origin=x.carryFrom||x.carried,age=origin?diff(origin,k):0;return origin?<em className="tag carry-tag">from {fmt(origin,{month:'short',day:'numeric'})} · {age}d overdue</em>:null})()}
      <button className="x" onClick={()=>set({tasks:tasks.filter(y=>y.id!==x.id),...(x.carryId||x.carryFrom||x.carried?{carrySkipped:[...new Set([...(d.carrySkipped||[]),carryKey(k,x)])]}:{})})}>×</button></div>)}
    {sc.map(x=><div className="row" key={x.id}>
      <input type="checkbox" checked={!!sd[x.id]} onChange={()=>set({sdone:{[x.id]:!sd[x.id]}})}/>
      <i className="dot" style={{background:col(x.cat)}}/><span className={sd[x.id]?'done':''}>{x.title}<em className="tag">scheduled</em></span></div>)}
    <form className="ef" onSubmit={e=>{e.preventDefault();const f=e.target,v=f.t.value.trim();if(v)set({tasks:[...tasks,{id:uid(),title:v,cat:f.c.value,done:false}]});f.t.value=''}}>
      <select name="c">{s.cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><input name="t" placeholder="Add task"/></form>
    <h4>Coding log</h4>
    <div className="grid3">
      {[['solved','Solved'],['prs','PRs'],['hours','Hours']].map(([f,l])=><label key={f}>{l}<DInput type="number" min="0" step={f==='hours'?'0.25':'1'} value={log[f]} onSave={v=>set({log:{[f]:v}})}/></label>)}</div>
    <h4>Learning log</h4>
    <div className="grid2"><label>Topic<DInput value={log.topic} onSave={v=>set({log:{topic:v}})}/></label>
      <label>Minutes<DInput type="number" min="0" value={log.mins} onSave={v=>set({log:{mins:v}})}/></label></div>
    </fieldset>
  </article>;
}

function Week({week,w,s,api,readOnly}){
  const set=p=>{if(!readOnly)api.week(week,p)},ks=weekDays(week),r=w.refl||{},t=today();
  const disabled=readOnly||undefined;
  return <section className="wsec">
    <div className="card"><h3>Habits</h3>
      <table className="ht"><thead><tr><th/>{ks.map(k=><th key={k}>{fmt(k,{weekday:'narrow'})}</th>)}</tr></thead><tbody>
        {s.habits.map(h=><tr key={h.id}><td>{h.name}</td>{ks.map(k=><td key={k}><input type="checkbox" checked={!!w.habits?.[h.id]?.[k]} disabled={readOnly||k<t} onChange={()=>set({habits:{[h.id]:{[k]:!w.habits?.[h.id]?.[k]}}})}/></td>)}</tr>)}
      </tbody></table></div>
    {readOnly&&<p className="readonly-note week-readonly">This past week is read-only.</p>}
    <div className="card"><h3>Big goal this week</h3><DInput value={w.goal} placeholder="One line" onSave={v=>set({goal:v})} disabled={disabled}/>
      <h3>Projects</h3><List items={w.projects} ph="Add project item" onChange={v=>set({projects:v})} disabled={disabled}/></div>
    <div className="card"><h3>Life & errands</h3><List items={w.life} ph="Add errand" onChange={v=>set({life:v})} disabled={disabled}/></div>
    <div className="card"><h3>Reflection</h3>
      {[['intention','Intention'],['wins','Wins'],['grateful','Grateful for']].map(([f,l])=><label key={f}>{l}<DInput area rows={2} value={r[f]} onSave={v=>set({refl:{[f]:v}})} disabled={disabled}/></label>)}</div>
  </section>;
}
