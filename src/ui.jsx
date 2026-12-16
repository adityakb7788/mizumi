import {useEffect,useRef,useState} from 'react';
export const uid=()=>Math.random().toString(36).slice(2,9);
// Local-state input: saves on blur + debounce, never clobbered by incoming sync while focused.
export function DInput({value='',onSave,area,...p}){
  const[v,setV]=useState(value),f=useRef(false),t=useRef();
  useEffect(()=>{if(!f.current)setV(value)},[value]);
  const C=area?'textarea':'input';
  return <C {...p} value={v} onFocus={()=>f.current=true}
    onBlur={()=>{f.current=false;clearTimeout(t.current);onSave(v)}}
    onChange={e=>{const x=e.target.value;setV(x);clearTimeout(t.current);t.current=setTimeout(()=>onSave(x),700)}}/>;
}
export function Ring({pct,label,sub}){
  const r=52,c=2*Math.PI*r;
  return <div className="ring"><svg viewBox="0 0 124 124"><circle cx="62" cy="62" r={r} className="rt"/>
    <circle cx="62" cy="62" r={r} className="rf" strokeDasharray={c} strokeDashoffset={c*(1-pct)} transform="rotate(-90 62 62)"/></svg>
    <div className="rl"><b>{label}</b><small>{sub}</small></div></div>;
}
export function List({items=[],onChange,ph,disabled=false}){
  return <div className="list">
    {items.map(x=><div className="row" key={x.id}>
      <input type="checkbox" checked={!!x.done} disabled={disabled} onChange={()=>onChange(items.map(y=>y.id===x.id?{...y,done:!y.done}:y))}/>
      <span className={x.done?'done':''}>{x.title}</span>
      {!disabled&&<button className="x" aria-label="Remove" onClick={()=>onChange(items.filter(y=>y.id!==x.id))}>×</button>}</div>)}
    {!disabled&&<form onSubmit={e=>{e.preventDefault();const v=e.target.t.value.trim();if(v)onChange([...items,{id:uid(),title:v,done:false}]);e.target.reset()}}>
      <input name="t" placeholder={ph}/></form>}</div>;
}
