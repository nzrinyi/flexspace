import { useEffect, useState } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import { GoogleAuthProvider, signInWithPopup, signOut, getAuth } from "firebase/auth";
import { initializeApp, getApps } from "firebase/app";
import { addDoc, collection, doc, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, Timestamp, where, type DocumentData } from "firebase/firestore";
import { app } from "./firebase";
import { FlexBack } from "./FlexBack";
import { useInstall } from "./install";
import "./niro.css";

const vehicleApp = getApps().find(a => a.name === "niro") ?? initializeApp(app.options, "niro");
const account = getAuth(vehicleApp);
const db = getFirestore(vehicleApp);
const labels = {force:"Force refresh (wake car)", climate:"Precondition climate", lock:"Lock", unlock:"Unlock", charge_start:"Start charge", charge_stop:"Stop charge"};
type Action = keyof typeof labels;
const quantity = (v:unknown, unit:string) => typeof v === "number" ? v.toLocaleString(undefined,{maximumFractionDigits:1}) + unit : "Unavailable";
const flag = (v:unknown, yes:string, no:string) => v == null ? "Unavailable" : v ? yes : no;
function age(value:Timestamp | undefined, now:number) {
  if (!value) return "Awaiting first reading";
  const minutes = Math.max(0, Math.floor((now-value.toMillis())/60000));
  return minutes < 1 ? "Just now" : minutes < 60 ? minutes+" min ago" : Math.floor(minutes/60)+" h ago";
}

export default function Niro({back}:{back:()=>void}) {
  useInstall("niro");
  const [user,loading] = useAuthState(account);
  const [error,setError] = useState("");
  return <main className="niro"><FlexBack onClick={back}/><header><small>MY GARAGE · CANADA</small><h1>Niro EV</h1><p>2026 Kia Niro EV Wave</p></header>
    {loading ? <p>Checking sign-in…</p> : user ? <><Vehicle key={user.uid} email={user.email ?? ""}/><button onClick={()=>signOut(account)}>Sign out</button></> :
    <button onClick={()=>signInWithPopup(account,new GoogleAuthProvider()).catch(()=>setError("Google sign-in did not complete. Please try again."))}>Continue with Google</button>}
    {error && !user && <p role="alert">{error}</p>}</main>;
}

function Vehicle({email}:{email:string}) {
  const [state,setState] = useState<DocumentData|null>(null);
  const [error,setError] = useState("");
  const [now,setNow] = useState(Date.now);
  useEffect(()=>{
    const timer = setInterval(()=>setNow(Date.now()),30000);
    const stop = onSnapshot(doc(db,"ev/latest"), {includeMetadataChanges:true}, snapshot=>{
      if (snapshot.metadata.fromCache) return;
      setError(""); setState(snapshot.data() ?? {});
    },err=>{setState(null);setError(err.code==="permission-denied" ? "Access denied. This Google account isn’t on the vehicle access list." : "Vehicle data unavailable. Check your connection.")});
    return ()=>{stop();clearInterval(timer)};
  },[]);
  if (!state) return <p role="status">{error || "Checking vehicle access…"}</p>;
  const charge=state.ev_battery_percentage;
  return <><section className="niro-power"><small>Traction battery</small><h2>{quantity(charge,"%")}</h2>
    <div className="niro-meter"><i style={{width:Math.max(0, Math.min(100,charge ?? 0))+"%"}}/></div>
    <p>80% daily target · AC limit {quantity(state.ev_target_range_charge_AC,"%")}</p><strong>{quantity(state.ev_driving_range," km")} estimated range</strong></section>
    <p>Last synced {age(state.polled_at,now)} · Vehicle reading {age(state.last_updated_at,now)}</p>
    {state.last_error && <p role="alert">{state.last_error}</p>}
    <div className="niro-grid">{[
      ["Charge port",flag(state.ev_battery_is_plugged_in,"Plugged in","Unplugged")],
      ["Charging",flag(state.ev_battery_is_charging,"Charging","Idle")],
      ["12V auxiliary battery",quantity(state.car_battery_percentage,"%")],
      ["Doors",flag(state.is_locked,"Locked","Unlocked")],
      ["Cabin climate",flag(state.air_control_is_on,"On","Off")],
      ["Odometer",quantity(state.odometer," km")]
    ].map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong>{label.startsWith("12V") && typeof state.car_battery_percentage==="number" && state.car_battery_percentage<50 && <mark>Low auxiliary charge</mark>}</article>)}</div>
    <History now={now}/><Controls email={email}/></>;
}

