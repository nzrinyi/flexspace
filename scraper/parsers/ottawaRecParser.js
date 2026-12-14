import {visit} from '../browser.js'
import {parse} from './index.js'
export const blocked='Blocked by ottawa.ca (HTTP 403) from runner IP'
export async function recreation(page,facility,today){
await visit(page,'https://ottawa.ca/en/recreation-and-parks').catch(()=>null)
const res=await visit(page,facility.sourceUrl)
await page.locator('table, :is(h2,h3,h4):has-text("schedule")').first().waitFor({state:'attached',timeout:5000}).catch(()=>{})
if(res?.status()===403 || /access denied|request blocked/i.test(await page.title()))throw Error(blocked)
if(!res?.ok())throw Error('HTTP '+res?.status())
return parse(await page.content(),{...facility,sourceUrl:page.url()},today)
}
