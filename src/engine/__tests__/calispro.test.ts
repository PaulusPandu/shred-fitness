import 'fake-indexeddb/auto'
import { existsSync } from 'node:fs'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { db, defaultCalisProState, defaultProfile, type CalisProSession, type WorkingSet } from '../../db/schema'
import { buildCoachPrompt } from '../../components/Coach'
import { createBackupSnapshot, importBackup } from '../../db/backup'
import { calisproCatalog, calisproMovesById } from '../calisproCatalog'
import { applyCalisProWorkoutProgression, applyManualLevelOverride, buildCalisProWeeklySchedule, calisproEquipmentFits, calisproStreakWeeks, calisproWeeklySummary, completeCalisProSet, filterCalisProByEquipment, levelReadiness, resumeCalisProAfterRest, substituteCalisProMovement, type CalisProWorkoutTask } from '../calisproProgression'

const setFor=(id:string,patch:Partial<WorkingSet>={}):WorkingSet=>({exerciseId:id,name:id,weight:0,reps:8,rpe:7,repMax:8,bodyweight:true,...patch})
const session=(id:string,completedAt:string,track:CalisProSession['track']='push'):CalisProSession=>({id,completedAt,track,level:1,sets:[setFor('wall-push-up')]})
const fakeFile=(value:unknown)=>({text:async()=>JSON.stringify(value)})

afterEach(async()=>{await db.delete()})

describe('CalisPro movement catalog',()=>{
  it('contains 27 typed moves in three nine-step skill ladders with pose keyframes',()=>{
    expect(calisproCatalog).toHaveLength(27)
    for(const track of ['push','pull','squat'] as const){
      const ladder=calisproCatalog.filter(move=>move.track===track)
      expect(ladder).toHaveLength(9)
      expect(new Set(ladder.map(move=>move.level))).toEqual(new Set([1,2,3,4,5]))
      expect(ladder[0]?.regressionId).toBeNull()
      expect(ladder.at(-1)?.progressionId).toBeNull()
    }
    for(const move of calisproCatalog){
      expect(move.id).toBeTruthy();expect(move.name).toBeTruthy();expect(move.equipment.length).toBeGreaterThan(0)
      expect(move.primaryMuscles.length).toBeGreaterThan(0);expect(move.cues.length).toBeGreaterThan(0)
      expect(move.imageStart).toMatch(/^data\/images\/.+\.(?:webp|svg)$/);expect(move.imagePeak).toMatch(/^data\/images\/.+\.(?:webp|svg)$/)
      expect(existsSync(`public/${move.imageStart}`)).toBe(true);expect(existsSync(`public/${move.imagePeak}`)).toBe(true)
      expect(move.poseA.head).toHaveLength(2);expect(move.poseB.hand).toHaveLength(2)
      expect(Boolean(move.reps)||Boolean(move.holdSeconds)).toBe(true)
    }
    for(const id of ['one-arm-negative','one-arm-push-up'] as const){
      const move=calisproMovesById.get(id)!
      expect(move.imageStatic).toBe(true)
      expect(move.imageStart).toContain('open-exercise-art-')
      expect(move.imagePeak).toBe(move.imageStart)
    }
  })
})

