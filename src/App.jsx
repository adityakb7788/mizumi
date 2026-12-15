import {useEffect,useMemo,useState} from 'react';
import {onAuthStateChanged,signOut,signInWithEmailAndPassword,createUserWithEmailAndPassword,signInWithPopup,GoogleAuthProvider} from 'firebase/auth';
import {collection,doc,onSnapshot,setDoc} from 'firebase/firestore';
import {auth,db} from './firebase';
import {uid} from './ui';
import {monday,today} from './lib/dates';
import Planner from './Planner';
import Health from './Health';
import Settings from './Settings';

const DEF={
  cats:[{id:'work',name:'Work',color:'#2f6fed'},{id:'code',name:'Coding',color:'#12a594'},{id:'learn',name:'Learning',color:'#d49200'},{id:'health',name:'Health',color:'#e5484d'},{id:'life',name:'Life',color:'#8e4ec6'}],
  habits:[{id:'h1',name:'Workout'},{id:'h2',name:'Read'},{id:'h3',name:'Sleep by 11'}],
  defaults:[{id:'d1',title:'Review PRs',cat:'work'},{id:'d2',title:'Solve 1 problem',cat:'code'}],
  countdowns:[],scheduled:[],waterGoal:8,sleepGoal:7.5,theme:'light',
  plan:{name:'Problem backlog',total:'',start:'',wk:2,sat:4,sun:4,skip:''}};

function useData(u){
  const[days,setDays]=useState({}),[weeks,setWeeks]=useState({}),[set,setSet]=useState({}),[ready,setReady]=useState(false);
  useEffect(()=>{
    const b=['users',u];
    const map=(set_,fc)=>s=>{const m={};s.forEach(d=>m[d.id]=d.data());set_(m);fc&&!s.metadata.fromCache&&setReady(true)};
    const a=onSnapshot(collection(db,...b,'days'),map(setDays,true));
    const w=onSnapshot(collection(db,...b,'weeks'),map(setWeeks));
    const s=onSnapshot(doc(db,...b,'meta','settings'),x=>setSet(x.data()||{}));
    return()=>{a();w();s()};
  },[u]);
  const s=useMemo(()=>({...DEF,...set,plan:{...DEF.plan,...set.plan}}),[set]);
  const w=(c,id,p)=>setDoc(doc(db,'users',u,c,id),p,{merge:true});
  const api={day:(k,p)=>w('days',k,p),week:(k,p)=>w('weeks',k,p),settings:p=>w('meta','settings',p)};
  return{days,weeks,s,ready,api};
}

function Login(){
  const[e,setE]=useState(''),[p,setP]=useState(''),[m,setM]=useState('in'),[err,setErr]=useState('');
  const go=async ev=>{ev.preventDefault();setErr('');
    try{await(m==='in'?signInWithEmailAndPassword:createUserWithEmailAndPassword)(auth,e,p)}catch(x){setErr(x.code||String(x))}};
  return <main className="login"><form className="card" onSubmit={go}>
    <h1>Daily</h1>
    <input type="email" placeholder="Email" value={e} onChange={x=>setE(x.target.value)} required/>
    <input type="password" placeholder="Password" value={p} onChange={x=>setP(x.target.value)} required minLength={6}/>
    {err&&<p className="err">{err}</p>}
    <button className="pri">{m==='in'?'Sign in':'Create account'}</button>
    <button type="button" onClick={()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(x=>setErr(x.code))}>Continue with Google</button>
    <button type="button" className="link" onClick={()=>setM(m==='in'?'up':'in')}>{m==='in'?'Need an account?':'Have an account?'}</button>
  </form></main>;
}

function Shell({user}){
  const d=useData(user.uid),[tab,setTab]=useState('plan'),[week,setWeek]=useState(monday(today()));
  useEffect(()=>{document.documentElement.dataset.theme=d.s.theme},[d.s.theme]);
  const P={week,setWeek,days:d.days,weeks:d.weeks,s:d.s,api:d.api};
  return <div className="app">
    <header className="bar0"><h1>Daily</h1>
      <nav>{[['plan','Planner'],['health','Health'],['set','Settings']].map(([k,l])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{l}</button>)}</nav>
      <div><button onClick={()=>d.api.settings({theme:d.s.theme==='dark'?'light':'dark'})}>{d.s.theme==='dark'?'Light':'Dark'}</button><button onClick={()=>signOut(auth)}>Sign out</button></div></header>
    {tab==='plan'&&<Planner {...P} ready={d.ready} uidv={user.uid}/>}
    {tab==='health'&&<Health {...P}/>}
    {tab==='set'&&<Settings s={d.s} api={d.api}/>}
  </div>;
}

export default function App(){
  const[u,setU]=useState(undefined);
  useEffect(()=>onAuthStateChanged(auth,setU),[]);
  if(u===undefined)return <div className="boot">Loading</div>;
  return u?<Shell user={u}/>:<Login/>;
}
