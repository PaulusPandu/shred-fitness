import Dexie, { type EntityTable } from 'dexie'

export const tracks = {
  Bulk: { description:'Muscle growth and controlled strength work', reps:[8,12], rest:75 },
  'Lean-X': { description:'Dense metabolic circuits', reps:[12,16], rest:35 },
  'Cross-X': { description:'Athletic power and conditioning', reps:[5,8], rest:60 },
  Form: { description:'Mobility, balance and core control', reps:[6,10], rest:40 },
} as const
export type Track = keyof typeof tracks
export const presets = {
  'Bodyweight Only': ['body weight'],
  'Dumbbells & Bands': ['body weight','dumbbell','band'],
  'Home Garage Gym': ['body weight','dumbbell','band','barbell','bench','kettlebell','pull-up bar'],
  'Full Commercial Gym': ['body weight','dumbbell','band','barbell','bench','kettlebell','pull-up bar','cable','machine','cardio equipment','conditioning equipment','balance equipment','plyometric equipment','suspension equipment','specialty equipment'],
} as const
export type Preset = keyof typeof presets
export interface Exercise {
  id:string; name:string; category:string; force:string; mechanic:string; difficulty:string
  equipment:string | string[]; primary_muscles:string[]; secondary_muscles:string[]
  instructions:string | string[]; tips:string | string[]; met:number; tags?:string[]
}
export type Goal='build_muscle'|'lose_fat'|'athletic'|'mobility'
export type AppMode='setline'|'calispro'
export type CalisProTrack='push'|'pull'|'squat'
export type CalisProLevel=1|2|3|4|5
export interface Profile { id:'profile'; goal?:Goal; preset:Preset | 'Custom'; gear:string[]; track:Track; minutes:15|30|45|60; single:boolean; model:string; coach:boolean; weeklyTarget?:2|3|4|5|6; voiceCue?:boolean; appMode?:AppMode }
export const defaultProfile:Profile = {id:'profile',goal:'build_muscle',preset:'Bodyweight Only',gear:['body weight'],track:'Bulk',minutes:30,single:false,model:'gemma4:e4b',coach:false,weeklyTarget:4,voiceCue:true,appMode:'setline'}
export function withProfileDefaults(profile:Partial<Profile>):Profile { return {...defaultProfile,...profile,goal:profile.goal??defaultProfile.goal,weeklyTarget:profile.weeklyTarget??defaultProfile.weeklyTarget,voiceCue:profile.voiceCue??defaultProfile.voiceCue,appMode:profile.appMode??defaultProfile.appMode} as Profile }
export type CalisProEffort='easy'|'moderate'|'hard'|'max'
export interface WorkingSet { exerciseId:string; name:string; weight:number; reps:number; rpe:number; repMax:number; bodyweight:boolean; holdSeconds?:number; effort?:CalisProEffort; assistance?:string }
export interface Session { id:string; completedAt:string; track:Track; sets:WorkingSet[] }
export interface Measurement { id:string; at:string; weight:number|null; waist:number|null }
export type Phase = 'WARMUP'|'ACTIVE_SET'|'REST_TIMER'|'SUMMARY'
export interface Block { exercise:Exercise; sets:number; min:number; max:number; rest:number; kind:'warmup'|'primary'|'accessory'|'cooldown'; weight:number; reps:number; holdSeconds?:number }
export interface Draft { id:string; track:Track; blocks:Block[]; index:number; round:number; phase:Phase; gear:string[]; single:boolean; ends:number; sets:WorkingSet[] }
export interface CustomWorkout { id:string; name:string; updatedAt:string; items:{exerciseId:string;sets:number}[] }
export interface CalisProState { id:'calispro'; activeTrack:CalisProTrack; unlockedLevels:Record<CalisProTrack,CalisProLevel>; selectedLevels:Record<CalisProTrack,CalisProLevel>; weeklyTargetDays:2|3|4|5|6; equipment?:string[]; handsFree?:boolean; sound?:boolean; voiceCue?:boolean }
export interface CalisProSession { id:string; completedAt:string; track:CalisProTrack; level:CalisProLevel; sets:WorkingSet[] }
export const defaultCalisProState:CalisProState={id:'calispro',activeTrack:'push',unlockedLevels:{push:1,pull:1,squat:1},selectedLevels:{push:1,pull:1,squat:1},weeklyTargetDays:3,equipment:['wall','floor'],handsFree:false,sound:true,voiceCue:true}
export const db = new Dexie('setline') as Dexie & {
  profiles:EntityTable<Profile,'id'>; sessions:EntityTable<Session,'id'>;
  measurements:EntityTable<Measurement,'id'>; drafts:EntityTable<Draft,'id'>; customWorkouts:EntityTable<CustomWorkout,'id'>;
  calisproStates:EntityTable<CalisProState,'id'>; calisproSessions:EntityTable<CalisProSession,'id'>
}
db.version(1).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id'})
db.version(2).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt'})
db.version(3).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt',calisproStates:'id',calisproSessions:'id, completedAt, track'})
db.version(3).upgrade(async tx=>{
  await tx.table('calisproStates').put(defaultCalisProState)
  const profile=await tx.table('profiles').get('profile') as Profile|undefined
  if(profile&&!profile.appMode)await tx.table('profiles').put({...profile,appMode:'setline'})
})
db.version(4).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt',calisproStates:'id',calisproSessions:'id, completedAt, track'})
db.version(4).upgrade(async tx=>{
  const state=await tx.table('calisproStates').get('calispro') as CalisProState|undefined
  await tx.table('calisproStates').put({...defaultCalisProState,...state})
})

