import {useEffect,useMemo,useRef,useState} from 'react';
import {onAuthStateChanged,signOut,signInWithEmailAndPassword,createUserWithEmailAndPassword,signInWithPopup,signInWithCustomToken,GoogleAuthProvider} from 'firebase/auth';
import {collection,doc,onSnapshot,setDoc} from 'firebase/firestore';
import {httpsCallable} from 'firebase/functions';
import {auth,db,functions} from './firebase';
import {uid} from './ui';
import {monday,today} from './lib/dates';
import Planner from './Planner';
import Health from './Health';
import Settings from './Settings';
import PromoCarousel from './PromoCarousel';

const DEF={
  cats:[{id:'work',name:'Work',color:'#2f6fed'},{id:'code',name:'Coding',color:'#12a594'},{id:'learn',name:'Learning',color:'#d49200'},{id:'health',name:'Health',color:'#e5484d'},{id:'life',name:'Life',color:'#8e4ec6'}],
  habits:[{id:'h1',name:'Workout'},{id:'h2',name:'Read'},{id:'h3',name:'Sleep by 11'}],
  defaults:[{id:'d1',title:'Review PRs',cat:'work'},{id:'d2',title:'Solve 1 problem',cat:'code'}],
  countdowns:[],scheduled:[],waterGoal:8,sleepGoal:7.5,theme:'light',
  plan:{name:'Problem backlog',total:'',start:'',wk:2,sat:4,sun:4,skip:''}};
const IDLE_TIMEOUT=10*60*1000;
const SESSION_ATTEMPT_KEY='mizumi:pending-device-login';
const markActivity=uid=>{try{localStorage.setItem(`mizumi:last-activity:${uid}`,String(Date.now()))}catch{}};
const readSessionAttempt=()=>{
  try{
    const attempt=JSON.parse(localStorage.getItem(SESSION_ATTEMPT_KEY)||'null');
    if(attempt?.id&&Date.now()-attempt.createdAt<120000)return attempt.id;
    localStorage.removeItem(SESSION_ATTEMPT_KEY);
  }catch{}
  try{
    const attempt=JSON.parse(sessionStorage.getItem(SESSION_ATTEMPT_KEY)||'null');
    if(attempt?.id&&Date.now()-attempt.createdAt<120000)return attempt.id;
    sessionStorage.removeItem(SESSION_ATTEMPT_KEY);
  }catch{}
  return undefined;
};
const clearSessionAttempt=id=>{
  try{const current=JSON.parse(localStorage.getItem(SESSION_ATTEMPT_KEY)||'null');if(current?.id===id)localStorage.removeItem(SESSION_ATTEMPT_KEY)}catch{}
  try{if(JSON.parse(sessionStorage.getItem(SESSION_ATTEMPT_KEY)||'null')?.id===id)sessionStorage.removeItem(SESSION_ATTEMPT_KEY)}catch{}
};

function useData(u){
  const[days,setDays]=useState({}),[weeks,setWeeks]=useState({}),[set,setSet]=useState({}),[ready,setReady]=useState(false);
  useEffect(()=>{
    const b=['users',u];
    const map=(set_,fc)=>s=>{const m={};s.forEach(d=>m[d.id]=d.data());set_(m);fc&&!s.metadata.fromCache&&setReady(true)};
    const handleError=error=>{if(error.code==='permission-denied')signOut(auth).catch(console.error);else console.error(error)};
    const a=onSnapshot(collection(db,...b,'days'),map(setDays,true),handleError);
    const w=onSnapshot(collection(db,...b,'weeks'),map(setWeeks),handleError);
    const s=onSnapshot(doc(db,...b,'meta','settings'),x=>setSet(x.data()||{}),handleError);
    return()=>{a();w();s()};
  },[u]);
  const s=useMemo(()=>({...DEF,...set,plan:{...DEF.plan,...set.plan}}),[set]);
  const w=(c,id,p)=>setDoc(doc(db,'users',u,c,id),p,{merge:true});
  const api={day:(k,p)=>w('days',k,p),week:(k,p)=>w('weeks',k,p),settings:p=>w('meta','settings',p)};
  return{days,weeks,s,ready,api};
}

