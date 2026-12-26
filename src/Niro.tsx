import { useState } from "react";
import {useAuthState} from "react-firebase-hooks/auth";
import {GoogleAuthProvider,signInWithPopup,signOut,getAuth} from "firebase/auth";
import {initializeApp,getApps} from "firebase/app";
import {app} from "./firebase";
import {FlexBack} from "./FlexBack";
import "./niro.css";
const account=getAuth(getApps().find(a=>a.name==="niro")??initializeApp(app.options,"niro"));
export default function Niro({back}:{back:()=>void}){
 const [user,loading]=useAuthState(account);
 const [error,setError]=useState("");
 return <main className="niro"><FlexBack onClick={back}/><header><small>MY GARAGE</small><h1>Niro EV</h1></header>{loading?<p>Checking sign-in…</p>:user?.providerData.some(p=>p.providerId==="google.com")?<><Garage key={user.uid}/><button onClick={()=>signOut(account)}>Sign out</button></>:<button onClick={()=>signInWithPopup(account,new GoogleAuthProvider()).catch(e=>setError(e.message))}>Continue with Google</button>}{error&&<p role="alert">{error}</p>}</main>
}
type Reading={entity_id:string;state:string;attributes:{friendly_name?:string;unit_of_measurement?:string};last_updated:string};
function Garage(){
 const [url,setUrl]=useState(""),[token,setToken]=useState(""),[prefix,setPrefix]=useState("niro"),[rows,setRows]=useState<Reading[]>([]),[busy,setBusy]=useState(false),[msg,setMsg]=useState("");
 async function run(entity?:Reading){
 setBusy(true);setMsg("");
 try{
 const host=new URL(url);if(host.protocol!=="https:"||host.username||host.password)throw Error("Enter your trusted HTTPS Home Assistant address.");
 const headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
 if(entity){
 const [domain]=entity.entity_id.split(".");const service=domain==="lock"?(entity.state==="locked"?"unlock":"lock"):(entity.state==="on"?"turn_off":"turn_on");
 if(!confirm(service.replace("_"," ")+" · "+entity.attributes.friendly_name+"?"))return;
 const res=await fetch(host.origin+"/api/services/"+domain+"/"+service,{method:"POST",headers,redirect:"error",body:JSON.stringify({entity_id:entity.entity_id})});if(!res.ok)throw Error("Vehicle command failed.");
 setMsg("Command submitted. Refresh to check vehicle status.");
 }
 const res=await fetch(host.origin+"/api/states",{headers,redirect:"error",cache:"no-store"});if(!res.ok)throw Error("Check the Home Assistant address and access token.");
 const all:Reading[]=await res.json();const matches=all.filter(r=>r.entity_id.split(".")[1]?.startsWith(prefix.trim()+"_"));setRows(matches);if(!matches.length)setMsg("No entities matched this vehicle prefix.");
 }catch(e){setMsg(e instanceof Error?e.message:"Connection failed.")}finally{setBusy(false)}
 }
 return <><section><h2>Vehicle connection</h2><p>Connect your own Home Assistant server with the Hyundai / Kia Connect integration. Allow this Flex Space origin in Home Assistant’s CORS settings.</p><form onSubmit={e=>{e.preventDefault();void run()}}><fieldset disabled={busy}><label>Home Assistant HTTPS address<input type="url" required value={url} onChange={e=>{setUrl(e.target.value);setRows([]);setToken("")}}/></label><label>Home Assistant access token<input type="password" required value={token} onChange={e=>{setToken(e.target.value);setRows([])}}/></label><label>Vehicle entity prefix<input required pattern="[a-z0-9_]+" value={prefix} onChange={e=>{setPrefix(e.target.value);setRows([])}}/></label><button>{busy?"Contacting vehicle service…":rows.length?"Refresh status":"Connect vehicle"}</button></fieldset></form></section><p role="status">{msg}</p><div className="niro-grid">{rows.map(r=><article key={r.entity_id}><small>{r.attributes.friendly_name??r.entity_id}</small><strong>{r.state} {r.attributes.unit_of_measurement}</strong><small>{new Date(r.last_updated).toLocaleString()}</small>{(/^(lock|switch)\./.test(r.entity_id)&&["locked","unlocked","on","off"].includes(r.state))&&<button disabled={busy} onClick={()=>run(r)}>{({locked:"Unlock",unlocked:"Lock",on:"Turn off",off:"Turn on"})[r.state]}</button>}</article>)}</div><p><a href="https://kiaconnect.ca/" target="_blank" rel="noreferrer">Open Kia Connect Canada ↗</a></p></>
}
