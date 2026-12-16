import {useMemo,useState} from 'react';
import {addDays,diff,dow,fmt,monday,today,weekDays} from './lib/dates';

const METRICS=[
  {id:'tasks',label:'Tasks done',unit:'%'},
  {id:'habits',label:'Habits',unit:'%'},
  {id:'workouts',label:'Workout days',unit:'days'},
  {id:'sleep',label:'Avg sleep',unit:'hours'},
  {id:'water',label:'Avg water',unit:'glasses'},
  {id:'coding',label:'Problems solved',unit:'problems'},
  {id:'learning',label:'Learning time',unit:'minutes'}
];
const monthNames=Array.from({length:12},(_,i)=>new Date(2024,i,1).toLocaleDateString(undefined,{month:'short'}));
const valText=(v,id)=>`${id==='tasks'||id==='habits'?`${Math.round(v)}%`:Number.isInteger(v)?v:v.toFixed(1)}`;

function monthlyTrend(days,weeks,s,year,id){
  const buckets=Array.from({length:12},()=>({a:0,b:0,n:0}));
  const end=today(),habits=s.habits||[],scheduled=s.scheduled||[];
  for(let month=0;month<12;month++){
    const last=new Date(year,month+1,0).getDate();
    for(let day=1;day<=last;day++){
      const k=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      if(k>end)break;
      const d=days[k]||{},b=buckets[month],h=d.health||{},log=d.log||{};
      if(id==='tasks'){
        const sc=scheduled.filter(x=>x.start<=k&&k<=x.end),tasks=d.tasks||[],sd=d.sdone||{},all=tasks.length+sc.length;
        if(all){b.a+=tasks.filter(x=>x.done).length+sc.filter(x=>sd[x.id]).length;b.b+=all}
      }else if(id==='habits'){
        const wh=weeks[monday(k)]?.habits;
        if(habits.length&&wh&&Object.keys(wh).length){b.a+=habits.filter(x=>wh[x.id]?.[k]).length;b.b+=habits.length}
      }else if(id==='workouts'){
        if(d.health){b.n++;if(h.wo||+h.wm>0)b.a++}
      }else if(id==='sleep'||id==='water'){
        const field=id==='sleep'?'sleep':'water',v=Number(h[field]);
        if(d.health&&h[field]!==undefined&&Number.isFinite(v)){b.a+=v;b.n++}
      }else if(id==='coding'){
        if(['solved','prs','hours'].some(f=>log[f]!==undefined)){b.a+=Number(log.solved)||0;b.n++}
      }else if(id==='learning'){
        if(log.mins!==undefined||log.topic!==undefined){b.a+=Number(log.mins)||0;b.n++}
      }
    }
  }
  return buckets.map(b=>id==='tasks'||id==='habits'?(b.b?100*b.a/b.b:null):id==='workouts'||id==='coding'||id==='learning'?(b.n?b.a:null):b.n?b.a/b.n:null);
}

function activeDates(days,weeks,s){
  const active=new Set(),scheduled=s.scheduled||[],habits=s.habits||[];
  for(const [k,d] of Object.entries(days)){
    const tasks=d.tasks||[],sd=d.sdone||{},sc=scheduled.filter(x=>x.start<=k&&k<=x.end),h=d.health||{},l=d.log||{};
    if(tasks.some(x=>x.done)||sc.some(x=>sd[x.id])||h.wo||+h.wm>0||+h.sleep>0||+h.water>0||+l.solved>0||+l.prs>0||+l.hours>0||+l.mins>0||String(l.topic||'').trim())active.add(k);
  }
  for(const [w,data] of Object.entries(weeks)){
    const marks=data.habits||{};
    for(const habit of habits)for(const k of weekDays(w))if(marks[habit.id]?.[k])active.add(k);
  }
  return active;
}

