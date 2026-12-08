import {db,type Session,type Measurement,type WorkingSet} from '../db/schema'

const day=(date:Date)=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')
const volume=(session:Session)=>session.sets.reduce((sum,set)=>sum+set.weight*set.reps,0)
const holdTotal=(sets:WorkingSet[])=>sets.reduce((sum,set)=>sum+(set.holdSeconds??0),0)
const timedBodyweight=(set:WorkingSet)=>set.holdSeconds!==undefined&&(set.bodyweight||set.weight===0)
export function personalRecords(history:Session[]):WorkingSet[]{
 const records=new Map<string,WorkingSet>()
 for(const session of history)for(const set of session.sets){
  const hold=timedBodyweight(set),key=set.exerciseId+(hold?':hold':':load'),previous=records.get(key)
  if(!previous||(hold?set.holdSeconds!>(previous.holdSeconds??0):set.weight>previous.weight||(set.weight===previous.weight&&set.reps>previous.reps)))records.set(key,set)
 }
 return [...records.values()]
}
export function formatPersonalRecord(set:WorkingSet):string{
 if(timedBodyweight(set))return `${set.holdSeconds}s hold`
 return set.bodyweight?`${set.reps} reps`:`${set.weight} kg × ${set.reps}`
}
function WorkloadChart({history}:{history:Session[]}){
 const recent=[...history].sort((a,b)=>a.completedAt.localeCompare(b.completedAt)).slice(-8)
 if(!recent.length)return <section className="card chart-card"><h2>Recent workload</h2><p>Finish a workout to start your chart.</p></section>
 const values=recent.map(session=>{const loaded=volume(session),bodywork=session.sets.reduce((sum,set)=>sum+(set.bodyweight?set.reps:0)+(set.holdSeconds??0),0);return {session,value:loaded||bodywork,unit:loaded?'kg volume':'reps + hold seconds'}})
 const max=Math.max(1,...values.map(item=>item.value)),barWidth=260/values.length
 return <section className="card chart-card"><div><p className="eyebrow">Training trend</p><h2>Recent workload</h2><small>Loaded sessions use kg × reps; bodyweight sessions use reps + hold seconds.</small></div><svg viewBox="0 0 300 150" role="img" aria-label="Workload across recent sessions">
  <path d="M24 12 V119 H292" className="chart-axis"/>
  {values.map((item,index)=>{const height=Math.max(3,item.value/max*92),x=32+index*barWidth;return <g key={item.session.id}><title>{new Date(item.session.completedAt).toLocaleDateString()} · {item.value.toLocaleString()} {item.unit}</title><rect x={x} y={118-height} width={Math.max(10,barWidth-8)} height={height} rx="4" className="chart-bar"/><text x={x+barWidth/2-4} y="137" textAnchor="middle">{new Date(item.session.completedAt).toLocaleDateString(undefined,{month:'numeric',day:'numeric'})}</text></g>})}
 </svg><div className="chart-values">{values.slice(-3).reverse().map(item=><small key={item.session.id}>{item.value.toLocaleString()} {item.unit}</small>)}</div></section>
}
function WeightChart({measurements}:{measurements:Measurement[]}){
 const data=[...measurements].filter(item=>item.weight!==null).sort((a,b)=>a.at.localeCompare(b.at))
 if(data.length<2)return null
 const weights=data.map(item=>item.weight as number),min=Math.min(...weights),max=Math.max(...weights),range=Math.max(1,max-min)
 const points=weights.map((weight,index)=>({x:12+index/(weights.length-1)*276,y:84-(weight-min)/range*62}))
 const line=points.map(point=>`${point.x},${point.y}`).join(' ')
 return <section className="card chart-card"><div><p className="eyebrow">Body metrics</p><h2>Weight trend</h2><small>{min===max?min.toFixed(1):min.toFixed(1)+'–'+max.toFixed(1)} kg · {data.length} entries</small></div><svg viewBox="0 0 300 100" role="img" aria-label="Body weight trend"><polyline points={line} className="weight-line"/>{points.map((point,index)=><circle key={data[index].id} cx={point.x} cy={point.y} r="3.5" className="weight-point"><title>{data[index].weight} kg · {new Date(data[index].at).toLocaleDateString()}</title></circle>)}</svg><div className="chart-values"><small>{new Date(data[0].at).toLocaleDateString()}</small><small>{new Date(data[data.length-1].at).toLocaleDateString()}</small></div></section>
}
function HistoryCards({history}:{history:Session[]}){
 const sessions=[...history].sort((a,b)=>b.completedAt.localeCompare(a.completedAt))
 return <section className="card workout-history"><div><p className="eyebrow">Your log</p><h2>Workout history</h2></div>{sessions.length?sessions.map(session=>{
  const grouped=new Map<string,WorkingSet[]>();for(const set of session.sets){const key=set.exerciseId+'|'+set.name;grouped.set(key,[...(grouped.get(key)??[]),set])}
  const external=volume(session),reps=session.sets.reduce((sum,set)=>sum+set.reps,0),holds=holdTotal(session.sets)
  return <details className="history-card" key={session.id}><summary><div><strong>{new Date(session.completedAt).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</strong><small>{session.track} · {grouped.size} exercises · {session.sets.length} sets</small></div><span>{external?external.toLocaleString()+' kg':reps+' reps'+(holds?' · '+holds+'s hold':'')}</span></summary><div className="history-detail">{[...grouped.entries()].map(([key,sets])=><div className="history-exercise" key={key}><h3>{sets[0].name}</h3>{sets.map((set,index)=><div className="record" key={index}><span>Set {index+1}</span><strong>{set.holdSeconds?`${set.holdSeconds}s hold · `:''}{set.bodyweight?`${set.reps} reps`:`${set.weight} kg × ${set.reps}`} · RPE {set.rpe}</strong></div>)}</div>)}</div></details>
 }):<p>Complete and save a workout to see it here.</p>}</section>
}
export function Progress({history,measurements,reload,fail}:{history:Session[];measurements:Measurement[];reload:()=>Promise<void>;fail:(e:unknown)=>void}){
 const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
 const week=history.filter(session=>new Date(session.completedAt)>=monday)
 const dates=new Set(history.map(session=>day(new Date(session.completedAt))))
 const cursor=new Date();if(!dates.has(day(cursor)))cursor.setDate(cursor.getDate()-1)
 let streak=0;while(dates.has(day(cursor))){streak++;cursor.setDate(cursor.getDate()-1)}
 const prs=personalRecords(history)
 return <><div className="metrics"><section className="card"><small>This week</small><strong>{week.reduce((total,session)=>total+volume(session),0).toLocaleString()} kg</strong><small>External load · weight × reps</small></section><section className="card"><small>Current streak</small><strong>{streak} {streak===1?'day':'days'}</strong><small>Consecutive workout days</small></section></div>
 <WorkloadChart history={history}/><WeightChart measurements={measurements}/>
 <section className="card"><h2>Personal records</h2>{!prs.length&&<p>Log a workout to see your best sets.</p>}{prs.map(set=><div className="record" key={set.exerciseId+(timedBodyweight(set)?':hold':':load')}><span>{set.name}</span><strong>{formatPersonalRecord(set)}</strong></div>)}</section>
 <section className="card"><h2>Measurements</h2><form onSubmit={async event=>{
  event.preventDefault();const form=event.currentTarget,fields=new FormData(form),weight=Number(fields.get('weight'))||null,waist=Number(fields.get('waist'))||null
  if(weight===null&&waist===null){fail('Enter at least one measurement.');return}
  try{await db.measurements.add({id:crypto.randomUUID(),at:new Date().toISOString(),weight,waist});form.reset();await reload()}catch(error){fail(error)}
 }}><div className="fields"><label>Body weight (kg)<input name="weight" type="number" min=".01" step="any"/></label><label>Waist (cm)<input name="waist" type="number" min=".01" step="any"/></label></div><button className="primary">Log measurement</button></form>
 {measurements.map(item=><div className="record" key={item.id}><span>{new Date(item.at).toLocaleDateString()}</span><strong>{[item.weight===null?'':item.weight+' kg',item.waist===null?'':item.waist+' cm'].filter(Boolean).join(' · ')}</strong></div>)}</section>
 <HistoryCards history={history}/></>
}