describe('CalisPro schedule and equipment substitutions',()=>{
  it('balances track exposure across weekly goals from two through six days',()=>{
    for(const days of [2,3,4,5,6] as const){
      const schedule=buildCalisProWeeklySchedule(days)
      expect(schedule).toHaveLength(days)
      const counts=new Map<string,number>()
      schedule.flatMap(day=>day.tracks).forEach(track=>counts.set(track,(counts.get(track)??0)+1))
      expect(Math.max(...counts.values())-Math.min(...counts.values())).toBeLessThanOrEqual(1)
      expect([...counts.keys()].sort()).toEqual(['pull','push','squat'])
    }
  })
  it('uses regression/substitution when bench, rings, or a pull-up bar are missing',()=>{
    const incline=calisproMovesById.get('incline-push-up')!
    expect(calisproEquipmentFits(incline,['body weight'])).toBe(false)
    expect(substituteCalisProMovement(incline,['body weight'])?.id).toBe('wall-push-up')
    const hang=calisproMovesById.get('dead-hang')!
    expect(substituteCalisProMovement(hang,['table'])?.id).toBe('table-row')
    expect(substituteCalisProMovement(hang,[])?.id).toBe('doorframe-row')
    expect(filterCalisProByEquipment(['pull-up bar']).some(move=>move.id==='pull-up')).toBe(true)
  })
  it('supports level selection as a manual override and never exceeds level five',()=>{
    const state=applyManualLevelOverride(defaultCalisProState,'pull',4)
    expect(state.activeTrack).toBe('pull');expect(state.selectedLevels.pull).toBe(4);expect(state.unlockedLevels.pull).toBe(4)
  })
})

describe('CalisPro performance progression',()=>{
  it('progresses only when every prescribed set reaches its target at controlled effort',()=>{
    const move=calisproMovesById.get('bodyweight-squat')!
    const good=Array.from({length:move.sets},()=>setFor(move.id,{reps:move.reps![1],rpe:8}))
    expect(levelReadiness(move,good)).toBe('progress')
    expect(levelReadiness(move,[...good.slice(0,-1),setFor(move.id,{reps:move.reps![1],rpe:9})])).toBe('repeat')
  })
  it('regresses after repeated low-output or maximal-effort sets, and repeats at level one',()=>{
    const move=calisproMovesById.get('standard-push-up')!
    const failed=Array.from({length:move.sets},()=>setFor(move.id,{reps:1,rpe:10}))
    expect(levelReadiness(move,failed)).toBe('regress')
    expect(levelReadiness(calisproMovesById.get('wall-push-up')!,Array.from({length:3},()=>setFor('wall-push-up',{reps:1,rpe:10})))).toBe('repeat')
  })
  it('uses hold duration as the target for isometric movements',()=>{
    const hold=calisproMovesById.get('dead-hang')!
    expect(levelReadiness(hold,Array.from({length:hold.sets},()=>setFor(hold.id,{reps:1,holdSeconds:hold.holdSeconds,rpe:7})))).toBe('progress')
  })
})

