import {useEffect,useState} from 'react'
import type {Exercise,Profile} from '../db/schema'
const canonical=(name:string)=>name.trim().replace(/:latest$/i,'').toLowerCase()
export function matchingModel(name:string,installed:string[]){return installed.find(model=>canonical(model)===canonical(name))}
const api='http://localhost:11434/api'
export function Coach({profile,plannedExercises=[]}:{profile:Profile;plannedExercises?:Exercise[]}){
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
   body:JSON.stringify({model:matchingModel(profile.model,installed)??profile.model,stream:false,prompt:['Give concise general strength training guidance.','Training track: '+profile.track,'Available equipment: '+(profile.gear.length?profile.gear.join(', '):'bodyweight only'),plannedExercises.length?'Today’s planned exercises: '+plannedExercises.map(e=>e.name).join(', '):'','Question: '+question.trim()].filter(Boolean).join('\n')})})
   if(!res.ok)throw Error('Ollama returned HTTP '+res.status+'. Check the model and connection.')
   const data=await res.json() as {response?:string};setAnswer(data.response||'Ollama returned an empty response.')
  }catch(e){setAnswer(e instanceof Error?e.message+' Check that local Ollama is running.':'Could not reach Ollama.')}finally{setBusy(false)}
 }
 return <section className="card"><h2>Local coach</h2><p role="status">{status}</p><button className="quiet" onClick={()=>void check()}>Check connection</button>
 <form onSubmit={e=>{e.preventDefault();void ask()}}><label>Training question<textarea required value={question} onChange={e=>setQuestion(e.target.value)}/></label>
 <button className="primary" disabled={busy||!question.trim()}>{busy?'Waiting for Ollama…':'Ask coach'}</button></form>{answer&&<p className="answer" role="status">{answer}</p>}</section>
}
