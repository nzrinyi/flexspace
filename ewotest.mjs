import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']})
try{
const ctx=await b.newContext({permissions:['notifications'],viewport:{width:360,height:780}})
const p=await ctx.newPage()
p.setDefaultTimeout(22000)
await p.addInitScript(()=>{
const mocked={endpoint:"https://example.invalid/ewo-test",keys:{auth:"a".repeat(22),p256dh:"b".repeat(87)}}
let sub=null
PushManager.prototype.subscribe=async function(opts){
 if(!opts.applicationServerKey)throw Error("Missing public key")
 sub={toJSON:()=>mocked,unsubscribe:async()=>{sub=null;return true}}
 return sub
}
PushManager.prototype.getSubscription=async()=>sub
})
await p.goto((process.env.ROOT||'http://127.0.0.1:4392')+'/weather/',{waitUntil:"domcontentloaded"})
p.on("response",r=>{if(r.status()>=400)console.log("::notice::"+new URL(r.url()).hostname+" "+r.status())})
const open=()=>p.getByRole('button',{name:"EWO settings"}).click()
const toggle=p.getByLabel('Daily notification')
const save=async()=>{
await p.getByRole('button',{name:"Save",exact:true}).click()
await p.waitForFunction(()=>!document.querySelector('dialog[open]')||document.querySelector('.wt-push [role=alert]'))
if(await p.locator('.wt-push [role=alert]').count())throw Error(await p.locator('.wt-push [role=alert]').innerText())
}
await open()
await toggle.check()
assert.equal(await p.locator('input[type=time]').inputValue(),'07:00')
assert.equal(await p.locator('.wt-push fieldset :checked').count(),4)
assert(await p.locator('dialog').evaluate(d=>d.scrollWidth===d.clientWidth))
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
console.log('::notice::Default time and mobile UI passed')
if(process.env.ROOT){
 await save()
 console.log("::notice::Saved simulated subscription to live Firestore")
 await open()
 await p.locator('input[type=time]').fill('08:25')
 await p.getByLabel('Wind speed').check()
 await save()
 await open()
 assert.equal(await p.locator('input[type=time]').inputValue(),'08:25')
 await toggle.uncheck()
 await save()
 console.log("::notice::Edited and removed simulated subscription")
}
const c=await ctx.newCDPSession(p)
const reg=new Promise(resolve=>c.on("ServiceWorker.workerRegistrationUpdated",e=>{if(e.registrations[0])resolve(e.registrations[0].registrationId)}))
await c.send('ServiceWorker.enable')
await c.send('ServiceWorker.deliverPushMessage',{origin:new URL(p.url()).origin,registrationId:await reg,data:JSON.stringify({body:'Feels like -7°C',date:'example'})})
await p.waitForFunction(async()=> (await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.body==='Feels like -7°C'))
console.log('::notice::Service worker displayed simulated notification')
}catch(e){console.log("::error::"+e.message.split("\n")[0]);process.exitCode=1}finally{await b.close()}
