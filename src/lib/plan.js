import {addDays,dow} from './dates';
// Backlog projection: remaining items and finish date.
export function plan(p={},days,t){
  const total=+p.total; if(!total)return null;
  let done=0; for(const k in days) if(k>=(p.start||'')) done+=+days[k].log?.solved||0;
  const rem=Math.max(0,total-done); if(!rem)return{rem:0,fin:t};
  const skip=(p.skip||'').split(',').map(x=>x.trim()); const td=+days[t]?.log?.solved||0;
  let left=rem,k=t;
  for(let i=0;i<800;i++,k=addDays(k,1)){
    if(skip.includes(k))continue;
    const w=dow(k),r=+(w<5?p.wk:w===5?p.sat:p.sun)||0;
    left-=k===t?Math.max(0,r-td):r;
    if(left<=0)return{rem,fin:k};
  }
  return{rem,fin:null};
}
