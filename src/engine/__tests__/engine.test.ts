import 'fake-indexeddb/auto'
import {describe,expect,it} from 'vitest'
import {db,defaultProfile,presets,type Exercise,type Session} from '../../db/schema'
import repdbData from '../../../public/data/exercises.json'
import {alternatives,executionOrder,fits,generate,gearFor,isHold,sessionFocusLabel,weeklySummary} from '../generator'
import {targetFor} from '../overload'
import {importBackup,normalizeBackupProfile} from '../../db/backup'
import {formatMuscleName,repdbMuscleIds} from '../../components/MuscleMap'
import {formatPersonalRecord,personalRecords} from '../../components/Progress'
const catalog:Exercise[]=[
 {"id":"push-up","equipment":"body weight","category":"strength","mechanic":"compound","force":"push","primary_muscles":["chest"]},
 {"id":"incline-push-up","equipment":"body weight","category":"strength","mechanic":"compound","force":"push","primary_muscles":["chest"]},
 {"id":"air-squat","equipment":"body weight","category":"strength","mechanic":"compound","force":"push","primary_muscles":["quadriceps"]},
 {"id":"reverse-lunge","equipment":"body weight","category":"strength","mechanic":"compound","force":"push","primary_muscles":["quadriceps"]},
 {"id":"goblet-squat","equipment":"dumbbell","category":"strength","mechanic":"compound","force":"push","primary_muscles":["quadriceps"]},
 {"id":"floor-press","equipment":"dumbbell","category":"strength","mechanic":"compound","force":"push","primary_muscles":["chest"]},
 {"id":"cable-fly","equipment":"cable","category":"strength","mechanic":"isolation","force":"push","primary_muscles":["chest"]},
 {"id":"leg-press","equipment":"machine","category":"strength","mechanic":"compound","force":"push","primary_muscles":["quadriceps"]},
 {"id":"hip-flexor-stretch","equipment":"body weight","category":"stretch","mechanic":"isolation","force":"static","primary_muscles":["hip flexors"]},
 {"id":"cat-cow","equipment":"body weight","category":"stretch","mechanic":"isolation","force":"static","primary_muscles":["lower back"]}
].map(e=>({...e,name:e.id,difficulty:'beginner',secondary_muscles:[],instructions:[],tips:[],met:5}))
const last:Session={id:'latest',track:'Bulk',completedAt:'2026-12-06T09:00:00Z',sets:[1,2,3].map(()=>({exerciseId:'press',name:'Press',weight:50,reps:12,rpe:8,repMax:12,bodyweight:false}))}
describe('overload',()=>{
 it('adds 2.5% rounded to a 1.25 kg increment',()=>expect(targetFor('press',8,12,false,[last])).toEqual({weight:51.25,reps:12}))
 it('increases a 20 kg lift to 21.25 kg when ready',()=>{
  const light={...last,sets:last.sets.map(set=>({...set,weight:20}))}
  expect(targetFor('press',8,12,false,[light]).weight).toBe(21.25)
 })
 it('requires every set in the last session to meet both thresholds',()=>{
  for(const patch of [{rpe:8.5},{reps:11}]){
   const newer={...last,completedAt:'2026-12-07T09:00:00Z',sets:[{...last.sets[0],...patch},last.sets[1]]}
   expect(targetFor('press',8,12,false,[last,newer]).weight).toBe(50)
  }
 })
 it('adds two reps to a qualified bodyweight exercise',()=>expect(targetFor('press',8,12,true,[last])).toEqual({weight:0,reps:14}))
 it('defaults to the low end of the range for a new exercise',()=>expect(targetFor('new',6,10,false,[last])).toEqual({weight:0,reps:6}))
})
describe('profile and muscle map compatibility',()=>{
 it('defaults a v1 backup profile without goal to build muscle',()=>{
  const {goal:_goal,...legacy}=defaultProfile
  expect(normalizeBackupProfile(legacy).goal).toBe('build_muscle')
 })
 it('covers and formats every muscle identifier in the RepDB catalogue',()=>{
  const muscles=new Set((repdbData as Exercise[]).flatMap(ex=>[...ex.primary_muscles,...ex.secondary_muscles]))
  expect([...muscles].sort()).toEqual([...repdbMuscleIds].sort())
  expect(formatMuscleName('pectoralis_major')).toBe('Chest')
  expect(formatMuscleName('rectus_abdominis')).toBe('Abs')
  for(const id of muscles)expect(formatMuscleName(id).trim().length).toBeGreaterThan(0)
 })
 it('imports v1 backups without new profile fields and imports optional custom workouts',async()=>{
  await db.delete();await db.open()
  const legacy={...defaultProfile} as Record<string,unknown>;delete legacy.goal;delete legacy.weeklyTarget;delete legacy.voiceCue
  const legacyBackup={version:1,profile:legacy,sessions:[],measurements:[]}
  const file=(value:unknown)=>({text:async()=>JSON.stringify(value)})
  try{
   await importBackup(file(legacyBackup))
   expect(await db.profiles.get('profile')).toMatchObject({goal:'build_muscle',weeklyTarget:4,voiceCue:true})
   const routine={id:'saved-a',name:'Local session',updatedAt:'2026-12-07T12:00:00.000Z',items:[{exerciseId:'push-up',sets:3}]}
   await importBackup(file({...legacyBackup,customWorkouts:[routine]}))
   expect(await db.customWorkouts.get('saved-a')).toEqual(routine)
  }finally{await db.delete()}
 })
})
describe('recovery and session helpers',()=>{
 it('rotates away from recently worked primary muscles when fresh compounds exist',()=>{
  const move=(id:string,muscle:string):Exercise=>({...catalog[0],id,name:id,equipment:'dumbbell',primary_muscles:[muscle],secondary_muscles:[],mechanic:'compound'})
  const fresh=[move('press','pectoralis_major'),move('squat','quadriceps'),move('row','latissimus_dorsi')]
  const session:Session={...last,completedAt:new Date().toISOString(),sets:[{...last.sets[0],exerciseId:'press',weight:20}]}
  const blocks=generate(fresh,{...defaultProfile,preset:'Custom',gear:['dumbbell']},[session])
  expect(blocks.find(block=>block.kind==='primary')?.exercise.primary_muscles).not.toContain('pectoralis_major')
 })
 it('recognizes RepDB static-force holds and workout focus labels',()=>{
  const hold={...catalog[0],force:'static',name:'Plank hold'}
  expect(isHold(hold)).toBe(true)
  expect(isHold({...hold,force:'push'})).toBe(false)
  expect(sessionFocusLabel([{exercise:{...catalog[0],primary_muscles:['pectoralis_major','rectus_abdominis']},kind:'primary',sets:3,min:8,max:12,rest:60,weight:0,reps:10}])).toBe('Chest & Core')
 })
 it('summarizes completed weekdays against the weekly goal',()=>{
  const weekStart=new Date(2026,11,7,12), monday=new Date(2026,11,7,9).toISOString(),wednesday=new Date(2026,11,9,9).toISOString()
  const summary=weeklySummary([{...last,id:'monday',completedAt:monday},{...last,id:'wednesday',completedAt:wednesday}],4,weekStart)
  expect(summary.sessions).toBe(2);expect(summary.target).toBe(4)
  expect(summary.days.filter(day=>day.completed).map(day=>day.key)).toEqual(['Mon','Wed'])
 })
 it('compares and formats bodyweight hold PRs by hold duration',()=>{
  const history:Session[]=[{...last,sets:[
   {...last.sets[0],exerciseId:'plank',name:'Plank',weight:0,reps:1,repMax:1,bodyweight:true,holdSeconds:25},
   {...last.sets[0],exerciseId:'plank',name:'Plank',weight:0,reps:1,repMax:1,bodyweight:true,holdSeconds:40}
  ]}]
  const pr=personalRecords(history).find(set=>set.exerciseId==='plank')!
  expect(pr.holdSeconds).toBe(40);expect(formatPersonalRecord(pr)).toBe('40s hold')
 })
})
describe('workout generation',()=>{
 it('creates all phases within a 15 minute estimated budget with bodyweight only',()=>{
  const blocks=generate(catalog,{...defaultProfile,minutes:15},[])
  expect(blocks.map(b=>b.kind)).toEqual(['warmup','primary','accessory','cooldown'])
  expect(blocks.every(b=>fits(b.exercise,[]))).toBe(true)
  expect(blocks.reduce((t,b)=>t+(b.rest+65)*b.sets,0)).toBeLessThanOrEqual(900)
 })
 it('uses at most one equipment family in Single-Station Mode',()=>{
  const blocks=generate(catalog,{...defaultProfile,gear:['dumbbell','barbell','machine'],single:true},[])
  expect(new Set(blocks.map(b=>b.exercise.equipment).filter(e=>e!=='body weight')).size).toBe(1)
 })
 it('alternates accessory moves across circuit rounds',()=>{
  const blocks=generate(catalog,{...defaultProfile,track:'Lean-X'},[])
  const first=blocks.filter(b=>b.kind==='accessory').map(b=>b.exercise.id)
  expect(executionOrder(blocks,'Lean-X').filter(b=>b.kind==='accessory').map(b=>b.exercise.id)).toEqual([...first,...first])
 })
 it('only suggests compatible gear and matching muscle and mechanic',()=>{
  const original=catalog.find(e=>e.id==='push-up')!
  expect(alternatives(original,catalog,[]).map(e=>e.id)).toEqual(['incline-push-up'])
  expect(alternatives(original,catalog,['dumbbell','cable']).map(e=>e.id)).toEqual(['incline-push-up','floor-press'])
 })
 it('requires every gear item for exercises with multiple requirements',()=>{
  const ex={...catalog[0],equipment:['barbell','bench']}
  expect(fits(ex,['barbell'])).toBe(false)
  expect(fits(ex,['barbell','bench'])).toBe(true)
 })
})

