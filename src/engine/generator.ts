import { tracks, type Exercise, type Profile, type Block, type Session } from '../db/schema'
import { targetFor } from './overload'
const gearAliases:Record<string,string>={
 '':'body weight',none:'body weight',bodyweight:'body weight','body weight':'body weight',mat:'body weight',
 dumbbells:'dumbbell',bands:'band',resistance_band:'band',loop_band:'band',
 barbells:'barbell',ez_bar:'barbell',trap_bar:'barbell',plates:'barbell',
 'flat_bench':'bench','pull_up_bar':'pull-up bar',cables:'cable',
 'air_bike':'cardio equipment',bicycle:'cardio equipment',elliptical:'cardio equipment',treadmill:'cardio equipment',rower:'cardio equipment',ski_erg:'cardio equipment',stair_climber:'cardio equipment',stationary_bike:'cardio equipment',
 'battle_rope':'conditioning equipment',climbing_rope:'conditioning equipment',medicine_ball:'conditioning equipment',slam_ball:'conditioning equipment',sandbag:'conditioning equipment',wall_ball:'conditioning equipment',sled:'conditioning equipment',jump_rope:'conditioning equipment',wrist_roller:'conditioning equipment',ab_wheel:'conditioning equipment',
 bosu_ball:'balance equipment',stability_ball:'balance equipment',plyo_box:'plyometric equipment',rings:'suspension equipment',suspension_trainer:'suspension equipment'
}
function canonicalGear(value:string){
 const key=value.toLowerCase().trim()
 if(gearAliases[key])return gearAliases[key]
 if(key==='cable')return 'cable'
 if(key==='kettlebell'||key==='dumbbell'||key==='barbell'||key==='bench'||key==='band')return key
 if(key.includes('machine')||['leg_press','leg_curl','leg_extension','hack_squat','dip_station','glute_ham_developer','pec_deck'].includes(key))return 'machine'
 return 'specialty equipment'
}
export function gearFor(e:Exercise) {
 return (Array.isArray(e.equipment)?e.equipment:[e.equipment]).map(canonicalGear)
}
export const fits = (e:Exercise,gear:string[])=>gearFor(e).every(g=>g==='body weight'||gear.includes(g))
export const bodyweight = (e:Exercise)=>gearFor(e).every(g=>g==='body weight')
const muscles = (e:Exercise)=>e.primary_muscles.map(m=>m.trim().toLowerCase())
export const isPrep = (e:Exercise)=>/stretch|mobilit|warm.?up|yoga|pilates/i.test(e.category)||Boolean(e.tags?.some(tag=>/stretch|mobilit|warm.?up|yoga|pilates/i.test(tag)))
export function isHold(exercise:Exercise):boolean{
 const isStatic=exercise.force.toLowerCase()==='static'
 return isStatic||(/\b(hold|plank|wall sit|l-sit|dead hang|bridge)\b/i.test(exercise.name)&&exercise.force.toLowerCase()==='static')
}
const localDay=(date:Date)=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
export function weeklySummary(history:Session[],target:number,referenceDate=new Date()){
 const monday=new Date(referenceDate);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
 const days=Array.from({length:7},(_,index)=>{const date=new Date(monday);date.setDate(monday.getDate()+index);return {key:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][index],date:localDay(date),completed:false,sessions:0}})
 const counts=new Map<string,number>()
 for(const session of history){const key=localDay(new Date(session.completedAt));counts.set(key,(counts.get(key)??0)+1)}
 for(const day of days){day.sessions=counts.get(day.date)??0;day.completed=day.sessions>0}
 return {days,sessions:days.reduce((count,day)=>count+day.sessions,0),target}
}
export function sessionFocusLabel(blocks:Block[]):string{
 const muscles=blocks.filter(block=>block.kind==='primary'||block.kind==='accessory').flatMap(block=>musclesFor(block.exercise))
 if(!muscles.length)return 'Full Body'
 if(muscles.includes('full body'))return 'Full Body'
 const chest=muscles.some(m=>/pectoralis|chest/.test(m)),core=muscles.some(m=>/abdomin|oblique|core|erector_spinae|quadratus_lumborum/.test(m))
 const lower=muscles.some(m=>/quadriceps|hamstring|glute|calf|gastrocnemius|soleus|adductor|abductor/.test(m))
 const back=muscles.some(m=>/latissimus|trapezius|rhomboid|infraspinatus|supraspinatus|lower.?back/.test(m))
 const arms=muscles.some(m=>/biceps|triceps|brachialis|brachioradialis|forearm|deltoid/.test(m))
 if((chest||back||core)&&lower&&arms)return 'Full Body'
 if(lower&&!chest&&!back)return 'Lower Body'
 if(back&&arms)return 'Back & Arms'
 if(chest&&core)return 'Chest & Core'
 if(chest&&arms)return 'Chest & Arms'
 if(back&&core)return 'Back & Core'
 const groups=[chest?'Chest':'',back?'Back':'',core?'Core':'',lower?'Lower Body':'',arms?'Arms':''].filter(Boolean)
 return groups.length>1?groups.slice(0,2).join(' & '):groups[0]??'Full Body'
}
const musclesFor=(exercise:Exercise)=>exercise.primary_muscles.map(m=>m.trim().toLowerCase())
function recentFatigue(history:Session[],catalog:Exercise[],now=Date.now()):Set<string>{
 const latest=[...history].sort((a,b)=>b.completedAt.localeCompare(a.completedAt))[0]
 if(!latest)return new Set()
 const elapsed=now-Date.parse(latest.completedAt)
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>48*60*60*1000)return new Set()
 const ids=new Set(latest.sets.map(set=>set.exerciseId))
 return new Set(catalog.filter(exercise=>ids.has(exercise.id)).flatMap(musclesFor))
}
function preferFresh(pool:Exercise[],fatigued:Set<string>):Exercise[]{
 if(!fatigued.size)return pool
 const fresh=pool.filter(exercise=>!musclesFor(exercise).some(muscle=>fatigued.has(muscle)))
 return fresh.length?fresh:pool
}
export function alternatives(original:Exercise, catalog:Exercise[], gear:string[], station?:string[]) {
  const primary=muscles(original)
  return catalog.filter(e=>e.id!==original.id && fits(e,gear) && (!station || fits(e,station)) &&
    e.mechanic.toLowerCase()===original.mechanic.toLowerCase() && isPrep(e)===isPrep(original) &&
    muscles(e).some(m=>primary.includes(m)))
    .sort((a,b)=>muscles(b).filter(m=>primary.includes(m)).length-muscles(a).filter(m=>primary.includes(m)).length || Number(b.force===original.force)-Number(a.force===original.force))
}
export function generate(catalog:Exercise[], p:Profile, history:Session[], seed=0):Block[] {
  const eligible=catalog.filter(e=>fits(e,p.gear))
  let pool=eligible.filter(e=>!isPrep(e))
  if (p.single) {
    const stations=[...p.gear.filter(g=>g!=='body weight').map(g=>[g,...(p.gear.includes('bench')?['bench']:[])]),[]]
    const usable=stations.filter(g=>pool.some(e=>!bodyweight(e)&&fits(e,g)))
    pool=pool.filter(e=>fits(e,usable[seed%usable.length]??[]))
  }
  const prep=eligible.filter(isPrep)
  const rotate=<T,>(arr:T[])=>{const n=seed%Math.max(1,arr.length);return [...arr.slice(n),...arr.slice(0,n)]}
  const track=tracks[p.track]
  const fatigued=recentFatigue(history,catalog)
  const compound=pool.filter(e=>e.mechanic.toLowerCase()==='compound')
  const favored = p.track==='Form' ? compound.filter(e=>muscles(e).some(m=>/abdominal|core|lower.?back|rectus_abdominis|transverse_abdominis|obliques|erector_spinae|quadratus_lumborum/.test(m))) : p.track==='Cross-X' ? compound.filter(e=>e.met>=5) : compound.filter(e=>p.track!=='Bulk'||!bodyweight(e))
  const main=rotate(preferFresh(favored.length?favored:compound.length?compound:pool,fatigued))[0]
  if(!main) return []
  const blocks:Block[]=[]
  const add=(exercise:Exercise,kind:Block['kind'],sets:number)=>{
    const work=kind==='primary'||kind==='accessory'
    const [min,max]=work?track.reps:[5,8]
    const target=work?targetFor(exercise.id,min,max,bodyweight(exercise),history):{weight:0,reps:5}
    blocks.push({exercise,kind,sets,min,max,rest:work?track.rest:0,...target,...(isHold(exercise)||((kind==='warmup'||kind==='cooldown')&&isPrep(exercise))?{holdSeconds:30}:{})})
  }
  if(prep.length) add(rotate(prep)[0],'warmup',1)
  add(main,'primary',p.minutes===15?2:3)
  const mainMuscles=muscles(main)
  const formScore=(e:Exercise)=>Number(muscles(e).some(m=>/abdominal|core|lower.?back|rectus_abdominis|transverse_abdominis|obliques|erector_spinae|quadratus_lumborum|glute/.test(m)))
  const rest=rotate(preferFresh(pool.filter(e=>e.id!==main.id),fatigued)).sort((a,b)=>(p.track==='Form'?formScore(b)-formScore(a):0)||Number(muscles(a).some(m=>mainMuscles.includes(m)))-Number(muscles(b).some(m=>mainMuscles.includes(m))))
  let budget=p.minutes*60-180-(track.rest+65)*blocks.find(b=>b.kind==='primary')!.sets
  const count=p.minutes===15?1:p.minutes===30?3:p.minutes===45?5:7
  for(const ex of rest.slice(0,count)){
    const sets=p.minutes>=45?3:2
    if (budget<(track.rest+65)*sets) break
    add(ex,'accessory',sets)
    budget-=(track.rest+65)*sets
  }
  if(prep.length) add(rotate(prep)[prep.length-1],'cooldown',1)
  return blocks
}
export function executionOrder(blocks:Block[],track:Profile['track']):Block[] {
  if(track!=='Lean-X'&&track!=='Cross-X') return blocks
  const accessories=blocks.filter(b=>b.kind==='accessory')
  const circuits=Array.from({length:Math.max(0,...accessories.map(b=>b.sets))},(_,round)=>
    accessories.filter(b=>b.sets>round).map(b=>({...b,sets:1}))).flat()
  return [...blocks.filter(b=>b.kind==='warmup'||b.kind==='primary'),...circuits,...blocks.filter(b=>b.kind==='cooldown')]
}

