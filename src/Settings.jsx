import {DInput,uid} from './ui';
import ThemePicker from './ThemePicker';
function Arr({items=[],fields,blank,onChange,cats}){
  const ch=(i,f,v)=>onChange(items.map((x,j)=>j===i?{...x,[f]:v}:x));
  return <div>{items.map((x,i)=><div className="srow" key={x.id}>
    {fields.map(f=>f.t==='cat'?<select key={f.k} value={x[f.k]} onChange={e=>ch(i,f.k,e.target.value)}>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
      :<DInput key={f.k} type={f.t||'text'} placeholder={f.p} value={x[f.k]} onSave={v=>ch(i,f.k,v)}/>)}
    <button className="x" aria-label="Remove" onClick={()=>onChange(items.filter((_,j)=>j!==i))}>×</button></div>)}
    <button onClick={()=>onChange([...items,{id:uid(),...blank}])}>Add</button></div>;
}
export default function Settings({s,api}){
  const set=api.settings,p=f=>({value:s.plan[f],onSave:v=>set({plan:{[f]:v}})});
  return <section className="set">
    <div className="card"><h3>Session security</h3><p className="mut">Mizumi signs you out after 10 minutes without activity. Activity in another open Mizumi tab keeps your session active. Signing in on a different device replaces the previous active session.</p></div>
    <div className="card"><h3>Appearance</h3>
      <label>Choose a theme</label>
      <ThemePicker value={s.theme||'light'} onChange={theme=>set({theme})}/>
    </div>
    <div className="card"><h3>Categories</h3><Arr items={s.cats} cats={s.cats} blank={{name:'',color:'#888888'}} fields={[{k:'name',p:'Name'},{k:'color',t:'color'}]} onChange={v=>set({cats:v})}/></div>
    <div className="card"><h3>Habits</h3><Arr items={s.habits} blank={{name:''}} fields={[{k:'name',p:'Habit'}]} onChange={v=>set({habits:v})}/></div>
    <div className="card"><h3>Default weekday tasks</h3><Arr items={s.defaults} cats={s.cats} blank={{title:'',cat:s.cats[0]?.id}} fields={[{k:'title',p:'Task'},{k:'cat',t:'cat'}]} onChange={v=>set({defaults:v})}/></div>
    <div className="card"><h3>Countdowns</h3><Arr items={s.countdowns} blank={{name:'',date:''}} fields={[{k:'name',p:'Name'},{k:'date',t:'date'}]} onChange={v=>set({countdowns:v})}/></div>
    <div className="card"><h3>Scheduled tasks (date range)</h3><Arr items={s.scheduled} cats={s.cats} blank={{title:'',cat:s.cats[0]?.id,start:'',end:''}} fields={[{k:'title',p:'Task'},{k:'cat',t:'cat'},{k:'start',t:'date'},{k:'end',t:'date'}]} onChange={v=>set({scheduled:v})}/></div>
    <div className="card"><h3>Backlog plan</h3>
      <label>Name<DInput {...p('name')}/></label><label>Total items<DInput type="number" {...p('total')}/></label>
      <label>Counting from<DInput type="date" {...p('start')}/></label>
      <label>Per day Mon–Fri<DInput type="number" {...p('wk')}/></label><label>Saturday<DInput type="number" {...p('sat')}/></label><label>Sunday<DInput type="number" {...p('sun')}/></label>
      <label>Skip dates (YYYY-MM-DD, comma separated)<DInput {...p('skip')}/></label>
      <p className="mut">Remaining is counted from “Solved” in each day’s coding log.</p></div>
    <div className="card"><h3>Health goals</h3>
      <label>Water (glasses)<DInput type="number" value={s.waterGoal} onSave={v=>set({waterGoal:+v})}/></label>
      <label>Sleep (hours)<DInput type="number" step="0.25" value={s.sleepGoal} onSave={v=>set({sleepGoal:+v})}/></label></div>
  </section>;
}
