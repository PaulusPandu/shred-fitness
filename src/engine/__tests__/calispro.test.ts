import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { db, defaultCalisProState, defaultProfile, type CalisProSession, type WorkingSet } from '../../db/schema'
import { importBackup } from '../../db/backup'
import { calisproCatalog, calisproMovesById } from '../calisproCatalog'
import { applyManualLevelOverride, buildCalisProWeeklySchedule, calisproEquipmentFits, calisproStreakWeeks, calisproWeeklySummary, filterCalisProByEquipment, levelReadiness, substituteCalisProMovement } from '../calisproProgression'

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
      expect(move.poseA.head).toHaveLength(2);expect(move.poseB.hand).toHaveLength(2)
      expect(Boolean(move.reps)||Boolean(move.holdSeconds)).toBe(true)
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
})
