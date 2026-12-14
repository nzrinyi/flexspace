import {launch,context,visit} from './browser.js'
import {recreation} from './parsers/ottawaRecParser.js'
import {facilities} from '../src/facilities.ts'
import {DateTime} from 'luxon'
const b=await launch()
try{
const p=await (await context(b)).newPage()
const r=await visit(p,'https://booking.biblioottawalibrary.ca/program?page=0%2C0')
await p.waitForTimeout(2000)
console.log('::notice::OPL '+r.status()+' '+(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,1600))
console.log('::notice::Rows '+await p.locator('.views-row,article').first().evaluate(el=>el.outerHTML.replace(/\s+/g,' ').slice(0,2600)).catch(()=>'')) 
}catch(e){console.log('::warning::'+e.message.split('\n')[0])}
try{const page=await (await context(b)).newPage()
console.log('::notice::City '+(await recreation(page,facilities[0],DateTime.now().startOf('day'))).size)
}catch(e){console.log('::warning::'+e.message.split('\n')[0])}
await b.close()