function StreakBuilder({days,weeks,s}){
  const t=today(),active=useMemo(()=>activeDates(days,weeks,s),[days,weeks,s]);
  const start=active.has(t)?t:active.has(addDays(t,-1))?addDays(t,-1):null;
  let current=0,k=start;
  while(k&&active.has(k)){current++;k=addDays(k,-1)}
  const ordered=[...active].sort(),last=ordered[ordered.length-1];
  let best=0,run=0,previous=null;
  for(const date of ordered){run=previous&&diff(previous,date)===1?run+1:1;best=Math.max(best,run);previous=date}
  const recent=Array.from({length:7},(_,i)=>addDays(t,i-6));
  return <section className="card streak-card" aria-label="Streak builder">
    <div className="streak-head"><div><h3>Streak builder</h3><p className="mut">Build momentum, one win at a time.</p></div><span className="streak-flame" aria-hidden="true">✦</span></div>
    <div className="streak-stats"><div><strong>{current}</strong><span>current days</span></div><div><strong>{best}</strong><span>best streak</span></div></div>
    <div className="streak-week" aria-label="Your last seven days">
      {recent.map(day=><div className="streak-day" key={day} title={`${fmt(day,{weekday:'long',month:'short',day:'numeric'})}${active.has(day)?' · streak day':' · no win logged'}`}>
        <i className={active.has(day)?'active':''} aria-label={active.has(day)?'Win logged':'No win logged'}/><small>{fmt(day,{weekday:'narrow'})}</small>
      </div>)}
    </div>
    <p className="streak-note">{active.has(t)?'Today’s win is in — keep it going!':current?'Log a win today to extend your streak.':'Complete one task, habit, workout, or log a health or learning activity to start.'}</p>
    <span className="sr-only">Last recorded win: {last?fmt(last,{month:'long',day:'numeric',year:'numeric'}):'none yet'}.</span>
  </section>;
}

function TrendChart({days,weeks,s}){
  const year=Number(today().slice(0,4)),[metric,setMetric]=useState('tasks');
  const values=useMemo(()=>monthlyTrend(days,weeks,s,year,metric),[days,weeks,s,year,metric]);
  const valid=values.map((v,i)=>v===null?null:{v,i}).filter(Boolean),max=Math.max(0,...valid.map(x=>x.v)),yMax=max?Math.ceil(max*1.15*4)/4:1;
  const x=i=>72+i*60,y=v=>190-(v/yMax)*158;
  const segments=[];let segment=[];
  values.forEach((v,i)=>{if(v===null){if(segment.length)segments.push(segment);segment=[]}else segment.push(`${x(i)},${y(v)}`)});
  if(segment.length)segments.push(segment);
  const selected=METRICS.find(m=>m.id===metric),latest=valid[valid.length-1];
  return <section className="card trend-card">
    <div className="trend-heading"><div><h3>Year in review · {year}</h3><p className="mut">A monthly view of your tasks, health, and learning.</p></div>
      {latest&&<div className="trend-latest"><strong>{valText(latest.v,metric)}{selected.unit==='%'?'':` ${selected.unit}`}</strong><span>latest month</span></div>}
    </div>
    <div className="trend-metrics" role="group" aria-label="Choose a progress metric">
      {METRICS.map(m=><button key={m.id} className={metric===m.id?'selected':''} aria-pressed={metric===m.id} onClick={()=>setMetric(m.id)}>{m.label}</button>)}
    </div>
    {valid.length?<div className="trend-plot">
      <svg viewBox="0 0 760 240" role="img" aria-label={`${selected.label} by month for ${year}`}>
        {[0,1,2,3,4].map(i=>{const v=yMax*i/4,yy=y(v);return <g key={i}><line x1="64" x2="744" y1={yy} y2={yy} className="chart-grid"/><text x="56" y={yy+4} textAnchor="end" className="chart-label">{valText(v,metric)}</text></g>})}
        {segments.map((pts,i)=><polyline key={i} points={pts.join(' ')} className="chart-line"/>)}
        {values.map((v,i)=>v===null?null:<g key={i}><circle cx={x(i)} cy={y(v)} r="4" className="chart-dot"><title>{monthNames[i]}: {valText(v,metric)}{selected.unit==='%'?'':` ${selected.unit}`}</title></circle></g>)}
        {monthNames.map((m,i)=><text key={m} x={x(i)} y="218" textAnchor="middle" className="chart-label">{m}</text>)}
      </svg>
    </div>:<p className="trend-empty">No {selected.label.toLowerCase()} data recorded yet this year. Add entries in Planner or Health to see your progress.</p>}
    <p className="trend-foot">{selected.unit==='%'?'Monthly completion rate':selected.unit==='days'?'Days with a workout':selected.unit==='hours'?'Average recorded hours per day':selected.unit==='glasses'?'Average glasses per day':selected.unit==='minutes'?'Average minutes logged per day':'Monthly total'} · Select a metric to explore.</p>
  </section>;
}

export default function Insights({days,weeks,s}){
  return <div className="insights"><StreakBuilder days={days} weeks={weeks} s={s}/><TrendChart days={days} weeks={weeks} s={s}/></div>;
}