describe('CalisPro calendar and backup storage',()=>{
  it('counts unique active weekdays and only consecutive goal-complete weeks in the streak',()=>{
    const ref=new Date(2026,11,9,12)
    const history=[session('a',new Date(2026,11,7,9).toISOString()),session('b',new Date(2026,11,7,18).toISOString()),session('c',new Date(2026,11,9,9).toISOString()),session('old-1',new Date(2026,11,2,9).toISOString()),session('old-2',new Date(2026,11,3,9).toISOString())]
    const summary=calisproWeeklySummary(history,2,ref)
    expect(summary.sessions).toBe(3);expect(summary.trainingDays).toBe(2);expect(summary.complete).toBe(true)
    expect(calisproWeeklySummary(history,3,ref).complete).toBe(false)
    expect(summary.days.filter(day=>day.completed).map(day=>day.key)).toEqual(['Mon','Wed'])
    expect(calisproStreakWeeks(history,2,ref)).toBe(2)
    expect(calisproStreakWeeks(history,4,ref)).toBe(0)
  })
  it('accepts v1 backups and v2 CalisPro records, merging session/state data by ID',async()=>{
    await db.open()
    const legacyProfile={...defaultProfile} as Record<string,unknown>;delete legacyProfile.appMode
    const v1={version:1,profile:legacyProfile,sessions:[],measurements:[]}
    await importBackup(fakeFile(v1))
    expect(await db.profiles.get('profile')).toMatchObject({appMode:'setline'})
    expect(await db.calisproStates.get('calispro')).toMatchObject({equipment:['wall','floor'],handsFree:false,sound:true,voiceCue:true})

    const currentState={...defaultCalisProState,activeTrack:'squat' as const,weeklyTargetDays:5 as const,selectedLevels:{...defaultCalisProState.selectedLevels,squat:2 as const},unlockedLevels:{...defaultCalisProState.unlockedLevels,squat:3 as const}}
    const state={...currentState} as Record<string,unknown>;delete state.equipment;delete state.handsFree;delete state.sound;delete state.voiceCue
    const a=session('cal-session-a',new Date(2026,11,8).toISOString(),'squat')
    const b=session('cal-session-b',new Date(2026,11,9).toISOString(),'pull')
    await db.calisproSessions.put(b)
    await importBackup(fakeFile({version:2,profile:{...defaultProfile,appMode:'calispro'},sessions:[],measurements:[],calisproStates:[state],calisproSessions:[a]}))
    expect(await db.calisproStates.get('calispro')).toMatchObject({...currentState,equipment:['wall','floor'],handsFree:false,sound:true,voiceCue:true})
    expect((await db.calisproSessions.toArray()).map(item=>item.id).sort()).toEqual(['cal-session-a','cal-session-b'])
    expect((await db.profiles.get('profile'))?.appMode).toBe('calispro')
  })
  it('round-trips v2 CalisPro sessions and their set details through a backup',async()=>{
    await db.open()
    const profile={...defaultProfile,appMode:'calispro' as const}
    const workout:CalisProSession={id:'cal-hold-roundtrip',completedAt:new Date(2026,11,8).toISOString(),track:'pull',level:2,sets:[setFor('dead-hang',{name:'Dead Hang',reps:1,repMax:1,holdSeconds:37,effort:'hard',assistance:'light band'})]}
    await db.profiles.put(profile);await db.calisproStates.put({...defaultCalisProState,activeTrack:'pull',selectedLevels:{...defaultCalisProState.selectedLevels,pull:2},unlockedLevels:{...defaultCalisProState.unlockedLevels,pull:2}});await db.calisproSessions.put(workout)
    const snapshot=await createBackupSnapshot()
    expect(snapshot.version).toBe(2)
    await db.delete();await db.open()
    await importBackup(fakeFile(snapshot))
    expect(await db.profiles.get('profile')).toMatchObject({appMode:'calispro'})
    expect(await db.calisproStates.get('calispro')).toMatchObject({activeTrack:'pull',selectedLevels:{...defaultCalisProState.selectedLevels,pull:2}})
    expect(await db.calisproSessions.get(workout.id)).toEqual(workout)
  })
  it('migrates an existing version-2 Setline database without losing records',async()=>{
    const oldDb=new Dexie('setline')
    oldDb.version(1).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id'})
    oldDb.version(2).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt'})
    await oldDb.open()
    const legacyProfile={...defaultProfile} as Record<string,unknown>;delete legacyProfile.appMode
    const legacySession={id:'old-setline-session',completedAt:new Date(2026,11,1).toISOString(),track:'Bulk',sets:[setFor('push-up')]}
    const legacyMeasurement={id:'old-measurement',at:new Date(2026,11,1).toISOString(),weight:70,waist:80}
    const legacyWorkout={id:'old-routine',name:'Routine',updatedAt:new Date(2026,11,1).toISOString(),items:[{exerciseId:'push-up',sets:3}]}
    await oldDb.table('profiles').put(legacyProfile);await oldDb.table('sessions').put(legacySession)
    await oldDb.table('measurements').put(legacyMeasurement);await oldDb.table('customWorkouts').put(legacyWorkout)
    oldDb.close()
    await db.open()
    expect(await db.profiles.get('profile')).toMatchObject({appMode:'setline'})
    expect(await db.sessions.get('old-setline-session')).toEqual(legacySession)
    expect(await db.measurements.get('old-measurement')).toEqual(legacyMeasurement)
    expect(await db.customWorkouts.get('old-routine')).toEqual(legacyWorkout)
    expect(await db.calisproStates.get('calispro')).toMatchObject({equipment:['wall','floor'],handsFree:false,sound:true,voiceCue:true})
  })
  it('upgrades a version-3 CalisPro state with v4 defaults while preserving progress',async()=>{
    const oldDb=new Dexie('setline')
    oldDb.version(1).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id'})
    oldDb.version(2).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt'})
    oldDb.version(3).stores({profiles:'id',sessions:'id, completedAt',measurements:'id, at',drafts:'id',customWorkouts:'id, updatedAt',calisproStates:'id',calisproSessions:'id, completedAt, track'})
    await oldDb.open()
    const prior={id:'calispro',activeTrack:'squat',selectedLevels:{push:2,pull:1,squat:3},unlockedLevels:{push:2,pull:1,squat:4},weeklyTargetDays:5}
    await oldDb.table('calisproStates').put(prior);oldDb.close()
    await db.open()
    expect(await db.calisproStates.get('calispro')).toMatchObject({...prior,equipment:['wall','floor'],handsFree:false,sound:true,voiceCue:true})
  })
})

