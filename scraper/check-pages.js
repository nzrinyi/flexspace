import {launch,context,visit} from './browser.js'
import {recreation} from './parsers/ottawaRecParser.js'
import {facilities} from '../src/facilities.ts'
import {DateTime} from 'luxon'
const b=await launch()
try{
const p=await (await context(b)).newPage()
const r=await visit(p,'https://booking.biblioottawalibrary.ca/program?page=0%2C0')
await p.waitForTimeout(2000)
const cards=p.locator('.timely-modern-list-event')
for(let i=0;i<10;i++){
const next=p.getByRole('button',{name:'load more'})
if(!await next.count()||i===9)break
const n=await cards.count()
await next.click({timeout:4000})
await cards.nth(n).waitFor({timeout:5000})
}
console.log("::notice::"+await cards.count()+" "+(await cards.last().getAttribute("id")))
const found=cards.filter({hasText:/St-Laurent|Vanier|Rideau|Elmvale Acres/i}).filter({hasText:/babytime|toddler|family storytime|stay (and|&) play|contes en famille/i})
console.log("::notice::"+JSON.stringify((await found.allInnerTexts()).slice(0,4)))
const el=await found.count()?found.first():cards.first()
await el.click()
await p.waitForTimeout(1500)
console.log("::notice::"+p.url()+" "+JSON.stringify(p.frames().map(x=>x.url())).slice(0,600))
}catch(e){console.log("::warning::"+e.message.split("\n")[0])}
await b.close()
