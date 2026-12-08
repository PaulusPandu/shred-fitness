import {useState} from 'react'
import type {KeyboardEvent} from 'react'
import type {Exercise} from '../db/schema'

export const repdbMuscleIds=[
 'pectoralis_major','anterior_deltoid','lateral_deltoid','posterior_deltoid','biceps_brachii','brachialis','brachioradialis','triceps_brachii','forearms','forearm_flexors','forearm_extensors','rectus_abdominis','transverse_abdominis','obliques','serratus_anterior','hip_flexors','quadriceps','adductors','abductors','tibialis_anterior','trapezius','rhomboids','latissimus_dorsi','infraspinatus_teres_minor','supraspinatus','erector_spinae','quadratus_lumborum','gluteus_maximus','gluteus_medius','hamstrings','gastrocnemius','soleus','full body'
] as const
const labels:Record<string,string>={
 pectoralis_major:'Chest',anterior_deltoid:'Front shoulders',lateral_deltoid:'Side shoulders',posterior_deltoid:'Rear shoulders',
 biceps_brachii:'Biceps',brachialis:'Upper arms',brachioradialis:'Forearms',triceps_brachii:'Triceps',
 forearms:'Forearms',forearm_flexors:'Forearm flexors',forearm_extensors:'Forearm extensors',
 rectus_abdominis:'Abs',transverse_abdominis:'Deep core',obliques:'Obliques',serratus_anterior:'Serratus',
 hip_flexors:'Hip flexors',quadriceps:'Quads',adductors:'Inner thighs',abductors:'Outer hips',tibialis_anterior:'Shins',
 trapezius:'Traps',rhomboids:'Upper back',latissimus_dorsi:'Lats',infraspinatus_teres_minor:'Rotator cuff',
 supraspinatus:'Rotator cuff',erector_spinae:'Spinal erectors',quadratus_lumborum:'Lower back',
 gluteus_maximus:'Glutes',gluteus_medius:'Side glutes',hamstrings:'Hamstrings',gastrocnemius:'Calves',soleus:'Deep calves','full body':'Full body',
 chest:'Chest',triceps:'Triceps',biceps:'Biceps',core:'Core',grip:'Grip',shoulders:'Shoulders',
 'front deltoids':'Front shoulders','upper back':'Upper back','lower traps':'Lower traps',lats:'Lats',glutes:'Glutes'
}
export function formatMuscleName(id:string){return labels[id]??id.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}
const aliases:Record<string,string>={chest:'pectoralis_major','upper chest':'pectoralis_major',triceps:'triceps_brachii',biceps:'biceps_brachii',core:'rectus_abdominis','front deltoids':'anterior_deltoid','upper back':'rhomboids','lower traps':'trapezius',lats:'latissimus_dorsi',glutes:'gluteus_maximus',grip:'forearms',shoulders:'anterior_deltoid'}
const canonical=(name:string)=>aliases[name.toLowerCase()]??name.toLowerCase()
type View='front'|'back'|'both'
type MuscleId=typeof repdbMuscleIds[number]
const tiles:Partial<Record<MuscleId,{view:View;paths:string[];frontPaths?:string[];backPaths?:string[]}>>={
 pectoralis_major:{view:'front',paths:['M2 47 C8 45 15 47 21 51 L19 63 C13 66 7 63 2 58Z']},
 anterior_deltoid:{view:'front',paths:['M23 41 C29 39 34 43 35 49 C34 55 30 58 25 56 L21 50Z']},
 lateral_deltoid:{view:'front',paths:['M29 41 C35 41 39 47 38 53 C37 57 34 59 31 56 C34 51 32 46 28 45Z']},
 posterior_deltoid:{view:'back',paths:['M28 41 C34 40 39 45 39 51 C38 56 35 59 31 57 C34 51 32 46 28 45Z']},
 biceps_brachii:{view:'front',paths:['M29 59 C33 58 36 62 36 68 L35 79 C34 84 30 86 28 82 L27 69Z']},
 brachialis:{view:'front',paths:['M34 68 C37 69 39 74 38 79 L36 85 L33 82Z']},
 brachioradialis:{view:'front',paths:['M35 84 C38 83 41 87 42 92 L39 103 L35 101 L33 94Z']},
 triceps_brachii:{view:'back',paths:['M30 58 C35 58 38 63 38 69 L37 80 C36 84 33 86 30 83 L28 70Z']},
 forearms:{view:'both',paths:['M36 87 C39 85 42 88 43 92 L41 100 L37 99Z']},
 forearm_flexors:{view:'front',paths:['M37 101 L42 102 L41 111 L38 118 L35 115 L37 107Z']},
 forearm_extensors:{view:'back',paths:['M37 101 C40 100 43 103 43 107 L40 116 L37 119 L35 115 L38 107Z']},
 rectus_abdominis:{view:'front',paths:['M2 66 C5 64 9 65 12 66 L11 72 L2 72Z','M2 74 L11 74 L11 81 L2 81Z','M2 83 L11 83 L10 90 L2 90Z']},
 transverse_abdominis:{view:'front',paths:['M3 92 C7 90 12 90 16 92 L15 99 C12 101 8 101 4 99Z']},
 obliques:{view:'front',paths:['M13 67 C16 66 19 69 20 74 L18 88 L14 94 L12 87 L15 76Z']},
 serratus_anterior:{view:'front',paths:['M23 59 L28 58 L29 63 L25 66 L29 68 L27 73 L23 69 L21 65Z']},
 hip_flexors:{view:'front',paths:['M3 101 C7 100 11 102 13 106 L12 113 L5 116 L2 110Z']},
 quadriceps:{view:'front',paths:['M6 116 C9 113 14 114 17 119 L17 137 C16 144 13 150 10 154 L6 149 L5 132Z']},
 adductors:{view:'front',paths:['M1 118 C3 117 5 121 5 127 L5 145 L3 151 L1 144Z']},
 abductors:{view:'front',paths:['M14 108 C17 108 19 111 19 115 L17 118 L14 115Z']},
 tibialis_anterior:{view:'front',paths:['M6 164 C8 162 11 163 12 167 L11 185 L9 195 L6 192 L5 178Z']},
 trapezius:{view:'both',paths:[],frontPaths:['M2 37 C8 35 14 37 20 40 L16 44 L8 47 L2 45Z'],backPaths:['M2 37 C8 35 14 37 19 40 L16 47 L9 54 L2 49Z']},
 rhomboids:{view:'back',paths:['M5 55 L9 58 L14 54 L15 62 L12 71 L5 68Z']},
 latissimus_dorsi:{view:'back',paths:['M17 62 C22 63 27 66 28 71 L25 88 L19 98 L16 92 L17 77Z']},
 infraspinatus_teres_minor:{view:'back',paths:['M18 49 C22 47 27 49 29 53 L25 61 L19 63 L16 57Z']},
 supraspinatus:{view:'back',paths:['M16 43 C20 40 25 41 28 45 L24 50 L18 51Z']},
 erector_spinae:{view:'back',paths:['M1 68 L4 70 L4 99 L3 105 L1 98Z']},
 quadratus_lumborum:{view:'back',paths:['M7 89 L13 86 L15 95 L13 104 L7 105Z']},
 gluteus_maximus:{view:'back',paths:['M2 106 C6 103 13 104 17 110 L16 123 C13 130 7 131 2 126Z']},
 gluteus_medius:{view:'back',paths:['M18 103 C22 102 25 105 25 111 L22 116 L18 113Z']},
 hamstrings:{view:'back',paths:['M4 131 C8 128 13 129 17 134 L16 148 L13 155 L8 158 L5 152Z']},
 gastrocnemius:{view:'back',paths:['M6 163 C9 160 13 163 14 169 L13 177 L9 180 L5 176Z']},
 soleus:{view:'back',paths:['M7 182 L13 180 L12 192 L9 198 L6 194Z']}
}
const baseFigure='M-7 31 L-7 39 C-16 37 -25 39 -31 45 C-36 51 -39 64 -45 79 L-49 91 C-50 96 -48 101 -45 104 L-42 103 L-41 98 L-37 88 L-31 73 L-26 83 C-26 90 -25 97 -24 102 C-23 108 -21 112 -19 115 L-17 120 L-19 144 C-19 150 -18 154 -16 159 L-16 197 C-16 202 -18 206 -21 210 L-25 215 C-27 218 -24 221 -20 221 L-8 221 C-5 218 -8 214 -9 211 L-10 199 L-7 168 L-6 158 L-3 147 L-2 121 L0 119 L2 121 L3 147 L6 158 L7 168 L10 199 L9 211 C8 214 5 218 8 221 L20 221 C24 221 27 218 25 215 L21 210 C18 206 16 202 16 197 L16 159 C18 154 19 150 19 144 L17 120 L19 115 C21 112 23 108 24 102 C25 97 26 90 26 83 L31 73 L37 88 L41 98 L42 103 L45 104 C48 101 50 96 49 91 L45 79 C39 64 36 51 31 45 C25 39 16 37 7 39 L7 31Z'
const headFigure='M-7 9 C-11 10 -13 14 -13 20 L-13 27 C-13 31 -10 35 -7 37 L-6 41 L6 41 L7 37 C10 35 13 31 13 27 L13 20 C13 14 11 10 7 9 C3 6 -3 6 -7 9Z M-13 20 C-17 18 -17 25 -12 27 M13 20 C17 18 17 25 12 27'
type Props={exercise?:Exercise;primaryMuscles?:readonly string[];secondaryMuscles?:readonly string[];onMuscleSelect?:(muscle:string|null)=>void}
export function MuscleMap({exercise,primaryMuscles,secondaryMuscles,onMuscleSelect}:Props){
 const [selected,setSelected]=useState<string|null>(null)
 const primaryNames=exercise?.primary_muscles??primaryMuscles??[],secondaryNames=exercise?.secondary_muscles??secondaryMuscles??[]
 const primary=new Set(primaryNames.map(canonical))
 const secondary=new Set(secondaryNames.map(canonical))
 const active=new Set([...primary,...secondary])
 const bodywide=active.has('full body')
 function select(id:string){const next=selected===id?null:id;setSelected(next);onMuscleSelect?.(next)}
 function onRegionKey(event:KeyboardEvent<SVGPathElement>,id:string){if(event.key==='Enter'||event.key===' '){event.preventDefault();select(id)}}
 const levelOf=(id:string)=>primary.has(id)?'primary':secondary.has(id)?'secondary':''
 const colorOf=(id:string)=>levelOf(id)==='primary'?'#ef4444':levelOf(id)==='secondary'?'#f59e0b':'#646b75'
 function region(id:string,center:number,side:number){
  const spec=tiles[id as MuscleId]
  if(!spec||spec.view==='front'&&center!==90||spec.view==='back'&&center!==270)return null
  const level=levelOf(id),role=level==='primary'?'Primary · feel it here':level==='secondary'?'Supporting · secondary':'Reference region'
  const paths=(center===90?spec.frontPaths:spec.backPaths)??spec.paths
  return <g key={id+center+side} transform={`scale(${side} 1)`}>
   {paths.map((d,index)=><path key={index} d={d} className={`muscle-tile ${level||'inactive'} ${selected===id?'selected':''}`}
    fill={colorOf(id)} filter={level==='primary'?'url(#primary-glow)':undefined} role="button" tabIndex={0}
    aria-label={`${formatMuscleName(id)} · ${role}`} onClick={()=>select(id)} onKeyDown={event=>onRegionKey(event,id)}/>) }
  </g>
 }
 const figure=(center:number,view:View)=><g key={view} transform={`translate(${center} 0)`}>
  <path d={baseFigure} className="figure-silhouette"/>
  <path d={headFigure} className="figure-head"/>
  {bodywide&&<><path d={baseFigure} className="figure-halo"/><path d={headFigure} className="figure-halo"/></>}
  <path d="M-16 153 Q-11 157 -5 153 L-6 163 Q-10 166 -14 163Z M5 153 Q11 157 16 153 L14 163 Q10 166 6 163Z" className="knee-cap"/>
  <path d="M-46 99 L-47 103 M-43 100 L-43 105 M46 99 L47 103 M43 100 L43 105" className="finger-detail"/>
  {([-1,1] as const).map(side=>[...repdbMuscleIds].filter(id=>id!=='full body').map(id=>region(id,center,side)))}
  <path d="M-15 155 Q-10 159 -5 155 M5 155 Q10 159 15 155" className="knee-crease"/>
 </g>
 return <section className="muscle-map card" aria-label="Which muscle should I feel">
  <div className="row"><div><p className="eyebrow">Muscle focus</p><h3>Which muscle should I feel?</h3></div><small>Tap a highlighted region</small></div>
  <div className="muscle-legend"><span><i className="primary-dot"/>Feel it here (Primary)</span><span><i className="secondary-dot"/>Supporting (Secondary)</span></div>
  <svg viewBox="0 0 360 250" role="img" aria-label="Front and back anatomical muscle map">
   <defs><filter id="primary-glow" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="1.3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
   {figure(90,'front')}{figure(270,'back')}
   <text className="figure-label" x="90" y="244" textAnchor="middle">FRONT</text><text className="figure-label" x="270" y="244" textAnchor="middle">BACK</text>
  </svg>
  <div className="muscle-badges">{[...active].map(id=><button key={id} className={`muscle-badge ${primary.has(id)?'primary-badge':'secondary-badge'}`} aria-pressed={selected===id} onClick={()=>select(id)}>{formatMuscleName(id)}</button>)}</div>
  {selected&&<div className="muscle-selection" role="status"><strong>{formatMuscleName(selected)}</strong><span>{primary.has(selected)?'Primary · feel it here':secondary.has(selected)?'Supporting · secondary':'Reference muscle'}</span></div>}
 </section>
}
