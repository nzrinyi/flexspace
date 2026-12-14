const res=await fetch("https://data.ottrec.ca/export/latest.json",{headers:{"User-Agent":"LittleOutingsOttawa/1.0"}})
const log=x=>console.log("::notice::"+JSON.stringify(x).slice(0,3400))
log(res.status)
const data=await res.json()
log(Object.entries(data).map(([k,v])=>[k,Object.keys(v[0]||{}).slice(0,20)]))
for(const f of data.facility.filter(f=>/\/(st-laurent-complex|canterbury-recreation-complex|splash-wave-pool|lowertown-community-centre-and-pool)$/.test(f.url))){
const rows=Object.values(data).flat().filter(r=>r.facilityUrl===f.url&&/swim|skating/i.test(r.name))
log([f.name,[...new Set(rows.map(r=>r.name))],[...new Set(rows.map(r=>[r.startDate,r.endDate,r.rawScheduleGroup,r.exceptionsHtmlId].join('|')))],rows.find(r=>!/^20/.test(r.weekday)),rows.filter(r=>/free|cancel/i.test(r.rawActivity+r.rawTime)).slice(0,1)])
}
for(const [k,v] of Object.entries(data))if(/html/i.test(k))log(v.slice(0,2))
