import {db,presets,tracks,withProfileDefaults,type Goal,type Profile,type Session,type Measurement,type CustomWorkout} from './schema'
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null
const num=(v:unknown,min=0)=>typeof v==='number'&&Number.isFinite(v)&&v>=min
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))
const str=(v:unknown)=>typeof v==='string'&&v.trim().length>0
const track=(v:unknown)=>typeof v==='string'&&Object.hasOwn(tracks,v)
const goal=(v:unknown):v is Goal=>['build_muscle','lose_fat','athletic','mobility'].includes(String(v))
const customWorkout=(v:unknown):v is CustomWorkout=>object(v)&&str(v.id)&&str(v.name)&&date(v.updatedAt)&&Array.isArray(v.items)&&v.items.length>0&&v.items.every(item=>
 object(item)&&str(item.exerciseId)&&Number.isInteger(item.sets)&&num(item.sets,1)&&Number(item.sets)<=20)
export function normalizeBackupProfile(profile:Partial<Profile>):Profile { return withProfileDefaults(profile) }
export async function exportBackup(){
 const data=await db.transaction('r',db.profiles,db.sessions,db.measurements,db.customWorkouts,async()=>({
  version:1,profile:await db.profiles.get('profile')??null,sessions:await db.sessions.toArray(),measurements:await db.measurements.toArray(),customWorkouts:await db.customWorkouts.toArray()
 }))
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='setline-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export async function importBackup(file:Pick<File,'text'>){
 const d:unknown=JSON.parse(await file.text())
 if(!object(d)||d.version!==1||!Array.isArray(d.sessions)||!Array.isArray(d.measurements))throw Error('Choose a Setline version 1 backup.')
 const p=d.profile
 if(p!==null&&(!object(p)||p.id!=='profile'||typeof p.preset!=='string'||(p.preset!=='Custom'&&!Object.hasOwn(presets,p.preset))||
  !track(p.track)||(p.goal!==undefined&&!goal(p.goal))||(p.weeklyTarget!==undefined&&![2,3,4,5,6].includes(Number(p.weeklyTarget)))||(p.voiceCue!==undefined&&typeof p.voiceCue!=='boolean')||![15,30,45,60].some(n=>n===p.minutes)||!Array.isArray(p.gear)||!p.gear.every(str)||typeof p.single!=='boolean'||typeof p.coach!=='boolean'||!str(p.model)))throw Error('Invalid backup profile.')
 if(!d.sessions.every(s=>object(s)&&str(s.id)&&date(s.completedAt)&&track(s.track)&&Array.isArray(s.sets)&&s.sets.every(v=>
  object(v)&&str(v.exerciseId)&&str(v.name)&&num(v.weight)&&num(v.reps,1)&&num(v.repMax,1)&&num(v.rpe,1)&&Number(v.rpe)<=10&&typeof v.bodyweight==='boolean'&&(v.holdSeconds===undefined||num(v.holdSeconds,1)))))throw Error('Invalid workout history.')
 if(!d.measurements.every(m=>object(m)&&str(m.id)&&date(m.at)&&(m.weight===null||num(m.weight,0.01))&&(m.waist===null||num(m.waist,0.01))&&(m.weight!==null||m.waist!==null)))throw Error('Invalid measurements.')
 if(d.customWorkouts!==undefined&&(!Array.isArray(d.customWorkouts)||!d.customWorkouts.every(customWorkout)))throw Error('Invalid custom workouts.')
 await db.transaction('rw',db.profiles,db.sessions,db.measurements,db.customWorkouts,async()=>{
  if(p)await db.profiles.put(withProfileDefaults(p as unknown as Partial<Profile>))
  await db.sessions.bulkPut(d.sessions as Session[])
  await db.measurements.bulkPut(d.measurements as Measurement[])
  if(Array.isArray(d.customWorkouts)&&d.customWorkouts.length)await db.customWorkouts.bulkPut(d.customWorkouts as CustomWorkout[])
 })
}