function useIdleSignOut(uid){
  useEffect(()=>{
    const key=`mizumi:last-activity:${uid}`;
    let lastActivity=Date.now(),lastPersisted=lastActivity;
    try{
      const saved=Number(localStorage.getItem(key));
      if(Number.isFinite(saved)&&saved>0)lastActivity=saved;
      else localStorage.setItem(key,String(lastActivity));
      lastPersisted=lastActivity;
    }catch{}
    if(Date.now()-lastActivity>=IDLE_TIMEOUT){signOut(auth).catch(console.error);return}
    const activity=()=>{
      lastActivity=Date.now();
      if(lastActivity-lastPersisted<2000)return;
      lastPersisted=lastActivity;
      try{localStorage.setItem(key,String(lastActivity))}catch{}
    };
    const syncActivity=event=>{
      if(event.key!==key||!event.newValue)return;
      const saved=Number(event.newValue);
      if(Number.isFinite(saved))lastActivity=Math.max(lastActivity,saved);
    };
    const checkIdle=()=>{
      try{
        const saved=Number(localStorage.getItem(key));
        if(Number.isFinite(saved))lastActivity=Math.max(lastActivity,saved);
      }catch{}
      if(Date.now()-lastActivity>=IDLE_TIMEOUT)signOut(auth).catch(console.error);
    };
    const events=['pointerdown','keydown','touchstart','scroll'];
    events.forEach(name=>window.addEventListener(name,activity,{passive:true}));
    window.addEventListener('storage',syncActivity);
    document.addEventListener('visibilitychange',checkIdle);
    const timer=setInterval(checkIdle,10000);
    return()=>{
      events.forEach(name=>window.removeEventListener(name,activity));
      window.removeEventListener('storage',syncActivity);
      document.removeEventListener('visibilitychange',checkIdle);
      clearInterval(timer);
    };
  },[uid]);
}

function Login({authError=''}){
  const[e,setE]=useState(''),[p,setP]=useState(''),[m,setM]=useState('in'),[err,setErr]=useState(authError);
  useEffect(()=>{if(authError)setErr(authError)},[authError]);
  const[theme]=useState(()=>['light','dark','sakura','sakura-dark','snow','snow-dark'][Math.floor(Math.random()*6)]);
  useEffect(()=>{document.documentElement.dataset.theme=theme},[theme]);
  const markLogin=()=>{
    try{sessionStorage.setItem('mizumi:pending-login','1')}catch{}
    const id=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const attempt=JSON.stringify({id,createdAt:Date.now()});
    try{localStorage.setItem(SESSION_ATTEMPT_KEY,attempt)}catch{}
    try{sessionStorage.setItem(SESSION_ATTEMPT_KEY,attempt)}catch{}
    return id;
  };
  const go=async ev=>{ev.preventDefault();setErr('');
    const attemptId=markLogin();try{const credential=await(m==='in'?signInWithEmailAndPassword:createUserWithEmailAndPassword)(auth,e,p);markActivity(credential.user.uid)}catch(x){clearSessionAttempt(attemptId);try{sessionStorage.removeItem('mizumi:pending-login')}catch{}setErr(x.code||String(x))}};
  const google=async()=>{setErr('');const attemptId=markLogin();try{const credential=await signInWithPopup(auth,new GoogleAuthProvider());markActivity(credential.user.uid)}catch(x){clearSessionAttempt(attemptId);try{sessionStorage.removeItem('mizumi:pending-login')}catch{}setErr(x.code||String(x))}};
  return <><ThemeBackground theme={theme}/><main className="login"><form className="card" onSubmit={go}>
    <h1>Mizumi 🌸</h1>
    <PromoCarousel/>
    <input type="email" placeholder="Email" value={e} onChange={x=>setE(x.target.value)} required/>
    <input type="password" placeholder="Password" value={p} onChange={x=>setP(x.target.value)} required minLength={6}/>
    {err&&<p className="err">{err}</p>}
    <button className="pri">{m==='in'?'Sign in':'Create account'}</button>
    <button type="button" onClick={google}>Continue with Google</button>
    <button type="button" className="link" onClick={()=>setM(m==='in'?'up':'in')}>{m==='in'?'Need an account?':'Have an account?'}</button>
  </form></main></>;
}

