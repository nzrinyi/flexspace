import {chromium} from "playwright"
import assert from 'node:assert/strict'
const ctx=await chromium.launchPersistentContext("",{executablePath:"/usr/bin/google-chrome",args:["--no-sandbox"],viewport:{width:390,height:820},isMobile:true})
const base="https://flexspace-1.web.app"
try{
for(const offline of [false,true]){
await ctx.setOffline(offline)
for(const app of ["outings","weather"]){
const p=await ctx.newPage()
p.setDefaultTimeout(20000)
const cdp=await ctx.newCDPSession(p)
await cdp.send('Page.enable')
p.on('pageerror',e=>console.log(e.message.slice(0,80)))
await p.goto(base+"/"+app+"/",{waitUntil:"domcontentloaded"})
await p.waitForSelector('link[rel=manifest]',{state:'attached'})
await p.waitForFunction(()=>navigator.serviceWorker.controller)
const m=await cdp.send('Page.getAppManifest')
const manifest=JSON.parse(m.data)
assert.deepEqual((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors,[])
assert.equal(p.url(),base+'/'+app+'/')
assert.equal(manifest.start_url,'/'+app+'/')
assert.equal(manifest.scope,manifest.start_url)
assert.equal(await p.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content'),manifest.short_name)
await p.waitForSelector(app==="weather"?".wt-compare tbody tr":".signals .ok",{state:"attached"})
console.log("::notice::"+manifest.name+" verified with data "+(offline?"offline":"online"))
await p.close()
}}
}finally{await ctx.close()}
