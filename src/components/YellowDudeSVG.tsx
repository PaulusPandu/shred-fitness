import { useEffect, useState } from 'react'
import type { CalisProMovement, PoseCoordinates, PosePoint } from '../engine/calisproCatalog'

interface Props { movement:CalisProMovement; compact?:boolean; controls?:boolean }
const blend=(a:PosePoint,b:PosePoint,amount:number):PosePoint=>[a[0]+(b[0]-a[0])*amount,a[1]+(b[1]-a[1])*amount]
const line=(a:PosePoint,b:PosePoint)=><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}/>
function support(prop:PoseCoordinates['prop']){
 if(prop==='wall')return <path className="dude-prop" d="M15 10V101M15 42H30"/>
 if(prop==='pull-up bar')return <path className="dude-prop" d="M23 12H77M29 12V18M71 12V18"/>
 if(prop==='bench'||prop==='box'||prop==='chair')return <path className="dude-prop" d="M18 70H82M24 70V96M76 70V96"/>
 if(prop==='table')return <path className="dude-prop" d="M18 50H82M23 50V100M77 50V100"/>
 return <path className="dude-floor" d="M14 99H86"/>
}
export function YellowDudeSVG({movement,compact=false,controls=true}:Props){
 const [point,setPoint]=useState<PoseCoordinates>(movement.poseA),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState<0.5|1>(1),[reduced,setReduced]=useState(false)
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  const change=()=>setReduced(media.matches)
  change();media.addEventListener?.('change',change)
  return()=>media.removeEventListener?.('change',change)
 },[])
 useEffect(()=>{setPoint(movement.poseA)},[movement])
 useEffect(()=>{
  if(!playing||reduced){setPoint(movement.poseA);return}
  let frame=0,start:number|undefined
  const animate=(now:number)=>{
   start??=now
   const phase=((now-start)*speed/1200)%(2),amount=(1-Math.cos(phase*Math.PI))/2
   setPoint({prop:movement.poseA.prop,head:blend(movement.poseA.head,movement.poseB.head,amount),shoulder:blend(movement.poseA.shoulder,movement.poseB.shoulder,amount),elbow:blend(movement.poseA.elbow,movement.poseB.elbow,amount),hand:blend(movement.poseA.hand,movement.poseB.hand,amount),hip:blend(movement.poseA.hip,movement.poseB.hip,amount),knee:blend(movement.poseA.knee,movement.poseB.knee,amount),foot:blend(movement.poseA.foot,movement.poseB.foot,amount)})
   frame=requestAnimationFrame(animate)
  }
  frame=requestAnimationFrame(animate)
  return()=>cancelAnimationFrame(frame)
 },[movement,playing,reduced,speed])
 return <div className={`yellow-demo${compact?' compact':''}`}>
  <svg viewBox="0 0 100 110" role="img" aria-label={`${movement.name} movement animation`}>
   {support(point.prop)}
   <g className="yellow-dude-body" fill="none" stroke="currentColor" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round">
    {line(point.shoulder,point.hip)}{line(point.shoulder,point.elbow)}{line(point.elbow,point.hand)}{line(point.hip,point.knee)}{line(point.knee,point.foot)}
    <circle cx={point.head[0]} cy={point.head[1]} r="7.5" fill="currentColor" stroke="none"/>
    <path d={`M${point.shoulder[0]-8} ${point.shoulder[1]} Q${point.shoulder[0]} ${point.shoulder[1]-4} ${point.shoulder[0]+8} ${point.shoulder[1]}`} />
   </g>
  </svg>
  {controls&&<div className="dude-controls"><button type="button" className="dude-control" onClick={()=>setPlaying(value=>!value)} aria-pressed={playing}>{playing&&!reduced?'Pause':'Play'}</button><div role="group" aria-label="Animation speed">{([1,.5] as const).map(value=><button type="button" key={value} className={`dude-speed${speed===value?' active':''}`} onClick={()=>setSpeed(value)} aria-pressed={speed===value}>{value}x</button>)}</div>{reduced&&<small>Reduced motion enabled</small>}</div>}
 </div>
}
