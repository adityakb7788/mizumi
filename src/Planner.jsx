import {useEffect,useRef} from 'react';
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

export default function Planner({week,setWeek,days,weeks,s,api,ready,uidv}){
  const t=today(),todayRef=useRef(),w=weeks[week]||{};
  // Seed weekday defaults only on current/future days; historical records stay unchanged.
  useEffect(()=>{
    if(!ready)return;
    const upd={},get=k=>upd[k]||(upd[k]={tasks:[...(days[k]?.tasks||[])]});
    for(const k of weekDays(week).filter(k=>k>=t)){
      if(days[k]?.seeded)continue;
      const u=get(k);
      if(dow(k)<5)s.defaults.forEach(x=>{if(!u.tasks.some(y=>y.id==='d-'+x.id))u.tasks.push({id:'d-'+x.id,title:x.title,cat:x.cat,done:false})});
      u.seeded=true;
    }
    const ks=Object.keys(upd);if(!ks.length)return;
    const b=writeBatch(db);
    ks.forEach(k=>b.set(doc(db,'users',uidv,'days',k),{tasks:upd[k].tasks,...(upd[k].seeded?{seeded:true}:{})},{merge:true}));
    b.commit().catch(console.error);
  },[ready,week,days,s.defaults]);
  useEffect(()=>{todayRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'})},[week,ready]);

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
        <h3>Quote of the week</h3>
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
    <section className="days">
      {weekDays(week).map(k=><div key={k} ref={k===t?todayRef:null}><Day k={k} d={days[k]} s={s} api={api} now={k===t} readOnly={k<t}/></div>)}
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
      <button className="x" onClick={()=>set({tasks:tasks.filter(y=>y.id!==x.id)})}>×</button></div>)}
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
