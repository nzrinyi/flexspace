const log=x=>console.log("::notice::"+JSON.stringify(x).slice(0,3000))
const {properties:p}=await fetch("https://api.weather.gc.ca/collections/citypageweather-realtime/items/on-118?f=json").then(r=>r.json())
log([p.name,p.forecastGroup.forecasts.map(f=>[f.period.value.en,f.temperatures?.temperature?.[0]?.value.en,f.abbreviatedForecast.pop?.value])])
log(p.forecastGroup.forecasts[2])
for(const model of ['gem_seamless','ecmwf_ifs025','gfs_seamless']){
const r=await fetch("https://api.open-meteo.com/v1/forecast?latitude=45.4375&longitude=-75.6579&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,precipitation_probability_max,weather_code&timezone=America%2FToronto&forecast_days=7&models="+model)
const d=await r.json();log([model,r.status,d.daily||d.reason])
}
