import type { CalisProLevel, CalisProSession, CalisProState, CalisProTrack, WorkingSet } from '../db/schema'
import { calisproCatalog, calisproMovesById, type CalisProMoveId, type CalisProMovement } from './calisproCatalog'

export interface CalisProScheduleDay { day:number; tracks:CalisProTrack[] }
const tracks:CalisProTrack[]=['push','pull','squat']
export function buildCalisProWeeklySchedule(targetDays:2|3|4|5|6, rotation=0):CalisProScheduleDay[] {
  if(targetDays===2)return [{day:0,tracks:['push','pull','squat']},{day:1,tracks:['squat','push','pull']}]
  const offset=((rotation%3)+3)%3
  return Array.from({length:targetDays},(_,day)=>({day,tracks:[tracks[(day+offset)%3]!]}))
}

const normalized=(gear:readonly string[])=>new Set(gear.map(item=>item.trim().toLowerCase().replaceAll('_',' ').replace(/\s+/g,' ')))
export function calisproEquipmentFits(move:CalisProMovement,gear:readonly string[]):boolean {
  if(move.equipment.includes('none'))return true
  // A wall is a fixed household surface, not a piece of carried equipment.
  if(move.equipment.includes('wall'))return true
  const owned=normalized(gear)
  return move.equipment.some(item=>owned.has(item))
}
export function filterCalisProByEquipment(gear:readonly string[],catalog:readonly CalisProMovement[]=calisproCatalog):CalisProMovement[] {
  return catalog.filter(move=>calisproEquipmentFits(move,gear))
}
export function substituteCalisProMovement(moveOrId:CalisProMovement|CalisProMoveId,gear:readonly string[],catalog:readonly CalisProMovement[]=calisproCatalog):CalisProMovement|undefined {
  const source=typeof moveOrId==='string'?calisproMovesById.get(moveOrId):moveOrId
  if(!source)return undefined
  const byId=new Map(catalog.map(move=>[move.id,move]))
  const available=(candidate:CalisProMovement|undefined)=>candidate&&calisproEquipmentFits(candidate,gear)?candidate:undefined
  const direct=available(source);if(direct)return direct
  const visited=new Set<CalisProMoveId>([source.id]);let regression=source
  while(regression.regressionId&&!visited.has(regression.regressionId)){
    visited.add(regression.regressionId)
    const next=byId.get(regression.regressionId);if(!next)break
    regression=next
    const fit=available(regression);if(fit)return fit
  }
  const sourceMuscles=new Set(source.primaryMuscles)
  const gearSet=normalized(gear)
  const ownedEquipmentMatch=(move:CalisProMovement)=>move.equipment.some(item=>item!=='wall'&&item!=='none'&&gearSet.has(item))
  return catalog.filter(move=>move.track===source.track&&move.id!==source.id&&available(move))
    .sort((a,b)=>Number(ownedEquipmentMatch(b))-Number(ownedEquipmentMatch(a))||Number(b.primaryMuscles.some(m=>sourceMuscles.has(m)))-Number(a.primaryMuscles.some(m=>sourceMuscles.has(m)))||Math.abs(a.level-source.level)-Math.abs(b.level-source.level))[0]
}

export type LevelReadiness='repeat'|'progress'|'regress'
export function levelReadiness(move:CalisProMovement,results:readonly WorkingSet[]):LevelReadiness {
  const sets=results.filter(set=>set.exerciseId===move.id)
  if(!sets.length)return 'repeat'
  const target=move.holdSeconds??move.reps?.[1]??1
  const value=(set:WorkingSet)=>move.holdSeconds?set.holdSeconds??0:set.reps
  const effort=(set:WorkingSet)=>set.rpe||0
  const enough=sets.length>=move.sets
  const allTop=sets.length>=move.sets&&sets.slice(0,move.sets).every(set=>value(set)>=target&&effort(set)<=8&&set.effort!=='hard'&&set.effort!=='max')
  if(allTop)return move.level===5?'repeat':'progress'
  const failed=sets.filter(set=>value(set)<target*0.6||effort(set)>=10||set.effort==='max').length
  if(failed>=Math.max(1,Math.ceil(Math.min(sets.length,move.sets)/2)))return move.level===1?'repeat':'regress'
  return enough?'repeat':'repeat'
}
export function applyManualLevelOverride(state:CalisProState,track:CalisProTrack,level:CalisProLevel):CalisProState {
  const max=(n:number):CalisProLevel=>Math.max(n,level) as CalisProLevel
  return {...state,activeTrack:track,selectedLevels:{...state.selectedLevels,[track]:level},unlockedLevels:{...state.unlockedLevels,[track]:max(state.unlockedLevels[track])}}
}
export function applyReadiness(state:CalisProState,track:CalisProTrack,readiness:LevelReadiness):CalisProState {
  const current=state.selectedLevels[track]
  const selected=(readiness==='progress'?Math.min(5,current+1):readiness==='regress'?Math.max(1,current-1):current) as CalisProLevel
  return {...state,selectedLevels:{...state.selectedLevels,[track]:selected},unlockedLevels:{...state.unlockedLevels,[track]:Math.max(state.unlockedLevels[track],selected) as CalisProLevel}}
}

export interface CalisProWeekDay { key:string; date:string; completed:boolean; sessions:number }
export interface CalisProWeeklySummary { sessions:number; trainingDays:number; target:number; days:CalisProWeekDay[]; complete:boolean }
const dayKey=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const mondayOf=(date:Date)=>{const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7));return d}
export function calisproWeeklySummary(history:readonly CalisProSession[],target:2|3|4|5|6,referenceDate=new Date()):CalisProWeeklySummary {
  const monday=mondayOf(referenceDate)
  const dates=Array.from({length:7},(_,index)=>{const date=new Date(monday);date.setDate(date.getDate()+index);return date})
  const map=new Map<string,number>()
  for(const session of history){const time=Date.parse(session.completedAt);if(Number.isFinite(time)){const key=dayKey(new Date(time));map.set(key,(map.get(key)??0)+1)}}
  const days=dates.map((date,index)=>({key:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][index]!,date:dayKey(date),sessions:map.get(dayKey(date))??0,completed:(map.get(dayKey(date))??0)>0}))
  const sessions=days.reduce((sum,day)=>sum+day.sessions,0),trainingDays=days.filter(day=>day.completed).length
  return {sessions,trainingDays,target,days,complete:trainingDays>=target}
}
export function calisproStreakWeeks(history:readonly CalisProSession[],target:2|3|4|5|6,referenceDate=new Date()):number {
  const weekDays=new Map<string,Set<string>>()
  for(const session of history){const time=Date.parse(session.completedAt);if(!Number.isFinite(time))continue;const date=new Date(time),week=dayKey(mondayOf(date));if(!weekDays.has(week))weekDays.set(week,new Set());weekDays.get(week)!.add(dayKey(date))}
  let cursor=mondayOf(referenceDate),streak=0
  while((weekDays.get(dayKey(cursor))?.size??0)>=target){streak++;cursor.setDate(cursor.getDate()-7)}
  return streak
}
