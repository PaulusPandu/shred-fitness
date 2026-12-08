import { useEffect, useState } from 'react'
import type { CalisProMovement, PoseCoordinates, PosePoint, PoseProp } from '../engine/calisproCatalog'

interface Props { movement:CalisProMovement; compact?:boolean; controls?:boolean }
const blend=(a:PosePoint,b:PosePoint,amount:number):PosePoint=>[a[0]+(b[0]-a[0])*amount,a[1]+(b[1]-a[1])*amount]
const line=(a:PosePoint,b:PosePoint)=><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}/>
const shifted=(point:PosePoint,dx:number,dy:number):PosePoint=>[point[0]+dx,point[1]+dy]
function limb(a:PosePoint,b:PosePoint,width=4.5){return <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke="#111318" strokeWidth={width+2}/><path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke="#e6aa83" strokeWidth={width}/></g>}
function shirt(shoulder:PosePoint,hip:PosePoint){
 const dx=hip[0]-shoulder[0],dy=hip[1]-shoulder[1],len=Math.max(1,Math.hypot(dx,dy)),px=dy/len,py=-dx/len,mx=(shoulder[0]+hip[0])/2,my=(shoulder[1]+hip[1])/2
 return `M${shoulder[0]+px*4.5} ${shoulder[1]+py*4.5}Q${mx+px*5.5} ${my+py*5.5} ${hip[0]+px*5.6} ${hip[1]+py*5.6}L${hip[0]-px*5.6} ${hip[1]-py*5.6}Q${mx-px*5.5} ${my-py*5.5} ${shoulder[0]-px*4.5} ${shoulder[1]-py*4.5}Z`
}
function shorts(shoulder:PosePoint,hip:PosePoint){
 const dx=hip[0]-shoulder[0],dy=hip[1]-shoulder[1],len=Math.max(1,Math.hypot(dx,dy)),px=dy/len,py=-dx/len,downX=dx/len*7,downY=dy/len*7
 return `M${hip[0]+px*6} ${hip[1]+py*6}L${hip[0]+downX+px*5} ${hip[1]+downY+py*5}L${hip[0]+downX-px*5} ${hip[1]+downY-py*5}L${hip[0]-px*6} ${hip[1]-py*6}Z`
}
function support(prop:PoseProp){
 if(prop==='doorframe')return <path className="dude-prop" d="M82 10V101M69 39H82"/>
 if(prop==='wall')return <path className="dude-prop" d="M15 10V101M15 42H30"/>
 if(prop==='pull-up bar')return <path className="dude-prop" d="M23 12H77M29 12V18M71 12V18"/>
 if(prop==='bench'||prop==='box'||prop==='chair')return <path className="dude-prop" d="M18 70H82M24 70V96M76 70V96"/>
 if(prop==='table')return <path className="dude-prop" d="M18 50H82M23 50V100M77 50V100"/>
 return <path className="dude-floor" d="M14 99H86"/>
}
export function YellowDudeSVG({movement,compact=false,controls=true}:Props){
 const [point,setPoint]=useState<PoseCoordinates>(movement.poseA),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState<0.5|1>(1),[peak,setPeak]=useState(false),[reduced,setReduced]=useState(false),[imageError,setImageError]=useState(false)
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)')
  const change=()=>setReduced(media.matches)
  change();media.addEventListener?.('change',change)
  return()=>media.removeEventListener?.('change',change)
 },[])
 useEffect(()=>setImageError(false),[movement])
 useEffect(()=>{
   if(movement.imageStatic||!movement.imageStart||!movement.imagePeak||!playing||reduced){setPeak(false);return}
  const timer=window.setInterval(()=>setPeak(value=>!value),1200/speed)
  return()=>window.clearInterval(timer)
 },[movement,playing,reduced,speed])
 useEffect(()=>{setPoint(movement.poseA)},[movement])
 useEffect(()=>{
  if(movement.imageStart&&movement.imagePeak)return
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
 if(movement.imageStart&&movement.imagePeak&&!imageError)return <div className={`yellow-demo${compact?' compact':''}`}>
  <div className={`frames calispro-frames${compact?' compact':''}`}>
    {(movement.imageStatic?[false]:[false,true]).map(isPeak=><img key={String(isPeak)} className={peak===isPeak?'visible':''} src={`${import.meta.env.BASE_URL}${isPeak?movement.imagePeak:movement.imageStart}`} alt={`${movement.name} ${movement.imageStatic?'pose':isPeak?'peak':'start'} position`} aria-hidden={!movement.imageStatic&&peak!==isPeak} onError={()=>setImageError(true)}/>) }
    <span className="pose-badge">{movement.imageStatic?'POSE':peak?'PEAK':'START'}</span>
  </div>
   {movement.imageStatic&&<small className="pose-source-note">Exact movement pose · still illustration</small>}
   {controls&&!movement.imageStatic&&<div className="dude-controls calispro-frame-controls">
   <button type="button" className="dude-control calispro-frame-control" onClick={()=>setPlaying(value=>!value)} aria-pressed={playing}>{playing&&!reduced?'Pause':'Play'}</button>
   <div role="group" aria-label="Animation speed">{([1,.5] as const).map(value=><button type="button" key={value} className={`dude-speed${speed===value?' active':''}`} onClick={()=>setSpeed(value)} aria-pressed={speed===value}>{value}x</button>)}</div>
   {reduced&&<small>Reduced motion enabled</small>}
  </div>}
 </div>
 return <div className={`yellow-demo fallback-demo${compact?' compact':''}`}>
  <svg viewBox="0 0 100 110" role="img" aria-label={`${movement.name} illustrated fallback`}>
   {support(point.prop)}
   <g className="yellow-dude-body">
    {limb(shifted(point.hip,-1,0),shifted(point.knee,-1,0),5)}{limb(shifted(point.knee,-1,0),shifted(point.foot,-1,0),4)}
    {limb(shifted(point.hip,1,1),shifted(point.knee,1,1),5)}{limb(shifted(point.knee,1,1),shifted(point.foot,1,1),4)}
    <path d={shirt(point.shoulder,point.hip)} fill="#FFD600" stroke="#111318" strokeWidth="2.1" strokeLinejoin="round"/>
    <path d={shorts(point.shoulder,point.hip)} fill="#182338" stroke="#111318" strokeWidth="1.8" strokeLinejoin="round"/>
    {limb(point.shoulder,point.elbow,4.3)}{limb(point.elbow,point.hand,3.7)}
    <circle cx={point.hand[0]} cy={point.hand[1]} r="2.7" fill="#e6aa83" stroke="#111318" strokeWidth="1.35"/>
    <circle cx={point.head[0]} cy={point.head[1]} r="6.6" fill="#e6aa83" stroke="#111318" strokeWidth="1.8"/>
    <path d={`M${point.head[0]-6.3} ${point.head[1]-1}Q${point.head[0]-6} ${point.head[1]-8} ${point.head[0]+1} ${point.head[1]-6.6}Q${point.head[0]+7} ${point.head[1]-5} ${point.head[0]+5.5} ${point.head[1]+1}L${point.head[0]+2.5} ${point.head[1]-1}Q${point.head[0]-1} ${point.head[1]+1} ${point.head[0]-6.3} ${point.head[1]-1}Z`} fill="#263044" stroke="#111318" strokeWidth="1.15"/>
    {[shifted(point.foot,-1,0),shifted(point.foot,1,1)].map((foot,index)=><g key={index} transform={`translate(${foot[0]} ${foot[1]})`}><path d="M-3 -1Q0 -3 3 -1L5 1Q5.5 3 3.5 3H-3Q-5 2 -3 -1Z" fill="#FAF8F2" stroke="#111318" strokeWidth="1.3"/><path d="M-3 1H3" stroke="#8792a1" strokeWidth=".7"/></g>)}
    <path d={`M${point.shoulder[0]-2.5} ${point.shoulder[1]+1}Q${point.shoulder[0]} ${point.shoulder[1]+4} ${point.shoulder[0]+2.5} ${point.shoulder[1]+1}`} fill="none" stroke="#fff1a8" strokeWidth=".9"/>
    <circle cx={point.elbow[0]} cy={point.elbow[1]} r="1.7" fill="#e6aa83" stroke="#111318" strokeWidth="1"/>
    <circle cx={point.knee[0]} cy={point.knee[1]} r="2.3" fill="#e6aa83" stroke="#111318" strokeWidth="1"/>
    <circle cx={point.knee[0]} cy={point.knee[1]} r=".9" fill="#f4c7a4" stroke="none"/>
    <circle cx={point.shoulder[0]} cy={point.shoulder[1]} r="2.2" fill="#e6aa83" stroke="#111318" strokeWidth="1.15"/>
    <circle cx={point.hip[0]} cy={point.hip[1]} r="2.2" fill="#182338" stroke="#111318" strokeWidth="1.1"/>
    <path d={`M${point.hand[0]-1.8} ${point.hand[1]+2}v2m1-2v2m1-2v2`} fill="none" stroke="#111318" strokeWidth=".65"/>
    <path d={`M${point.head[0]+2} ${point.head[1]+1}l1.5 .5M${point.head[0]-4} ${point.head[1]+4}q4 4 8 0`} fill="none" stroke="#7b4b3d" strokeWidth=".8"/>
   </g>
  </svg>
  {controls&&<div className="dude-controls"><button type="button" className="dude-control" onClick={()=>setPlaying(value=>!value)} aria-pressed={playing}>{playing&&!reduced?'Pause':'Play'}</button><div role="group" aria-label="Animation speed">{([1,.5] as const).map(value=><button type="button" key={value} className={`dude-speed${speed===value?' active':''}`} onClick={()=>setSpeed(value)} aria-pressed={speed===value}>{value}x</button>)}</div>{reduced&&<small>Reduced motion enabled</small>}</div>}
 </div>
}
