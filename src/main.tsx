import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {registerSW} from 'virtual:pwa-register'
import {db,defaultProfile,defaultCalisProState,withProfileDefaults,presets,tracks,type Goal,type Profile,type Preset,type Track,type Exercise,type Session,type Draft,type Measurement,type CustomWorkout,type Block,type CalisProState,type CalisProSession} from './db/schema'
import {exportBackup,importBackup} from './db/backup'
import {bodyweight,executionOrder,generate,gearFor,isHold,sessionFocusLabel,weeklySummary} from './engine/generator'
import {targetFor} from './engine/overload'
import {WorkoutPlayer} from './components/WorkoutPlayer'
import {Progress} from './components/Progress'
import {Coach} from './components/Coach'
import {CustomWorkoutBuilder} from './components/CustomWorkoutBuilder'
import {CalisProExperience} from './components/CalisPro'
import './style.css'

const tabs=['Train','Programs','Progress','Profile','Coach'] as const
const icons=['◈','▤','↗','◎','✦']
type Tab=typeof tabs[number]
type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed';platform:string}>}
const goalOptions:{id:Goal;label:string;summary:string;track:Track}[]=[
 {id:'build_muscle',label:'Build Muscle & Strength',summary:'Progressive strength sessions with enough rest to build muscle.',track:'Bulk'},
 {id:'lose_fat',label:'Burn Fat & Stay Lean',summary:'Higher-rep circuits with a brisk training pace.',track:'Lean-X'},
 {id:'athletic',label:'Athletic Power',summary:'Power-focused strength and conditioning.',track:'Cross-X'},
 {id:'mobility',label:'Mobility & Core',summary:'Controlled mobility, stability and core-focused work.',track:'Form'}
]
const trackDetails:Record<Track,{who:string;feel:string}>={
 Bulk:{who:'Build muscle and strength',feel:'Focused lifting with room to recover between sets'},
 'Lean-X':{who:'Stay lean and train at a faster pace',feel:'Higher-rep circuits with shorter rests'},
 'Cross-X':{who:'Build athletic power and conditioning',feel:'Explosive movements mixed with challenging conditioning'},
 Form:{who:'Improve core control, posture and mobility',feel:'Measured movements with attention to position'}
}
function GoalPicker({goal,onChange}:{goal:Goal;onChange:(goal:Goal)=>void}){
 return <label>Your main goal<select value={goal} onChange={e=>onChange(e.target.value as Goal)}>{goalOptions.map(option=><option value={option.id} key={option.id}>{option.label}</option>)}</select></label>
}
function WeeklyConsistency({history,target,onTarget}:{history:Session[];target:number;onTarget:(target:2|3|4|5|6)=>void}){
 const summary=weeklySummary(history,target,new Date())
 return <section className="card weekly-consistency"><div className="row"><div><p className="eyebrow">Weekly consistency</p><h2>{summary.sessions} / {target} sessions</h2></div><label className="weekly-goal">Goal<select value={target} onChange={event=>onTarget(Number(event.target.value) as 2|3|4|5|6)}>{[2,3,4,5,6].map(n=><option key={n} value={n}>{n} per week</option>)}</select></label></div><div className="week-days">{summary.days.map(day=><div key={day.date} className={day.completed?'day-pill completed':'day-pill'} aria-label={`${day.key}: ${day.sessions?day.sessions+' workout'+(day.sessions===1?'':'s'):'no workout'}`}><small>{day.key}</small><span>{day.completed?'✓':'·'}</span></div>)}</div></section>
}
function App(){
 const [tab,setTab]=useState<Tab>('Train'),[p,setP]=useState(defaultProfile),[catalog,setCatalog]=useState<Exercise[]>([])
 const [history,setHistory]=useState<Session[]>([]),[measurements,setMeasurements]=useState<Measurement[]>([]),[customWorkouts,setCustomWorkouts]=useState<CustomWorkout[]>([])
 const [calisState,setCalisState]=useState<CalisProState>(defaultCalisProState),[calisHistory,setCalisHistory]=useState<CalisProSession[]>([])
 const [draft,setDraft]=useState<Draft>(),[seed,setSeed]=useState(0),[ready,setReady]=useState(false),[status,setStatus]=useState('')
 const [installPrompt,setInstallPrompt]=useState<InstallPromptEvent|null>(null),[installed,setInstalled]=useState(false)
 const fail=(err:unknown)=>setStatus(err instanceof Error?err.message:String(err))
 async function reload(){
  const [profile,sessions,measures,routines,cState,cSessions]=await Promise.all([db.profiles.get('profile'),db.sessions.orderBy('completedAt').reverse().toArray(),db.measurements.orderBy('at').reverse().toArray(),db.customWorkouts.orderBy('updatedAt').reverse().toArray(),db.calisproStates.get('calispro'),db.calisproSessions.orderBy('completedAt').reverse().toArray()])
  const normalized=withProfileDefaults(profile??defaultProfile),calispro=cState??defaultCalisProState
  if(!cState)await db.calisproStates.put(defaultCalisProState)
  setP(normalized);setHistory(sessions);setMeasurements(measures);setCustomWorkouts(routines);setCalisState(calispro);setCalisHistory(cSessions)
 }
 async function loadCatalog(){
  try{
   const response=await fetch(`${import.meta.env.BASE_URL}data/exercises.json`)
   if(!response.ok)throw Error('Exercise catalogue could not load.')
   const data:unknown=await response.json()
   if(!Array.isArray(data)||!data.length)throw Error('Exercise catalogue is empty or invalid.')
   setCatalog(data as Exercise[])
  }catch(e){fail(e)}
 }
 useEffect(()=>{
  const onPrompt=(event:Event)=>{event.preventDefault();setInstallPrompt(event as InstallPromptEvent)}
  const onInstalled=()=>{setInstalled(true);setInstallPrompt(null)}
  setInstalled(window.matchMedia('(display-mode: standalone)').matches)
  window.addEventListener('beforeinstallprompt',onPrompt)
  window.addEventListener('appinstalled',onInstalled)
  void loadCatalog()
  Promise.all([reload(),db.drafts.toArray()]).then(([,drafts])=>{setDraft(drafts[0]);setReady(true)}).catch(fail)
  return()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled)}
 },[])
 async function saveProfile(patch:Partial<Profile>){
  const next={...p,...patch}
  setP(next)
  try{await db.profiles.put(next)}catch(e){fail(e)}
 }
 async function saveCalisState(next:CalisProState){setCalisState(next);try{await db.calisproStates.put(next)}catch(e){fail(e)}}
 async function finishCalisSession(session:CalisProSession,next:CalisProState){
  await db.transaction('rw',[db.calisproSessions,db.calisproStates],async()=>{await db.calisproSessions.put(session);await db.calisproStates.put(next)})
  setCalisState(next);await reload()
 }
 async function change(next:Draft){setDraft(next);try{await db.drafts.put(next)}catch(e){fail(e)}}
 async function finish(){
  if(!draft)return
  try{
   await db.transaction('rw',db.drafts,db.sessions,async()=>{
    await db.sessions.put({id:draft.id,completedAt:new Date().toISOString(),track:draft.track,sets:draft.sets})
    await db.drafts.delete(draft.id)
   })
   setDraft(undefined);await reload();setSeed(v=>v+1);setTab('Progress')
  }catch(e){fail(e)}
 }
 async function discard(){if(!draft)return;try{await db.drafts.delete(draft.id);setDraft(undefined)}catch(e){fail(e)}}
 function launchCustom(workout:CustomWorkout){
  const [min,max]=tracks[p.track].reps
  const blocks=workout.items.flatMap((item,index)=>{
   const exercise=catalog.find(entry=>entry.id===item.exerciseId);if(!exercise)return []
   const held=isHold(exercise),target=targetFor(exercise.id,min,max,bodyweight(exercise),history)
   const block:Block={exercise,kind:index===0?'primary':'accessory',sets:item.sets,min:held?1:min,max:held?1:max,rest:tracks[p.track].rest,weight:held?0:target.weight,reps:held?1:target.reps,...(held?{holdSeconds:30}:{})}
   return [block]
  })
  if(!blocks.length){fail('This routine has no exercises in the current catalogue.');return}
  void change({id:crypto.randomUUID(),track:p.track,gear:[...p.gear],single:p.single,blocks,index:0,round:0,phase:'ACTIVE_SET',ends:0,sets:[]});setTab('Train')
 }
 const plan=generate(catalog,p,history,seed+history.length)
 const gear=[...new Set([...presets['Full Commercial Gym'],...catalog.flatMap(gearFor),...p.gear])].sort()
 const choose=(track:Track)=>{void saveProfile({track});setTab('Train')}
 const chooseGoal=(goal:Goal)=>{const option=goalOptions.find(item=>item.id===goal)!;void saveProfile({goal,track:option.track})}
 async function installApp(){if(!installPrompt)return;await installPrompt.prompt();const result=await installPrompt.userChoice;if(result.outcome==='accepted')setInstallPrompt(null)}
 const titles={Train:'Train',Programs:'Training tracks',Progress:'Progress',Profile:'Your profile',Coach:'Coach'}
 return <div className={`shell${p.appMode==='calispro'?' calispro-theme':''}`}><header><div className="wordmark"><span>◩</span> {p.appMode==='calispro'?'CALISPRO':'SETLINE'}</div><div className="header-actions"><button className="mode-badge" aria-label={`Switch to ${p.appMode==='calispro'?'Setline':'CalisPro'}`} onClick={()=>void saveProfile({appMode:p.appMode==='calispro'?'setline':'calispro'})}>{p.appMode==='calispro'?'CALISPRO':'SETLINE'} <span aria-hidden="true">⇄</span></button>{p.appMode==='setline'&&<small>{catalog.length?catalog.length+' exercises':'Local training'}</small>}{p.appMode==='setline'&&installPrompt&&!installed&&<button className="install-button" onClick={()=>void installApp()}>Install Setline App</button>}</div></header>
 <main className="pb-28"><h1>{titles[tab]}</h1>{status&&<div className="notice row" role="status"><span>{status}</span><button className="quiet" onClick={()=>setStatus('')}>Dismiss</button></div>}
 {!ready?<p>Opening local storage…</p>:p.appMode==='calispro'?<>
 {tab==='Coach'?(p.coach?<Coach profile={p} plannedExercises={[]} calisproState={calisState} calisproSessions={calisHistory}/>:<section className="card"><p className="eyebrow">Optional local coach</p><h2>Coach is turned off</h2><p>Enable the local Ollama coach from Setline Profile settings to use this tab.</p><button className="quiet" onClick={()=>void saveProfile({appMode:'setline',coach:true})}>Enable Coach in Setline</button></section>):<CalisProExperience tab={tab as Exclude<Tab,'Coach'>} profile={p} state={calisState} sessions={calisHistory} onState={state=>void saveCalisState(state)} onMode={appMode=>void saveProfile({appMode})} onFinish={finishCalisSession} onRefresh={reload} fail={fail} notice={setStatus}/>}
 </>:<>
 {tab==='Train'&&(draft?<WorkoutPlayer key={draft.index+'-'+draft.round+'-'+draft.blocks[draft.index].exercise.id}
  draft={draft} catalog={catalog} history={history} voiceCue={p.voiceCue??true} onVoiceCueChange={voiceCue=>void saveProfile({voiceCue})} change={change} finish={finish} discard={discard}/>:<>
 <section className="hero"><span className="eyebrow">Today’s workout · Ready when you are</span><h2>{p.track}</h2><p>A focused {p.minutes}-minute session built around your equipment and ready to move with you.</p><small className="hero-setup">{sessionFocusLabel(plan)} · {p.preset} · {p.single?'single station':'flexible setup'}</small>
 <button className="primary" disabled={!plan.length} onClick={()=>void change({id:crypto.randomUUID(),track:p.track,gear:[...p.gear],single:p.single,blocks:executionOrder(plan,p.track),index:0,round:0,phase:plan[0].kind==='warmup'?'WARMUP':'ACTIVE_SET',ends:0,sets:[]})}>Start workout <span aria-hidden="true">→</span></button></section>
 <WeeklyConsistency history={history} target={p.weeklyTarget??4} onTarget={weeklyTarget=>void saveProfile({weeklyTarget})}/>
 <section className="card"><div className="row"><h2>Session plan</h2>{plan.length>0&&<button className="quiet" onClick={()=>setSeed(v=>v+1)}>Regenerate</button>}</div>
 {plan.length?plan.map(b=><div className="record" key={b.kind+b.exercise.id}><div><small className="eyebrow">{b.kind}</small><div>{b.exercise.name}</div></div>
 <small>{b.kind==='warmup'||b.kind==='cooldown'?'Ready when you are':b.holdSeconds?`${b.sets} × ${b.holdSeconds}s hold`:`${b.sets} × ${b.reps} reps`}</small></div>):<><p>{catalog.length?'No exercises match your equipment.':'Waiting for the exercise catalogue.'}</p>{!catalog.length&&<button className="quiet" onClick={()=>void loadCatalog()}>Retry catalogue</button>}</>}
 </section></>)}
 {tab==='Programs'&&<><section className="card tailored"><p className="eyebrow">Tailored for you</p><h2>{goalOptions.find(option=>option.id===(p.goal??'build_muscle'))?.label}</h2><p>{goalOptions.find(option=>option.id===(p.goal??'build_muscle'))?.summary}</p><GoalPicker goal={p.goal??'build_muscle'} onChange={chooseGoal}/><div className="row"><small>{p.minutes} min · {p.preset}</small><button className="quiet" onClick={()=>setTab('Profile')}>Change equipment</button></div></section>
 {(Object.keys(tracks) as Track[]).map(track=><section className="card program" key={track}><div className="row"><h2>{track}</h2><div className="badges">{goalOptions.find(option=>option.id===(p.goal??'build_muscle'))?.track===track&&<small className="eyebrow recommended">Recommended for you</small>}{p.track===track&&<small className="eyebrow">Active</small>}</div></div><div><small className="eyebrow">Who it's for</small><p>{trackDetails[track].who}</p></div><div><small className="eyebrow">What it feels like</small><p>{trackDetails[track].feel}</p></div><div><small className="eyebrow">Reps & rest pace</small><p>{tracks[track].reps.join('–')} reps · {tracks[track].rest}s rest</p></div><button className="quiet" onClick={()=>choose(track)}>{p.track===track?'View this session':'Choose '+track}</button></section>)}
 <CustomWorkoutBuilder catalog={catalog} gear={p.gear} workouts={customWorkouts} onWorkouts={setCustomWorkouts} onLaunch={launchCustom}/></>}
 {tab==='Progress'&&<Progress history={history} measurements={measurements} reload={reload} fail={fail}/>}
 {tab==='Profile'&&<>
 <section className="card mode-card"><p className="eyebrow">Training mode</p><h2>Choose your experience</h2><div className="mode-switch"><button className="selected" aria-pressed="true">Setline · Adaptive gym</button><button onClick={()=>void saveProfile({appMode:'calispro'})}>CalisPro · Bodyweight skill</button></div></section>
 <WeeklyConsistency history={history} target={p.weeklyTarget??4} onTarget={weeklyTarget=>void saveProfile({weeklyTarget})}/>
 <section className="card"><h2>Training setup</h2><GoalPicker goal={p.goal??'build_muscle'} onChange={goal=>{const option=goalOptions.find(item=>item.id===goal)!;void saveProfile({goal,track:option.track})}}/><label>Equipment preset<select value={p.preset} onChange={e=>{
 const preset=e.target.value as Profile['preset'];void saveProfile({preset,gear:preset==='Custom'?p.gear:[...presets[preset as Preset]]})
 }}>{Object.keys(presets).map(n=><option key={n}>{n}</option>)}<option>Custom</option></select></label>
 <div className="gear">{gear.map(g=><label className="check" key={g}><input type="checkbox" checked={g==='body weight'||p.gear.includes(g)} disabled={g==='body weight'}
 onChange={e=>void saveProfile({preset:'Custom',gear:e.target.checked?[...p.gear,g]:p.gear.filter(item=>item!==g)})}/>{g}</label>)}</div>
 <label>Session duration<select value={p.minutes} onChange={e=>void saveProfile({minutes:Number(e.target.value) as Profile['minutes']})}>{[15,30,45,60].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
 <label className="check"><input type="checkbox" checked={p.single} onChange={e=>void saveProfile({single:e.target.checked})}/>Single-Station Mode</label><label className="check"><input type="checkbox" checked={p.voiceCue??true} onChange={e=>void saveProfile({voiceCue:e.target.checked})}/>Voice cues</label></section>
 <section className="card install-help"><h2>Install on Android</h2><p>When Setline is hosted over HTTPS, open it in Chrome, tap the menu ⋮, then choose “Add to Home screen” or “Install app”.</p>{installPrompt&&!installed&&<button className="primary" onClick={()=>void installApp()}>Install Setline App</button>}</section>
 <section className="card"><h2>Backup</h2><p>Export your profile and saved history. Imports merge by record ID.</p><div className="row">
 <button className="quiet" onClick={()=>void exportBackup().catch(fail)}>Export JSON</button>
 <label className="quiet import">Import JSON<input type="file" accept=".json,application/json" onChange={async e=>{
 const input=e.currentTarget,file=input.files?.[0];input.value='';if(!file)return
 try{await importBackup(file);await reload();setStatus('Backup imported.')}catch(err){fail(err)}
 }}/></label></div></section>
 <section className="card"><h2>Ollama</h2><label className="check"><input type="checkbox" checked={p.coach} onChange={e=>void saveProfile({coach:e.target.checked})}/>Enable local Coach tab</label>
 <form onSubmit={e=>{e.preventDefault();const model=String(new FormData(e.currentTarget).get('model')).trim();if(model)void saveProfile({model})}}>
 <label>Model<input name="model" key={p.model} required defaultValue={p.model}/></label><button className="quiet">Save model</button></form></section>
 <footer><a href="https://repdb.co">Exercise data by RepDB (repdb.co)</a><br/>One-arm push-up poses by <a href="https://github.com/AlexMollard/Open-Exercise-Art">Alex Mollard / Open Exercise Art</a>, licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · <a href={`${import.meta.env.BASE_URL}data/images/CALISPRO-ARTWORK-CREDITS.md`}>asset notes</a></footer></>}
 {tab==='Coach'&&p.coach&&<Coach profile={p} plannedExercises={plan.map(block=>block.exercise)}/>}
 </>}</main>
 <nav aria-label="Main navigation">{tabs.filter(t=>t!=='Coach'||p.coach||p.appMode==='calispro').map(t=><button key={t} aria-current={t===tab?'page':undefined} onClick={()=>{setStatus('');setTab(t)}}><span aria-hidden="true">{icons[tabs.indexOf(t)]}</span>{t}</button>)}</nav></div>
}
registerSW({immediate:true})
createRoot(document.getElementById('root')!).render(<App/>)