function ThemeBackground({theme}){
  const particles=useMemo(()=>Array.from({length:22},()=>({
    left:Math.random()*100,
    delay:Math.random()*-24,
    duration:14+Math.random()*15,
    drift:(Math.random()*2-1)*180,
    spin:(Math.random()*2-1)*600,
    size:14+Math.random()*14
  })),[]);
  const sakura=theme==='sakura'||theme==='sakura-dark',snow=theme==='snow'||theme==='snow-dark';
  return <div className={`theme-bg theme-bg-${theme}`} aria-hidden="true">
    {(sakura||snow)&&particles.map((particle,i)=><span key={i} className={`falling-particle ${snow?'snowflake':'petal'}`} style={{
    '--particle-left':`${particle.left}%`,'--particle-delay':`${particle.delay}s`,'--particle-duration':`${particle.duration}s`,
    '--particle-drift':`${particle.drift}px`,'--particle-spin':`${particle.spin}deg`,'--particle-size':`${snow?particle.size*.78:particle.size}px`
  }}>{snow?'❄':'🌸'}</span>)}
  </div>;
}

function Shell({user}){
  useIdleSignOut(user.uid);
  const d=useData(user.uid),[tab,setTab]=useState('plan'),[week,setWeek]=useState(monday(today())),[welcomeQuote,setWelcomeQuote]=useState(null),quoteStarted=useRef(false);
  const[dateTick,setDateTick]=useState(0);
  useEffect(()=>{
    const now=new Date(),next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,2);
    const timer=setTimeout(()=>setDateTick(value=>value+1),Math.max(1,next-now));
    return()=>clearTimeout(timer);
  },[dateTick]);
  useEffect(()=>{
    document.documentElement.dataset.theme=d.s.theme;
    document.title='mizumi 🌸';
  },[d.s.theme]);
  useEffect(()=>{
    if(quoteStarted.current)return;
    quoteStarted.current=true;
    try{
      if(sessionStorage.getItem('mizumi:pending-login')!=='1')return;
      sessionStorage.removeItem('mizumi:pending-login');
    }catch{return}
    const date=today(),storageKey=`mizumi:daily-quote:${user.uid}`;
    let cached;
    try{
      cached=JSON.parse(localStorage.getItem(storageKey)||'null');
    }catch{}
    if(cached?.date===date&&cached.text){setWelcomeQuote({text:cached.text,author:cached.author||'Unknown'});return}
    const apiKey=import.meta.env.VITE_QUOTE_API_KEY;
    if(!apiKey)return;
    let cancelled=false;
    fetch('https://api.api-ninjas.com/v2/randomquotes?categories=inspirational',{headers:{'X-Api-Key':apiKey}})
      .then(response=>{if(!response.ok)throw new Error(`Quote API returned ${response.status}`);return response.json()})
      .then(rows=>{
        const quote=rows?.[0];
        if(!quote?.quote||cancelled)return;
        const item={text:quote.quote,author:quote.author||'Unknown'};
        try{localStorage.setItem(storageKey,JSON.stringify({date,...item}))}catch{}
        setWelcomeQuote(item);
        d.api.week(monday(date),{quote:{t:item.text,a:item.author}}).catch(console.error);
      })
      .catch(error=>console.warn('Could not load today’s quote:',error));
    return()=>{cancelled=true};
  },[user.uid]);
  const P={week,setWeek,days:d.days,weeks:d.weeks,s:d.s,api:d.api};
  return <><ThemeBackground theme={d.s.theme}/><div className="app">
    <header className="bar0"><h1>Mizumi 🌸</h1>
      <nav>{[['plan','Planner'],['health','Health'],['set','Settings']].map(([k,l])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{l}</button>)}</nav>
      <div><button onClick={()=>signOut(auth)}>Sign out</button></div></header>
    {tab==='plan'&&<Planner {...P} ready={d.ready} uidv={user.uid}/>}
    {tab==='health'&&<Health {...P}/>}
    {tab==='set'&&<Settings s={d.s} api={d.api}/>}
  </div>{welcomeQuote&&<QuoteWelcome quote={welcomeQuote} onClose={()=>setWelcomeQuote(null)}/>}</>;
}

