import {DInput} from './ui';
import {addDays,weekDays,fmt,today} from './lib/dates';
export default function Health({week,setWeek,days,s,api}){
  const ks=weekDays(week),t=today(),H=k=>days[k]?.health||{};
  const sum=f=>ks.reduce((a,k)=>a+(+H(k)[f]||0),0),cnt=f=>ks.filter(k=>+H(k)[f]).length;
  const avg=f=>cnt(f)?(sum(f)/cnt(f)).toFixed(1):'–';
  return <>
    <nav className="wk"><button onClick={()=>setWeek(addDays(week,-7))}>Prev</button><button onClick={()=>setWeek(week)}>{fmt(week,{month:'short',day:'numeric'})}</button><button onClick={()=>setWeek(addDays(week,7))}>Next</button></nav>
    <section className="top three">
      <div className="card"><h3>Workouts</h3><div className="big">{ks.filter(k=>H(k).wo||+H(k).wm).length}</div><p className="mut">sessions · {sum('wm')} min</p></div>
      <div className="card"><h3>Avg sleep</h3><div className="big">{avg('sleep')}</div><p className="mut">hours · goal {s.sleepGoal}</p></div>
      <div className="card"><h3>Avg water</h3><div className="big">{avg('water')}</div><p className="mut">glasses · goal {s.waterGoal}</p></div>
    </section>
    <section className="card hl"><table className="ht wide"><thead><tr><th>Day</th><th>Workout</th><th>Min</th><th>Sleep (h)</th><th>Water</th></tr></thead><tbody>
      {ks.map(k=>{const h=H(k),locked=k<t,set=(f,v)=>{if(!locked)api.day(k,{health:{[f]:v}})},wt=+h.water||0;
        return <tr key={k} className={`${k===t?'now':''}${locked?' historical':''}`}><td className="mono">{fmt(k,{weekday:'short',day:'numeric'})}{locked&&<span className="lock-mark" title="Past day · read-only"> · locked</span>}</td>
          <td><DInput value={h.wo} placeholder="Type" onSave={v=>set('wo',v)} disabled={locked}/></td>
          <td><DInput type="number" min="0" value={h.wm} onSave={v=>set('wm',v)} disabled={locked}/></td>
          <td><DInput type="number" min="0" max="24" step="0.25" value={h.sleep} onSave={v=>set('sleep',v)} disabled={locked}/></td>
          <td className="wc"><button disabled={locked} onClick={()=>set('water',Math.max(0,wt-1))}>−</button><b className={wt>=s.waterGoal?'ok':''}>{wt}</b><button disabled={locked} onClick={()=>set('water',wt+1)}>+</button></td></tr>})}
    </tbody></table></section></>;
}
