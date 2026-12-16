import { chromium } from 'playwright'
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'})
const p=await b.newPage()
p.setDefaultTimeout(18000)
const click=name=>p.getByText(name,{exact:true}).first().click()
const count=async s=>{await p.locator(s).first().waitFor();return p.locator(s).count()}
async function widths(){
for(const width of [320,390,1200]){
 await p.setViewportSize({width,height:800})
 const actual=await p.evaluate(()=>document.documentElement.scrollWidth)
 if(actual>width)throw Error('Overflow '+width+' -> '+actual)
}}
try{
await p.goto('https://flexspace-1.web.app/?app=weather')
console.log('::notice::Rows '+await count('.wt tbody tr')+' '+await p.locator('.wt-health').innerText().then(x=>x.replaceAll('\n',' ')))
await count('.wt-watch p')
console.log("::notice::"+(await p.locator(".wt-watch").innerText()).replaceAll("\n"," "))
const row=p.locator(".wt tbody tr").first()
console.log("::notice::"+(await row.innerText()).replace(/\s+/g," "))
const ow=await row.locator("td").last().innerText()
if(!ow.includes("Partial day") || ow.includes("Outlier"))throw Error("Partial-day handling failed")
await widths()
await click('Forecast drift')
await p.locator('.wt-strip button').nth(4).click()
console.log('::notice::Points '+await count('.wt-chart circle'))
await widths()
await click('Accuracy')
console.log('::notice::Actuals '+await count('.wt-actual'))
await widths()
await click('Refresh')
await count('dialog[open]')
await p.keyboard.press('Escape')
await click('Flex Space')
await count('strong:text("Ottawa Forecast Tracker")')
console.log('::notice::Mobile, desktop, refresh settings and launcher passed')
}catch(e){console.log('::error::'+e.message.split('\n')[0]+' '+(await p.locator('body').innerText()).slice(0,280).replaceAll('\n',' '));process.exitCode=1}finally{await b.close()}
