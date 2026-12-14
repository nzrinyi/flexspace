import {fetchOttRec,recreation} from './parsers/ottawaRecParser.js'
import {facilities} from '../src/facilities.ts'
import {DateTime} from 'luxon'
const data=await fetchOttRec()
for(const f of facilities.slice(0,4)){
const events=[...recreation(data,f,DateTime.now().setZone('America/Toronto')).values()]
console.log("::notice::"+JSON.stringify([f.facilityId,events.length,[...new Set(events.map(e=>e.title))],events.filter(e=>e.isCancelled).map(e=>[e.date,e.startTime,e.notes]).slice(0,4),events.filter(e=>e.reservationRequired).length,events.filter(e=>e.isPlayFree).length]))
}