function QuoteWelcome({quote,onClose}){
  const[phase,setPhase]=useState('shown'),panel=useRef(null);
  useEffect(()=>{
    const timer=setTimeout(()=>{
      const box=panel.current?.getBoundingClientRect(),target=document.querySelector('.quote')?.getBoundingClientRect();
      if(box&&target){
        panel.current.style.setProperty('--fly-x',`${target.left+target.width/2-(box.left+box.width/2)}px`);
        panel.current.style.setProperty('--fly-y',`${target.top+target.height/2-(box.top+box.height/2)}px`);
        panel.current.style.setProperty('--fly-scale',`${Math.min(.8,target.width/box.width)}`);
      }
      requestAnimationFrame(()=>setPhase(box&&target?'flying':'fading'));
    },5000);
    return()=>clearTimeout(timer);
  },[]);
  const finish=e=>{if(e.target===panel.current&&e.propertyName==='transform'&&phase==='flying')onClose()};
  return <div className={`quote-welcome ${phase}`} aria-label="Daily quote">
    <section ref={panel} className="quote-welcome-panel" role="dialog" aria-modal="true" aria-labelledby="welcome-quote-title" onTransitionEnd={finish}>
      <button className="quote-welcome-close" type="button" aria-label="Close quote" onClick={onClose}>×</button>
      <span className="quote-kicker">A little inspiration for today</span>
      <h2 id="welcome-quote-title">“{quote.text}”</h2>
      <p>— {quote.author}</p>
    </section>
  </div>;
}

export default function App(){
  const[u,setU]=useState(undefined),[authError,setAuthError]=useState('');
  useEffect(()=>{
    let active=true;
    const unsubscribe=onAuthStateChanged(auth,current=>{
      if(!current){if(active)setU(null);return}
      if(active){setU(undefined);setAuthError('')}
      const attemptId=readSessionAttempt();
      httpsCallable(functions,'claimSingleDeviceSession')(attemptId?{attemptId}:{}).then(async response=>{
        if(response.data?.customToken){
          clearSessionAttempt(attemptId);
          const credential=await signInWithCustomToken(auth,response.data.customToken);
          if(active&&auth.currentUser?.uid===current.uid)setU(credential.user);
          return;
        }
        if(active&&auth.currentUser?.uid===current.uid)setU(current);
      }).catch(async error=>{
        console.warn('Could not claim the active device session:',error);
        const code=error.code||'';
        const message=code==='functions/permission-denied'
          ?'This account was signed in on another device. Sign in here to make this the active device.'
          :code==='functions/not-found'
            ?'Single-device login is not deployed for this Firebase project yet. Deploy the claimSingleDeviceSession Cloud Function, then try again.'
            :code==='functions/unavailable'||code==='functions/deadline-exceeded'
              ?'Firebase session verification is unavailable. Check your connection and confirm the Cloud Function is deployed in us-central1.'
              :code==='functions/failed-precondition'
                ?'Firebase rejected the session function setup. Check that Cloud Functions is enabled and the project has the required billing plan.'
                :code==='functions/internal'
                  ?'The session function failed on Firebase. Check its Cloud Functions logs and confirm its service account can create Firebase custom tokens.'
              :code==='functions/unauthenticated'
                ?'Your sign-in expired before this device could be verified. Sign in again.'
                :code==='auth/invalid-custom-token'||code==='auth/custom-token-mismatch'
                  ?'Firebase rejected the device-session token. Check the Cloud Function service-account permissions and Firebase project configuration.'
                :code==='auth/network-request-failed'
                  ?'Network error while activating this device. Check your connection and sign in again.'
                  :`Could not verify the device session${code?` (${code})`:''}. Check that claimSingleDeviceSession is deployed and try again.`;
        if(active)setAuthError(message);
        if(auth.currentUser?.uid===current.uid)await signOut(auth).catch(console.error);
      });
    });
    return()=>{active=false;unsubscribe()};
  },[]);
  if(u===undefined)return <div className="boot">Loading</div>;
  return u?<Shell user={u}/>:<Login authError={authError}/>;
}