function History({now}:{now:number}) {
  const [days,setDays]=useState(1);
  const [rows,setRows]=useState<DocumentData[]>([]);
  const [error,setError]=useState("");
  const end=Math.floor(now/60000)*60000+60000;
  const start=end-days*86400000;
  useEffect(()=>{
    setRows([]);setError("");
    return onSnapshot(query(collection(db,"ev_history"),where("polled_at",">=",Timestamp.fromMillis(start)),orderBy("polled_at")),snap=>setRows(snap.docs.map(d=>d.data())),()=>setError("History unavailable."));
  },[start]);
  return <section><h2>Battery history</h2><label>Period <select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={1}>Last 24 hours</option><option value={7}>Last 7 days</option></select></label>
    {error || !rows.length ? <p>{error || "Waiting for telemetry samples."}</p> :
    [["ev_battery_percentage","Charge","%"],["ev_driving_range","Range"," km"]].map(([field,label,unit])=>{
      const samples=rows.filter(r=>typeof r[field]==="number");
      const max=field==="ev_battery_percentage"?100:Math.max(1,...samples.map(r=>r[field]));
      const pts=samples.map(r=>[3+294*(r.polled_at.toMillis()-start)/(end-start),53-50*r[field]/max]);
      return <figure key={field}><figcaption>{label} · {quantity(samples[samples.length-1]?.[field],unit)}</figcaption><svg viewBox="0 0 300 56" role="img" aria-label={label+" trend, scale 0 to "+max+unit}><path d="M0 53H300" stroke="currentColor" opacity=".25"/><polyline fill="none" stroke="currentColor" strokeWidth="2" points={pts.map(p=>p.join(",")).join(" ")}/>{pts.length>0 && <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r="2" fill="currentColor"/>}</svg><small>{new Date(start).toLocaleDateString()} · 0–{max}{unit}</small></figure>;
    })}</section>;
}

function Controls({email}:{email:string}) {
  const [temp,setTemp]=useState(21);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [commands,setCommands]=useState<DocumentData[]>([]);
  useEffect(()=>onSnapshot(query(collection(db,"ev_commands"),orderBy("created_at","desc"),limit(5)),s=>setCommands(s.docs.map(d=>({...d.data(),id:d.id}))),()=>setError("Could not load command status.")),[]);
  async function submit(action:Action) {
    const warning=action==="force"?"This wakes the vehicle and uses its 12V battery. ":"";
    if (!confirm(warning+"Queue "+labels[action]+(action==="climate"?" at "+temp+" °C":"")+"?")) return;
    setBusy(true);setError("");
    try {await addDoc(collection(db,"ev_commands"),{action,temperature:temp,requested_by:email,status:"pending",expires_at:Timestamp.fromMillis(Date.now()+15*60000),created_at:serverTimestamp()});}
    catch {setError("Command could not be queued. Check access and connectivity.")}
    finally {setBusy(false)}
  }
  return <section><h2>Vehicle controls</h2><label>Cabin temperature <select value={temp} onChange={e=>setTemp(Number(e.target.value))}>{[20,21,22].map(n=><option key={n} value={n}>{n} °C</option>)}</select></label>
    <div className="niro-controls">{(Object.keys(labels) as Action[]).map(action=><button key={action} disabled={busy || !navigator.onLine} onClick={()=>submit(action)}>{labels[action]}</button>)}</div>
    <p>After queuing, open GitHub Actions and run <b>process_queue</b> within 15 minutes. <a href="https://github.com/nzrinyi/flexspace/actions/workflows/poll-ev.yml" target="_blank" rel="noreferrer">Open workflow ↗</a></p>
    {error && <p role="alert">{error}</p>}<ul aria-live="polite">{commands.map(c=><li key={c.id}>{labels[c.action as Action]} · {c.status}{c.message && " — "+c.message}</li>)}</ul></section>;
}
