const p2=n=>String(n).padStart(2,'0');
export const key=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
export const parse=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
export const addDays=(k,n)=>{const d=parse(k);d.setDate(d.getDate()+n);return key(d)};
export const dow=k=>(parse(k).getDay()+6)%7; // 0=Mon
export const monday=k=>addDays(k,-dow(k));
export const today=()=>key(new Date());
export const weekDays=w=>[...Array(7)].map((_,i)=>addDays(w,i));
export const diff=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
export const fmt=(k,o)=>parse(k).toLocaleDateString(undefined,o);
export const weekIndex=k=>Math.floor(diff('2024-01-01',monday(k))/7);
