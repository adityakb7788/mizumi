import {useEffect,useState} from 'react';

// Edit this list or pass another `messages` array to feature new updates on login.
export const PROMO_MESSAGES=[
  {kicker:'Plan one day at a time',message:'Switch between compact day tabs and focus on what matters today.',icon:'🗓️'},
  {kicker:'A little more winter magic',message:'Explore the new Snow light and Snow dark themes with gently falling flakes.',icon:'❄️'},
  {kicker:'Your year, at a glance',message:'See how your tasks, health, and learning progress build over time.',icon:'📈'},
  {kicker:'Keep your momentum',message:'Unfinished tasks carry forward with a helpful overdue hint.',icon:'✨'}
];

export default function PromoCarousel({messages=PROMO_MESSAGES,interval=6500}){
  const[index,setIndex]=useState(0),items=messages.length?messages:PROMO_MESSAGES;
  useEffect(()=>{
    if(items.length<2)return;
    const timer=setInterval(()=>setIndex(current=>(current+1)%items.length),interval);
    return()=>clearInterval(timer);
  },[items.length,interval]);
  useEffect(()=>setIndex(current=>current%items.length),[items.length]);
  const active=index%items.length,item=items[active];
  const step=amount=>setIndex(current=>(current+amount+items.length)%items.length);
  return <section className="promo-carousel" aria-label="What's new in Mizumi">
    <div className="promo-carousel-content" key={`${active}-${item.kicker}`} aria-live="polite" aria-atomic="true">
      <span className="promo-carousel-icon" aria-hidden="true">{item.icon||'✨'}</span>
      <div><span className="promo-carousel-kicker">{item.kicker}</span><p>{item.message}</p></div>
    </div>
    {items.length>1&&<div className="promo-carousel-footer">
      <div className="promo-carousel-dots" role="group" aria-label="Choose an announcement">{items.map((entry,i)=><button key={`${entry.kicker}-${i}`} type="button" className={i===active?'active':''} aria-label={`Show announcement ${i+1}: ${entry.kicker}`} aria-pressed={i===active} onClick={()=>setIndex(i)}/>)}</div>
      <div className="promo-carousel-controls"><button type="button" aria-label="Previous announcement" onClick={()=>step(-1)}>‹</button><button type="button" aria-label="Next announcement" onClick={()=>step(1)}>›</button></div>
    </div>}
  </section>;
}
