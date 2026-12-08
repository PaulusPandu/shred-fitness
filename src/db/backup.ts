import {db,presets,tracks,withProfileDefaults,defaultCalisProState,type Goal,type Profile,type Session,type Measurement,type CustomWorkout,type CalisProState,type CalisProSession,type CalisProTrack,type CalisProLevel} from './schema'
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null
const num=(v:unknown,min=0)=>typeof v==='number'&&Number.isFinite(v)&&v>=min
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))
const str=(v:unknown)=>typeof v==='string'&&v.trim().length>0
const track=(v:unknown)=>typeof v==='string'&&Object.hasOwn(tracks,v)
const goal=(v:unknown):v is Goal=>['build_muscle','lose_fat','athletic','mobility'].includes(String(v))
const calisproTracks:CalisProTrack[]=['push','pull','squat']
const level=(v:unknown):v is CalisProLevel=>Number.isInteger(v)&&Number(v)>=1&&Number(v)<=5
const customWorkout=(v:unknown):v is CustomWorkout=>object(v)&&str(v.id)&&str(v.name)&&date(v.updatedAt)&&Array.isArray(v.items)&&v.items.length>0&&v.items.every(item=>
 object(item)&&str(item.exerciseId)&&Number.isInteger(item.sets)&&num(item.sets,1)&&Number(item.sets)<=20)
const calisproState=(v:unknown):v is CalisProState=>{
 if(!object(v)||v.id!=='calispro'||!calisproTracks.includes(v.activeTrack as CalisProTrack)||!object(v.selectedLevels)||!object(v.unlockedLevels)||!Number.isInteger(v.weeklyTargetDays)||Number(v.weeklyTargetDays)<2||Number(v.weeklyTargetDays)>6)return false
 const selected=v.selectedLevels,unlocked=v.unlockedLevels
 return calisproTracks.every(t=>level(selected[t])&&level(unlocked[t])&&Number(selected[t])<=Number(unlocked[t]))&&
  (v.equipment===undefined||Array.isArray(v.equipment)&&v.equipment.every(str))&&(v.handsFree===undefined||typeof v.handsFree==='boolean')&&
  (v.sound===undefined||typeof v.sound==='boolean')&&(v.voiceCue===undefined||typeof v.voiceCue==='boolean')
}
const normalizeCalisProState=(value:CalisProState):CalisProState=>({...defaultCalisProState,...value})
const workingSet=(v:unknown)=>object(v)&&str(v.exerciseId)&&str(v.name)&&num(v.weight)&&num(v.reps,1)&&num(v.repMax,1)&&num(v.rpe,0)&&Number(v.rpe)<=10&&typeof v.bodyweight==='boolean'&&
 (v.holdSeconds===undefined||num(v.holdSeconds,1))&&(v.effort===undefined||['easy','moderate','hard','max'].includes(String(v.effort)))&&(v.assistance===undefined||typeof v.assistance==='string')
const calisproSession=(v:unknown):v is CalisProSession=>object(v)&&str(v.id)&&date(v.completedAt)&&calisproTracks.includes(v.track as CalisProTrack)&&level(v.level)&&Array.isArray(v.sets)&&v.sets.every(workingSet)
export function normalizeBackupProfile(profile:Partial<Profile>):Profile { return withProfileDefaults(profile) }
export async function createBackupSnapshot(){
 const tables=[db.profiles,db.sessions,db.measurements,db.customWorkouts,db.calisproStates,db.calisproSessions] as const
 return db.transaction('r',tables,async()=>({
  version:2,profile:await db.profiles.get('profile')??null,sessions:await db.sessions.toArray(),measurements:await db.measurements.toArray(),customWorkouts:await db.customWorkouts.toArray(),
  calisproStates:await db.calisproStates.toArray(),calisproSessions:await db.calisproSessions.toArray()
 }))
}
export async function exportBackup(){
 const data=await createBackupSnapshot()
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='setline-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export async function importBackup(file:Pick<File,'text'>){
 const d:unknown=JSON.parse(await file.text())
 if(!object(d)||(d.version!==1&&d.version!==2)||!Array.isArray(d.sessions)||!Array.isArray(d.measurements))throw Error('Choose a supported Setline backup.')
 const p=d.profile
 if(p!==null&&(!object(p)||p.id!=='profile'||typeof p.preset!=='string'||(p.preset!=='Custom'&&!Object.hasOwn(presets,p.preset))||
  !track(p.track)||(p.goal!==undefined&&!goal(p.goal))||(p.appMode!==undefined&&!['setline','calispro'].includes(String(p.appMode)))||(p.weeklyTarget!==undefined&&![2,3,4,5,6].includes(Number(p.weeklyTarget)))||(p.voiceCue!==undefined&&typeof p.voiceCue!=='boolean')||![15,30,45,60].some(n=>n===p.minutes)||!Array.isArray(p.gear)||!p.gear.every(str)||typeof p.single!=='boolean'||typeof p.coach!=='boolean'||!str(p.model)))throw Error('Invalid backup profile.')
 if(!d.sessions.every(s=>object(s)&&str(s.id)&&date(s.completedAt)&&track(s.track)&&Array.isArray(s.sets)&&s.sets.every(workingSet)))throw Error('Invalid workout history.')
 if(!d.measurements.every(m=>object(m)&&str(m.id)&&date(m.at)&&(m.weight===null||num(m.weight,0.01))&&(m.waist===null||num(m.waist,0.01))&&(m.weight!==null||m.waist!==null)))throw Error('Invalid measurements.')
 if(d.customWorkouts!==undefined&&(!Array.isArray(d.customWorkouts)||!d.customWorkouts.every(customWorkout)))throw Error('Invalid custom workouts.')
 if(d.calisproStates!==undefined&&(!Array.isArray(d.calisproStates)||!d.calisproStates.every(calisproState)))throw Error('Invalid CalisPro state.')
 if(d.calisproSessions!==undefined&&(!Array.isArray(d.calisproSessions)||!d.calisproSessions.every(calisproSession)))throw Error('Invalid CalisPro workout history.')
 await db.transaction('rw',[db.profiles,db.sessions,db.measurements,db.customWorkouts,db.calisproStates,db.calisproSessions],async()=>{
  if(p)await db.profiles.put(withProfileDefaults(p as unknown as Partial<Profile>))
  if(Array.isArray(d.calisproStates)&&d.calisproStates.length)await db.calisproStates.bulkPut((d.calisproStates as CalisProState[]).map(normalizeCalisProState))
  else if(d.version===1)await db.calisproStates.put(await db.calisproStates.get('calispro')??defaultCalisProState)
  await db.sessions.bulkPut(d.sessions as Session[])
  await db.measurements.bulkPut(d.measurements as Measurement[])
  if(Array.isArray(d.customWorkouts)&&d.customWorkouts.length)await db.customWorkouts.bulkPut(d.customWorkouts as CustomWorkout[])
  if(Array.isArray(d.calisproSessions)&&d.calisproSessions.length)await db.calisproSessions.bulkPut(d.calisproSessions as CalisProSession[])
 })
}