describe('RepDB catalogue integration',()=>{
 const repdb=repdbData as Exercise[]
 it('contains valid unique exercises with primary muscles and usable coaching fields',()=>{
  expect(repdb).toHaveLength(708)
  expect(new Set(repdb.map(e=>e.id)).size).toBe(repdb.length)
  for(const e of repdb){
   expect(e.id).toBeTruthy()
   expect(e.name).toBeTruthy()
   expect(e.category).toBeTruthy()
   expect(e.force).toBeTruthy()
   expect(e.mechanic).toMatch(/^(compound|isolation)$/)
   expect(e.primary_muscles.length).toBeGreaterThan(0)
   expect(e.primary_muscles.every(m=>m.trim().length>0)).toBe(true)
   expect(e.instructions.length).toBeGreaterThan(0)
   expect(e.tips.length).toBeGreaterThan(0)
   expect(Number.isFinite(e.met)).toBe(true)
  }
 })
 it('maps and generates compatible workouts for each equipment preset',()=>{
  for(const [preset,gear] of Object.entries(presets)){
   const profile={...defaultProfile,preset:preset as keyof typeof presets,gear:[...gear],minutes:60 as const}
   const blocks=generate(repdb,profile,[])
   expect(blocks.length, preset+' should generate a session').toBeGreaterThan(0)
   expect(blocks.every(block=>fits(block.exercise,profile.gear)),preset+' should respect active gear').toBe(true)
   expect(repdb.every(ex=>fits(ex,[...presets['Full Commercial Gym']])),preset+' mapping should be covered by the full gym preset').toBe(true)
  }
 })

 it('maps every RepDB equipment value without specialty fallthrough',()=>{
  const unexpected=repdb.filter(ex=>gearFor(ex).includes('specialty equipment')).map(ex=>({id:ex.id,equipment:ex.equipment}))
  expect(unexpected).toEqual([])
 })
 it('maps RepDB leg curl and extension machines to commercial machine gear',()=>{
  for(const equipment of ['leg_curl','leg_extension']){
   const exercise=repdb.find(e=>e.equipment===equipment)
   expect(exercise,equipment+' exercise should exist').toBeTruthy()
   expect(gearFor(exercise!)).toEqual(['machine'])
  }
 })
 it('selects RepDB core and glute work for the Form track',()=>{
  const profile={...defaultProfile,track:'Form' as const,gear:[...presets['Full Commercial Gym']],minutes:60 as const}
  const blocks=generate(repdb,profile,[])
  const primary=blocks.find(b=>b.kind==='primary')!
  const accessories=blocks.filter(b=>b.kind==='accessory')
  expect(primary.exercise.primary_muscles.some(m=>/rectus_abdominis|transverse_abdominis|obliques|erector_spinae|quadratus_lumborum/.test(m))).toBe(true)
  expect(accessories.some(b=>b.exercise.primary_muscles.some(m=>/glute/.test(m)))).toBe(true)
 })
})
