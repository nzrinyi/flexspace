for(const id of ['6106000','6105976','6106001']){
const {features}=await fetch("https://api.weather.gc.ca/collections/climate-daily/items?CLIMATE_IDENTIFIER="+id+"&sortby=-LOCAL_DATE&limit=5&f=json").then(r=>r.json())
console.log('::notice::'+JSON.stringify(features.map(({properties:p})=>[p.ID,p.MAX_TEMPERATURE,p.MIN_TEMPERATURE,p.TOTAL_PRECIPITATION,p.TOTAL_SNOW])))
}
