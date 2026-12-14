import {launch,context,visit} from './browser.js'
import {recreation} from './parsers/ottawaRecParser.js'
import {facilities} from '../src/facilities.ts'
import {DateTime} from 'luxon'
const b=await launch()
try{
const p=await (await context(b)).newPage()
const r=await visit(p,'https://booking.biblioottawalibrary.ca/program?page=0%2C0')
await p.waitForTimeout(2000)
console.log("::notice::"+await p.evaluate(()=>{
const el=[...document.querySelectorAll('*')].find(x=>x.children.length===0&&x.textContent.includes('Centre 507'))
return JSON.stringify([Array.from(document.links).map(a=>a.href).slice(0,12),Array.from(document.querySelectorAll('button')).slice(-10).map(x=>[x.innerText,x.title,x.ariaLabel]),document.body.innerText.slice(-300),Array.from({length:8},(_,i)=>{let x=el;while(i--)x=x?.parentElement;return x?.outerHTML.slice(0,180)})])
}))
}catch(e){console.log("::warning::"+e.message.split("\n")[0])}
await b.close()
