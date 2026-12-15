const log=(...x)=>console.log("::notice::"+JSON.stringify(x).slice(0,2800))
await Promise.all(["citypageweather-realtime/items/on-118?f=json","citypageweather-realtime/items?locationCode=on-118&limit=1&f=json","climate-daily/items?CLIMATE_IDENTIFIER=6106000&sortby=-LOCAL_DATE&limit=5&f=json","climate-daily/items?CLIMATE_IDENTIFIER=6105976&sortby=-LOCAL_DATE&limit=5&f=json","climate-daily/items?CLIMATE_IDENTIFIER=6106001&sortby=-LOCAL_DATE&limit=5&f=json"].map(async url=>{
try{
const res=await fetch("https://api.weather.gc.ca/collections/"+url,{signal:AbortSignal.timeout(24000)})
const data=await res.json()
const p=data.properties||data.features?.[0]?.properties
if(!p||url.startsWith("climate"))return log(url,res.status,p||data)
log(url,Object.keys(p),p.location,p.warnings)
log(url,Object.keys(p.forecastGroup||{}),p.forecastGroup?.forecast?.[0]||p.forecastGroup)
}catch(e){log(url,e.message)}
}))
