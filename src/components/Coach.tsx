import {useEffect,useState} from 'react'
import type {CalisProSession,CalisProState,Exercise,Profile} from '../db/schema'
const canonical=(name:string)=>name.trim().replace(/:latest$/i,'').toLowerCase()
export function matchingModel(name:string,installed:string[]){return installed.find(model=>canonical(model)===canonical(name))}
const api='http://localhost:11434/api'
export interface CoachProps {profile:Profile;plannedExercises?:Exercise[];calisproState?:CalisProState;calisproSessions?:CalisProSession[]}
export function buildCoachPrompt({profile,plannedExercises=[],calisproState,calisproSessions=[]}:CoachProps,question:string):string{
 const common=['Give concise general strength training guidance.','Training mode: '+(profile.appMode==='calispro'?'CalisPro bodyweight skills':'Setline'),'Training track: '+(profile.appMode==='calispro'?(calisproState?.activeTrack??'not selected'):profile.track),'Available equipment: '+(profile.gear.length?profile.gear.join(', '):'bodyweight only'),plannedExercises.length?'Today’s planned exercises: '+plannedExercises.map(e=>e.name).join(', '):'']
 if(profile.appMode==='calispro'){
  const levelContext=calisproState?(['push','pull','squat'] as const).map(track=>`${track[0]!.toUpperCase()+track.slice(1)} ${calisproState.selectedLevels[track]}/5 selected (${calisproState.unlockedLevels[track]}/5 unlocked)`).join('; '):'CalisPro level state is unavailable.'
  const equipment=calisproState?.equipment?.length?calisproState.equipment.join(', '):'no optional equipment selected; bodyweight and floor movements only'
  const recent=[...calisproSessions].sort((a,b)=>b.completedAt.localeCompare(a.completedAt)).slice(0,5).map(session=>{
   const entries=session.sets.slice(0,16).map(set=>`${set.name}: ${set.holdSeconds?`${set.holdSeconds}s hold`:`${set.reps} reps`}${set.effort?`, effort ${set.effort}`:''}${set.assistance?`, assistance ${set.assistance}`:''}`).join(' | ')
   return `${new Date(session.completedAt).toLocaleDateString()} · ${session.track.toUpperCase()} level ${session.level}${entries?` — ${entries}`:''}`
  })
  common.push('CalisPro active track: '+(calisproState?.activeTrack??'not selected'),'CalisPro levels: '+levelContext,'CalisPro equipment: '+equipment,'Recent CalisPro sessions (newest first): '+(recent.length?recent.join('\n'):'No completed CalisPro sessions yet.'))
 }
 common.push('Question: '+question.trim())
 return common.filter(Boolean).join('\n')
}
export function Coach({profile,plannedExercises=[],calisproState,calisproSessions=[]}:CoachProps){
 const [status,setStatus]=useState('Checking Ollama…'),[installed,setInstalled]=useState<string[]>([]),[question,setQuestion]=useState(''),[answer,setAnswer]=useState(''),[busy,setBusy]=useState(false)
 async function check(){
  setStatus('Checking Ollama…')
  try{
   const res=await fetch(api+'/tags',{signal:AbortSignal.timeout(3500)})
   if(!res.ok)throw Error()
   const data=await res.json() as {models?:{name:string}[]}
   const names=(data.models??[]).map(m=>m.name)
   setInstalled(names)
   setStatus(matchingModel(profile.model,names)?'Connected · '+(matchingModel(profile.model,names)??profile.model):'Connected · model '+profile.model+' not installed')
  }catch{setStatus('Unavailable · start Ollama and allow this app origin with OLLAMA_ORIGINS.')}
 }
 useEffect(()=>{void check()},[profile.model])
 async function ask(){
  setBusy(true);setAnswer('')
  try{
   const res=await fetch(api+'/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(90000),
   body:JSON.stringify({model:matchingModel(profile.model,installed)??profile.model,stream:false,prompt:buildCoachPrompt({profile,plannedExercises,calisproState,calisproSessions},question)})})
   if(!res.ok)throw Error('Ollama returned HTTP '+res.status+'. Check the model and connection.')
   const data=await res.json() as {response?:string};setAnswer(data.response||'Ollama returned an empty response.')
  }catch(e){setAnswer(e instanceof Error?e.message+' Check that local Ollama is running.':'Could not reach Ollama.')}finally{setBusy(false)}
 }
 return <section className="card"><h2>Local coach</h2><p role="status">{status}</p><button className="quiet" onClick={()=>void check()}>Check connection</button>
 <form onSubmit={e=>{e.preventDefault();void ask()}}><label>Training question<textarea required value={question} onChange={e=>setQuestion(e.target.value)}/></label>
 <button className="primary" disabled={busy||!question.trim()}>{busy?'Waiting for Ollama…':'Ask coach'}</button></form>{answer&&<p className="answer" role="status">{answer}</p>}</section>
}
