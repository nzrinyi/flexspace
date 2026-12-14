const res=await fetch("https://data.ottrec.ca/export/latest.json",{headers:{"User-Agent":"LittleOutingsOttawa/1.0"}})
const log=x=>console.log("::notice::"+JSON.stringify(x).slice(0,3400))
log(res.status)
const data=await res.json()
log(data)
function walk(x){
if(!x||typeof x!=="object")return
if(Object.values(x).some(v=>typeof v==="string"&&/place-listing\/(st-laurent-complex|canterbury-recreation-complex|splash-wave-pool|lowertown-community-centre-and-pool)/.test(v))){log(x);return}
Object.values(x).forEach(walk)
}
walk(data)
