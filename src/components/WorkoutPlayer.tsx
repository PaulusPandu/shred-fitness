import {useEffect,useState} from 'react'
import type {Draft,Exercise,Session} from '../db/schema'
import {alternatives,bodyweight,gearFor,isHold,isPrep} from '../engine/generator'
import {targetFor} from '../engine/overload'
import {speakCue} from '../engine/voice'
import {MuscleMap} from './MuscleMap'
let audio:AudioContext|undefined
function audioOn(){try{audio??=new AudioContext();void audio.resume().catch(()=>{})}catch{/* optional */}}
function beep(){
 if(audio?.state!=='running')return
 const tone=audio.createOscillator(),gain=audio.createGain()
 tone.frequency.value=700;gain.gain.value=.07
 tone.connect(gain).connect(audio.destination);tone.start();tone.stop(audio.currentTime+.12)
}
function finishChime(){
 if(audio?.state!=='running')return
 for(const [index,frequency] of [660,880].entries()){
  const tone=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+index*.14
  tone.frequency.value=frequency;gain.gain.value=.06;tone.connect(gain).connect(audio.destination);tone.start(at);tone.stop(at+.12)
 }
}
const picture=(peak:boolean)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 150"><rect width="320" height="150" fill="#101722"/><circle cx="160" cy="39" r="12" fill="none" stroke="#60a5fa" stroke-width="5"/><path d="M160 55v35m0 0-22 32m22-32 22 32M160 64 '+(peak?'l-36-16m36 16 36-16':'l-23 27m23-27 23 27')+'" fill="none" stroke="#60a5fa" stroke-width="5" stroke-linecap="round"/></svg>')
function Pose({exercise}:{exercise:Exercise}){
 const [play,setPlay]=useState(true),[peak,setPeak]=useState(false),[speed,setSpeed]=useState<0.5|1>(1),[missing,setMissing]=useState<boolean[]>([])
 useEffect(()=>{if(!play)return;const timer=setInterval(()=>setPeak(v=>!v),1200/speed);return()=>clearInterval(timer)},[play,speed])
 return <><div className="frames">{[false,true].map((frame,i)=><img key={i} className={frame===peak?'visible':''}
 src={missing[i]?picture(frame):`${import.meta.env.BASE_URL}data/images/${encodeURIComponent(exercise.id)}-${frame?'peak':'start'}.webp`}
 alt={missing[i]?'Placeholder illustration':exercise.name+' pose'} aria-hidden={peak!==frame}
 onError={()=>setMissing(v=>{const next=[...v];next[i]=true;return next})}/>) }<span className="pose-badge">{peak?'PEAK':'START'}</span></div>
 <div className="row pose-controls"><small>{missing.some(Boolean)?'Illustration placeholder · use written cues':peak?'Peak position':'Start position'}</small>
 <div className="dude-controls"><div role="group" aria-label="Animation speed">{([1,.5] as const).map(value=><button type="button" key={value} className={`dude-speed${speed===value?' active':''}`} onClick={()=>setSpeed(value)} aria-pressed={speed===value}>{value}x</button>)}</div><button className="quiet" onClick={()=>setPlay(!play)} aria-pressed={play}>{play?'Pause':'Play'}</button></div></div></>
}
const lines=(text:string|string[])=>Array.isArray(text)?text:[text]
interface PlayerProps {draft:Draft;catalog:Exercise[];history:Session[];voiceCue:boolean;onVoiceCueChange:(enabled:boolean)=>void;change:(d:Draft)=>void;finish:()=>void;discard:()=>void}
export function WorkoutPlayer(props:PlayerProps){
 const {draft:d,catalog,history,voiceCue,onVoiceCueChange,change,finish,discard}=props
 const block=d.blocks[d.index], e=block.exercise
 const timedHold=isHold(e)||((block.kind==='warmup'||block.kind==='cooldown')&&isPrep(e))
 const [weight,setWeight]=useState(String(block.weight)),[reps,setReps]=useState(String(timedHold?1:block.reps)),[rpe,setRpe]=useState('8')
 const [holdTarget]=useState(block.holdSeconds??30),[holdRemaining,setHoldRemaining]=useState(block.holdSeconds??30),[holdRunning,setHoldRunning]=useState(false),[holdComplete,setHoldComplete]=useState(false),[holdLogged,setHoldLogged]=useState(0)
 const [now,setNow]=useState(Date.now()),[swapping,setSwapping]=useState(false)
 const seconds=Math.max(0,Math.ceil((d.ends-now)/1000))
 const nextIndex=d.round+1<block.sets?d.index:d.index+1
 const next=d.blocks[nextIndex]
 const totalSteps=d.blocks.reduce((sum,b)=>sum+(b.kind==='warmup'||b.kind==='cooldown'?1:b.sets),0)
 const completedBefore=d.blocks.slice(0,d.index).reduce((sum,b)=>sum+(b.kind==='warmup'||b.kind==='cooldown'?1:b.sets),0)
 const step=completedBefore+(block.kind==='warmup'||block.kind==='cooldown'?1:d.round+1)
 const stepPercent=Math.min(100,step/Math.max(1,totalSteps)*100)
 const restPercent=block.rest?Math.min(100,Math.max(0,(block.rest-seconds)/block.rest*100)):0
 function advance(){
   if(!next){change({...d,phase:'SUMMARY',ends:0});return}
   change({...d,index:nextIndex,round:nextIndex===d.index?d.round+1:0,phase:'ACTIVE_SET',ends:0})
 }
 useEffect(()=>{
  if(d.phase!=='REST_TIMER') return
  const timer=setInterval(()=>setNow(Date.now()),100)
  return ()=>clearInterval(timer)
 },[d.phase,d.ends])
 useEffect(()=>{
  if(d.phase!=='REST_TIMER')return
  if(seconds<=3)beep()
  if(seconds===0)advance()
 },[seconds,d.phase])
 useEffect(()=>{
  if(!holdRunning)return
  const timer=window.setInterval(()=>setHoldRemaining(current=>Math.max(0,current-1)),1000)
  return()=>window.clearInterval(timer)
 },[holdRunning])
 useEffect(()=>{
  if(!timedHold||holdRemaining!==0||holdComplete)return
  setHoldRunning(false);setHoldComplete(true);setHoldLogged(holdTarget);setReps('1');finishChime()
  if(voiceCue)speakCue('Hold complete')
 },[timedHold,holdRemaining,holdComplete,holdTarget,voiceCue])
 function submit(){
  audioOn()
  if(block.kind==='warmup'||block.kind==='cooldown'){setHoldRunning(false);if(voiceCue&&next)speakCue('Next up: '+next.exercise.name);advance();return}
  const holdSeconds=timedHold?Math.max(1,holdComplete?holdLogged:(holdTarget-holdRemaining>0?holdTarget-holdRemaining:holdTarget)):undefined
  if(timedHold){setHoldRunning(false);if(!holdComplete)setHoldLogged(holdSeconds!)}
  const sets=[...d.sets,{exerciseId:e.id,name:e.name,weight:bodyweight(e)?0:Number(weight),reps:Number(reps),rpe:Number(rpe),repMax:timedHold?1:Math.max(block.max,block.reps),bodyweight:bodyweight(e),...(timedHold?{holdSeconds}: {})}]
  if(!next||next.kind==='cooldown'){
    change(next?{...d,sets,index:nextIndex,round:0,ends:0,phase:'ACTIVE_SET'}:{...d,sets,ends:0,phase:'SUMMARY'})
    return
  }
  if(voiceCue&&next&&next.exercise.id!==e.id)speakCue('Next up: '+next.exercise.name)
  const time=Date.now();setNow(time)
  change({...d,sets,phase:'REST_TIMER',ends:time+block.rest*1000})
 }
 const swapIndex=d.phase==='REST_TIMER'?nextIndex:d.index
 const swapBlock=d.blocks[swapIndex]
 const station=d.single?[...new Set(d.blocks.flatMap(b=>gearFor(b.exercise)))]:undefined
 const swaps=swapBlock?alternatives(swapBlock.exercise,catalog,d.gear??[],station):[]
 function swap(exercise:Exercise){
  const blocks=d.blocks.map((b,i)=>i>=swapIndex&&b.exercise.id===swapBlock.exercise.id?
   {...b,exercise,...targetFor(exercise.id,b.min,b.max,bodyweight(exercise),history)}:b)
  change({...d,blocks});setSwapping(false)
 }
 if(d.phase==='SUMMARY')return <section className="card"><p className="eyebrow">Session complete</p><h2>{d.sets.length} working sets</h2>
 <p>{d.sets.reduce((sum,s)=>sum+s.weight*s.reps,0).toLocaleString()} kg of external load volume</p><button className="primary" onClick={finish}>Save workout</button></section>
 const shown=d.phase==='REST_TIMER'&&next?next:block
 return <section className="card player">
  <div className="row"><span className="eyebrow">{d.phase==='REST_TIMER'?'Rest · next up':block.kind}</span>
  <div className="player-actions"><button className="quiet voice-toggle" aria-pressed={voiceCue} onClick={()=>onVoiceCueChange(!voiceCue)}>Voice {voiceCue?'On':'Off'}</button><button className="quiet" onClick={()=>{if(confirm('Discard this workout and its unsaved sets?'))discard()}}>Discard</button></div></div>
  <div className="session-progress"><div className="row"><small>Step {Math.min(step,totalSteps)} of {totalSteps}</small><small>{Math.round(stepPercent)}%</small></div><div className="progress-track" role="progressbar" aria-label="Workout progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(stepPercent)}><span style={{width:stepPercent+'%'}}/></div></div>
  {d.phase==='REST_TIMER'&&<div className="rest-panel"><div className="row rest-controls"><strong className="timer" role="timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong><button className="quiet" onClick={advance}>Skip rest</button></div><div className="progress-track rest-track" role="progressbar" aria-label="Rest countdown" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(restPercent)}><span style={{width:restPercent+'%'}}/></div></div>}
  <h2>{shown.exercise.name}</h2><Pose key={shown.exercise.id} exercise={shown.exercise}/>
  {timedHold&&d.phase!=='REST_TIMER'&&<section className="hold-timer"><div className="row"><div><p className="eyebrow">Hold countdown</p><strong className="timer" role="timer">{Math.floor(holdRemaining/60)}:{String(holdRemaining%60).padStart(2,'0')}</strong></div><small>{holdComplete?holdLogged+' seconds logged':holdTarget+' second target'}</small></div><div className="progress-track hold-track" role="progressbar" aria-label="Hold countdown" aria-valuemin={0} aria-valuemax={holdTarget} aria-valuenow={holdTarget-holdRemaining}><span style={{width:((holdTarget-holdRemaining)/holdTarget*100)+'%'}}/></div><div className="row"><button type="button" className="primary" onClick={()=>{audioOn();setHoldRunning(!holdRunning)}} disabled={holdComplete}>{holdRunning?'Pause':holdRemaining===holdTarget?'Start Hold':'Resume Hold'}</button><button type="button" className="quiet" onClick={()=>{setHoldRunning(false);setHoldRemaining(holdTarget);setHoldComplete(false);setHoldLogged(0);setReps('1')}}>Reset</button></div></section>}
  <MuscleMap exercise={shown.exercise}/>
  <details className="info-panel"><summary>Instructions & form cues</summary><ol className="cues">{lines(shown.exercise.instructions).map((line,i)=><li key={i}>{line}</li>)}</ol></details>
  <details className="info-panel"><summary>Tips</summary><ul className="cues">{lines(shown.exercise.tips).map((line,i)=><li key={i}>{line}</li>)}</ul></details>
  <div><button className="quiet" onClick={()=>setSwapping(!swapping)}>{swapping?'Close alternatives':'Swap '+(d.phase==='REST_TIMER'?'next exercise':'exercise')}</button></div>
  {swapping&&<div className="options">{swaps.length?swaps.map(ex=><button className="quiet" key={ex.id} onClick={()=>swap(ex)}>{ex.name}</button>):<small>No matching exercise with this equipment.</small>}</div>}
  {d.phase!=='REST_TIMER'&&<form onSubmit={ev=>{ev.preventDefault();submit()}}>
   {block.kind==='primary'||block.kind==='accessory'?<><p>Set {d.round+1} of {block.sets} · {timedHold?(block.holdSeconds??holdTarget)+'s hold':`Target ${block.reps} reps`}{block.weight>0?' at '+block.weight+' kg':''}</p><div className="fields">
    <label>Weight (kg)<input type="number" min="0" step="any" required value={weight} disabled={bodyweight(e)} onChange={ev=>setWeight(ev.target.value)}/></label>
    <label>Reps<input type="number" min="1" max="999" required value={reps} onChange={ev=>setReps(ev.target.value)}/></label>
   </div><fieldset className="rpe-field"><legend>How hard did that feel?</legend><div className="rpe-chips">{[['6','Easy'],['7','Steady'],['8','Working'],['9','Hard'],['10','Max']].map(([score,label])=><button type="button" key={score} className={rpe===score?'rpe-chip selected':'rpe-chip'} aria-pressed={rpe===score} onClick={()=>setRpe(score)}><strong>{score}</strong><small>{label}</small></button>)}</div></fieldset><button className="primary">Log set</button></>:<button className="primary">Finish {block.kind==='warmup'?'warm-up':'cooldown'}</button>}
  </form>}
 </section>
}

