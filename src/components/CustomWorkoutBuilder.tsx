import {useMemo,useState} from 'react'
import type {CustomWorkout,Exercise} from '../db/schema'
import {db} from '../db/schema'
import {fits,gearFor} from '../engine/generator'

type Props={catalog:Exercise[];gear:string[];workouts:CustomWorkout[];onWorkouts:(items:CustomWorkout[])=>void;onLaunch:(workout:CustomWorkout)=>void}
export function CustomWorkoutBuilder({catalog,gear,workouts,onWorkouts,onLaunch}:Props){
 const [id,setId]=useState(''),[name,setName]=useState(''),[search,setSearch]=useState(''),[items,setItems]=useState<CustomWorkout['items']>([]),[message,setMessage]=useState('')
 const available=useMemo(()=>catalog.filter(exercise=>fits(exercise,gear)).filter(exercise=>{
  const query=search.trim().toLowerCase()
  return !query||[exercise.name,...exercise.primary_muscles,...exercise.secondary_muscles,...gearFor(exercise)].join(' ').toLowerCase().includes(query)
 }).slice(0,24),[catalog,gear,search])
 function edit(workout:CustomWorkout){setId(workout.id);setName(workout.name);setItems(workout.items.map(item=>({...item})));setMessage('')}
 function reset(){setId('');setName('');setItems([]);setMessage('')}
 function add(exercise:Exercise){setItems(current=>current.some(item=>item.exerciseId===exercise.id)?current:[...current,{exerciseId:exercise.id,sets:3}])}
 function move(index:number,direction:-1|1){setItems(current=>{const next=[...current],to=index+direction;if(to<0||to>=next.length)return current;[next[index],next[to]]=[next[to],next[index]];return next})}
 async function save(){
  if(!name.trim()||!items.length){setMessage('Add a routine name and at least one exercise.');return}
  const routine:CustomWorkout={id:id||crypto.randomUUID(),name:name.trim(),updatedAt:new Date().toISOString(),items}
  try{await db.customWorkouts.put(routine);onWorkouts([...workouts.filter(item=>item.id!==routine.id),routine].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)));setId(routine.id);setMessage('Routine saved locally.')}
  catch(error){setMessage(error instanceof Error?error.message:'Could not save this routine.')}
 }
 async function remove(workout:CustomWorkout){
  try{await db.customWorkouts.delete(workout.id);onWorkouts(workouts.filter(item=>item.id!==workout.id));if(id===workout.id)reset()}
  catch(error){setMessage(error instanceof Error?error.message:'Could not remove this routine.')}
 }
 const exerciseById=new Map(catalog.map(exercise=>[exercise.id,exercise]))
 return <section className="card custom-builder">
  <div className="row"><div><p className="eyebrow">Build your session</p><h2>Custom workouts</h2></div><button className="quiet" onClick={reset}>New routine</button></div>
  <label>Routine name<input value={name} maxLength={48} placeholder="e.g. Upper-body strength" onChange={event=>setName(event.target.value)}/></label>
  <label>Find exercises by name, muscle, or gear<input value={search} placeholder="Search 708 exercises" onChange={event=>setSearch(event.target.value)}/></label>
  <div className="exercise-search-results">{available.map(exercise=><div className="record" key={exercise.id}><div><strong>{exercise.name}</strong><small>{exercise.primary_muscles.map(m=>m.replaceAll('_',' ')).join(', ')} · {gearFor(exercise).join(', ')}</small></div><button className="quiet small-action" onClick={()=>add(exercise)} disabled={items.some(item=>item.exerciseId===exercise.id)}>{items.some(item=>item.exerciseId===exercise.id)?'Added':'Add'}</button></div>)}</div>
  <div className="custom-items"><h3>Routine order <small>({items.length} exercises)</small></h3>{items.length?items.map((item,index)=>{const exercise=exerciseById.get(item.exerciseId);return <div className="custom-item" key={item.exerciseId}><div className="custom-item-title"><strong>{index+1}. {exercise?.name??item.exerciseId}</strong><div className="move-buttons"><button className="quiet small-action" aria-label={'Move '+(exercise?.name??item.exerciseId)+' up'} onClick={()=>move(index,-1)} disabled={index===0}>↑</button><button className="quiet small-action" aria-label={'Move '+(exercise?.name??item.exerciseId)+' down'} onClick={()=>move(index,1)} disabled={index===items.length-1}>↓</button><button className="quiet small-action remove-action" aria-label={'Remove '+(exercise?.name??item.exerciseId)} onClick={()=>setItems(current=>current.filter((_,i)=>i!==index))}>×</button></div></div><label className="set-count">Working sets<input type="number" min="1" max="20" value={item.sets} onChange={event=>setItems(current=>current.map((entry,i)=>i===index?{...entry,sets:Math.max(1,Math.min(20,Number(event.target.value)||1))}:entry))}/></label></div>}) : <p>Add exercises from the equipment-matched list above.</p>}</div>
  <div className="row builder-actions"><button className="primary" onClick={()=>void save()}>Save routine</button>{id&&<button className="quiet" onClick={reset}>Stop editing</button>}</div>
  {message&&<small role="status">{message}</small>}
  {workouts.length>0&&<div className="saved-routines"><h3>Saved routines</h3>{workouts.map(workout=><div className="saved-routine" key={workout.id}><div><strong>{workout.name}</strong><small>{workout.items.length} exercises · {workout.items.reduce((total,item)=>total+item.sets,0)} sets</small></div><div className="row"><button className="quiet small-action" onClick={()=>edit(workout)}>Edit</button><button className="quiet small-action" onClick={()=>onLaunch(workout)}>Start</button><button className="quiet small-action remove-action" aria-label={'Delete '+workout.name} onClick={()=>void remove(workout)}>×</button></div></div>)}</div>}
 </section>
}