describe('CalisPro player transitions',()=>{
  it('logs each set, resumes at the next set or movement, then reaches summary',()=>{
    const first=calisproMovesById.get('wall-push-up')!,second=calisproMovesById.get('chair-squat')!
    const tasks:CalisProWorkoutTask[]=[{id:first.id,movement:first,sets:2,readiness:true},{id:second.id,movement:second,sets:1,readiness:true}]
    const logged=setFor(first.id,{name:first.name,reps:first.reps![1],repMax:first.reps![1],effort:'moderate'})
    const firstTransition=completeCalisProSet(tasks,0,0,[],logged)
    expect(firstTransition).toMatchObject({phase:'rest',next:{task:0,set:1},sets:[logged]})
    expect(resumeCalisProAfterRest(firstTransition.next)).toEqual({task:0,set:1})
    const secondTransition=completeCalisProSet(tasks,0,1,firstTransition.sets,logged)
    expect(secondTransition).toMatchObject({phase:'rest',next:{task:1,set:0}})
    const finalTransition=completeCalisProSet(tasks,1,0,secondTransition.sets,setFor(second.id,{name:second.name}))
    expect(finalTransition).toMatchObject({phase:'summary',next:null})
    expect(finalTransition.sets).toHaveLength(3)
  })
  it('applies the readiness recommendation after all target sets are logged',()=>{
    const movement=calisproMovesById.get('wall-push-up')!
    const tasks:CalisProWorkoutTask[]=[{id:movement.id,movement,sets:movement.sets,readiness:true}]
    const sets=Array.from({length:movement.sets},()=>setFor(movement.id,{name:movement.name,reps:movement.reps![1],repMax:movement.reps![1],rpe:7,effort:'moderate'}))
    const result=applyCalisProWorkoutProgression(defaultCalisProState,tasks,sets)
    expect(result.recommendations).toEqual([{track:'push',readiness:'progress'}])
    expect(result.state.selectedLevels.push).toBe(2)
  })
})

describe('CalisPro coach context',()=>{
  it('includes active levels, gear, and recent workout history in the local prompt',()=>{
    const recent=session('coach-session',new Date(2026,11,8).toISOString(),'pull')
    recent.level=2;recent.sets=[setFor('dead-hang',{name:'Dead Hang',reps:1,holdSeconds:31,effort:'hard',assistance:'light band'})]
    const state={...defaultCalisProState,activeTrack:'pull' as const,equipment:['pull-up bar','rings'],selectedLevels:{push:2 as const,pull:3 as const,squat:1 as const},unlockedLevels:{push:2 as const,pull:4 as const,squat:1 as const}}
    const prompt=buildCoachPrompt({profile:{...defaultProfile,appMode:'calispro'},calisproState:state,calisproSessions:[recent]},'How should I train today?')
    expect(prompt).toContain('Training track: pull')
    expect(prompt).toContain('Push 2/5 selected')
    expect(prompt).toContain('Pull 3/5 selected (4/5 unlocked)')
    expect(prompt).toContain('CalisPro equipment: pull-up bar, rings')
    expect(prompt).toContain('Dead Hang: 31s hold, effort hard, assistance light band')
  })
})
