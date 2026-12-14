import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'})
try{
const page=await browser.newPage({viewport:{width:390,height:844}})
page.on("response",res=>{if(res.url().includes("open-meteo.com"))console.log("::notice::Open-Meteo HTTP "+res.status())})
await page.goto('http://localhost:4173/?app=outings')
await page.waitForFunction(()=>navigator.serviceWorker.controller!=null)
await page.waitForTimeout(10000)
console.log('::notice::Online cards '+await page.locator('article').count()+' weather '+await page.locator('.forecast').count())
await page.context().setOffline(true)
await page.reload({waitUntil:"domcontentloaded"})
await page.waitForTimeout(2000)
console.log('::notice::Offline cards '+await page.locator('article').count()+' cached weather '+await page.locator('.forecast').count())
}finally{await browser.close()}
