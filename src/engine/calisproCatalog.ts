import type { CalisProTrack } from '../db/schema'

export type CalisProMoveId =
  | 'wall-push-up'|'incline-push-up'|'knee-push-up'|'standard-push-up'|'close-grip-push-up'|'decline-push-up'|'archer-push-up'|'one-arm-negative'|'one-arm-push-up'
  | 'dead-hang'|'scapular-pull'|'doorframe-row'|'table-row'|'negative-pull-up'|'chin-up'|'pull-up'|'archer-pull-up'|'typewriter-pull-up'
  | 'chair-squat'|'bodyweight-squat'|'reverse-lunge'|'bulgarian-split-squat'|'close-squat'|'shrimp-squat-negative'|'assisted-pistol-squat'|'elevated-pistol-squat'|'pistol-squat'
export type CalisProEquipment='wall'|'bench'|'chair'|'table'|'pull-up bar'|'rings'|'box'|'none'
export type PoseProp=CalisProEquipment|'doorframe'
export type CalisProDifficulty='beginner'|'intermediate'|'advanced'|'elite'
export type PosePoint=readonly [x:number,y:number]
export interface PoseCoordinates {
  prop:PoseProp
  head:PosePoint; shoulder:PosePoint; elbow:PosePoint; hand:PosePoint
  hip:PosePoint; knee:PosePoint; foot:PosePoint
}
interface CalisProMovementCore {
  id:CalisProMoveId; name:string; track:CalisProTrack; level:1|2|3|4|5
  imageStart:string; imagePeak:string
  imageStatic?:boolean
  equipment:readonly CalisProEquipment[]; difficulty:CalisProDifficulty
  regressionId:CalisProMoveId|null; progressionId:CalisProMoveId|null
  primaryMuscles:readonly string[]; secondaryMuscles:readonly string[]
  sets:number
  tempo:string; restSeconds:number; cues:readonly string[]
  poseA:PoseCoordinates; poseB:PoseCoordinates
}
export type CalisProMovement=CalisProMovementCore&({reps:readonly [min:number,max:number];holdSeconds?:never}|{holdSeconds:number;reps?:never})
type RawMovement=Omit<CalisProMovementCore,'regressionId'|'progressionId'|'poseA'|'poseB'|'imageStart'|'imagePeak'>&{a:PoseCoordinates;b:PoseCoordinates}&
  ({reps:readonly [min:number,max:number];holdSeconds?:never}|{holdSeconds:number;reps?:never})

const pose=(prop:PoseProp,head:PosePoint,shoulder:PosePoint,elbow:PosePoint,hand:PosePoint,hip:PosePoint,knee:PosePoint,foot:PosePoint):PoseCoordinates=>({prop,head,shoulder,elbow,hand,hip,knee,foot})
const pushA=pose('none',[73,34],[61,39],[50,48],[36,49],[44,43],[29,48],[15,49])
const pushB=pose('none',[73,34],[61,39],[56,43],[43,45],[44,43],[29,48],[15,49])
const wallPushA=pose('wall',[50,14],[50,29],[37,40],[25,46],[50,52],[44,71],[41,94])
const wallPushB=pose('wall',[50,14],[50,29],[43,37],[33,42],[50,52],[44,71],[41,94])
const pullA=pose('pull-up bar',[50,23],[50,39],[35,28],[30,10],[50,57],[47,76],[46,95])
const pullB=pose('pull-up bar',[50,15],[50,31],[41,20],[35,10],[50,57],[47,76],[46,95])
const squatA=pose('none',[50,12],[50,28],[35,42],[25,55],[50,52],[40,72],[36,94])
const squatB=pose('none',[50,14],[50,31],[34,43],[25,55],[50,59],[37,78],[34,94])
const doorwayRowA=pose('doorframe',[47,32],[47,42],[58,45],[72,46],[39,55],[27,73],[17,91])
const doorwayRowB=pose('doorframe',[47,32],[47,42],[51,48],[49,53],[39,55],[27,73],[17,91])

const definitions=[
  // Push: the ladder moves from an easy wall angle toward unilateral strength.
  {id:'wall-push-up',name:'Wall Push-Ups',track:'push',level:1,equipment:['wall'],difficulty:'beginner',primaryMuscles:['chest'],secondaryMuscles:['triceps','front deltoids'],sets:3,reps:[8,12],tempo:'3-1-2',restSeconds:45,cues:['Keep a straight line from head to heel.','Bring your chest toward the wall.'],a:wallPushA,b:wallPushB},
  {id:'incline-push-up',name:'Incline Push-Ups',track:'push',level:1,equipment:['bench','table'],difficulty:'beginner',primaryMuscles:['chest'],secondaryMuscles:['triceps','front deltoids'],sets:3,reps:[8,12],tempo:'3-1-2',restSeconds:60,cues:['Brace before each rep.','Lower your chest to the support.'],a:pushA,b:pushB},
  {id:'knee-push-up',name:'Knee Push-Ups',track:'push',level:2,equipment:['none'],difficulty:'beginner',primaryMuscles:['chest'],secondaryMuscles:['triceps','front deltoids'],sets:3,reps:[8,12],tempo:'3-1-1',restSeconds:60,cues:['Keep hips and shoulders aligned.','Touch down softly with control.'],a:pushA,b:pushB},
  {id:'standard-push-up',name:'Standard Push-Ups',track:'push',level:2,equipment:['none'],difficulty:'beginner',primaryMuscles:['chest'],secondaryMuscles:['triceps','core'],sets:4,reps:[8,15],tempo:'3-1-1',restSeconds:75,cues:['Hands just outside shoulder width.','Keep your ribs tucked.'],a:pushA,b:pushB},
  {id:'close-grip-push-up',name:'Close-Grip Push-Ups',track:'push',level:3,equipment:['none'],difficulty:'intermediate',primaryMuscles:['triceps'],secondaryMuscles:['chest','front deltoids'],sets:3,reps:[6,12],tempo:'3-1-1',restSeconds:75,cues:['Keep elbows close to your sides.','Maintain a firm plank.'],a:pushA,b:pushB},
  {id:'decline-push-up',name:'Decline Push-Ups',track:'push',level:3,equipment:['bench','chair'],difficulty:'intermediate',primaryMuscles:['upper chest'],secondaryMuscles:['triceps','front deltoids'],sets:3,reps:[6,12],tempo:'3-1-1',restSeconds:90,cues:['Place feet on a stable support.','Avoid letting your lower back sag.'],a:pushA,b:pushB},
  {id:'archer-push-up',name:'Archer Push-Ups',track:'push',level:4,equipment:['none'],difficulty:'advanced',primaryMuscles:['chest'],secondaryMuscles:['triceps','core'],sets:3,reps:[4,8],tempo:'4-1-1',restSeconds:120,cues:['Shift gradually toward the bent arm.','Keep the long arm straight but relaxed.'],a:pushA,b:pose('none',[50,12],[50,28],[25,39],[12,46],[50,52],[42,72],[38,94])},
  {id:'one-arm-negative',name:'One-Arm Push-Up Negatives',track:'push',level:5,equipment:['none'],difficulty:'elite',primaryMuscles:['chest'],secondaryMuscles:['triceps','core'],sets:3,reps:[2,5],tempo:'5-0-1',restSeconds:150,cues:['Use a wide stance for balance.','Lower slowly; reset with both hands.'],a:pushA,b:pushB},
  {id:'one-arm-push-up',name:'One-Arm Push-Up',track:'push',level:5,equipment:['none'],difficulty:'elite',primaryMuscles:['chest'],secondaryMuscles:['triceps','core'],sets:3,reps:[1,5],tempo:'3-1-1',restSeconds:180,cues:['Brace hard and keep shoulders square.','Use a controlled full range.'],a:pushA,b:pushB},
  // Pull: equipment alternatives are OR choices; regressions provide safe bar-free options.
  {id:'dead-hang',name:'Dead Hang',track:'pull',level:1,equipment:['pull-up bar','rings'],difficulty:'beginner',primaryMuscles:['forearms','grip'],secondaryMuscles:['lats','shoulders'],sets:3,holdSeconds:20,tempo:'steady hold',restSeconds:60,cues:['Use a secure grip and relaxed neck.','Stop if your grip or shoulder feels painful.'],a:pullA,b:pullA},
  {id:'scapular-pull',name:'Scapular Pulls',track:'pull',level:1,equipment:['pull-up bar','rings'],difficulty:'beginner',primaryMuscles:['lats'],secondaryMuscles:['lower traps','grip'],sets:3,reps:[5,8],tempo:'2-2-2',restSeconds:60,cues:['Keep elbows straight.','Draw shoulders down away from ears.'],a:pullA,b:pullB},
  {id:'doorframe-row',name:'Doorframe Rows',track:'pull',level:2,equipment:['wall'],difficulty:'beginner',primaryMuscles:['upper back'],secondaryMuscles:['biceps','forearms'],sets:3,reps:[6,10],tempo:'3-1-2',restSeconds:60,cues:['Only use a sturdy, safe frame.','Keep your body straight as you lean.'],a:doorwayRowA,b:doorwayRowB},
  {id:'table-row',name:'Table Rows',track:'pull',level:2,equipment:['table','bench'],difficulty:'beginner',primaryMuscles:['upper back'],secondaryMuscles:['lats','biceps'],sets:3,reps:[6,10],tempo:'3-1-2',restSeconds:75,cues:['Verify the table cannot tip or slide.','Pull your chest toward the edge.'],a:pullA,b:pullB},
  {id:'negative-pull-up',name:'Negative Pull-Ups',track:'pull',level:3,equipment:['pull-up bar','rings'],difficulty:'intermediate',primaryMuscles:['lats'],secondaryMuscles:['biceps','forearms'],sets:3,reps:[3,6],tempo:'5-0-1',restSeconds:90,cues:['Start at the top with a safe step.','Lower under control for five seconds.'],a:pullB,b:pullA},
  {id:'chin-up',name:'Chin-Ups',track:'pull',level:3,equipment:['pull-up bar','rings'],difficulty:'intermediate',primaryMuscles:['lats'],secondaryMuscles:['biceps','forearms'],sets:3,reps:[4,8],tempo:'2-1-3',restSeconds:120,cues:['Use a shoulder-width underhand grip.','Avoid swinging or kicking.'],a:pullA,b:pullB},
  {id:'pull-up',name:'Pull-Ups',track:'pull',level:4,equipment:['pull-up bar','rings'],difficulty:'advanced',primaryMuscles:['lats'],secondaryMuscles:['biceps','upper back'],sets:4,reps:[3,8],tempo:'2-1-3',restSeconds:150,cues:['Start from a controlled hang.','Bring your upper chest toward the bar.'],a:pullA,b:pullB},
  {id:'archer-pull-up',name:'Archer Pull-Ups',track:'pull',level:4,equipment:['pull-up bar','rings'],difficulty:'advanced',primaryMuscles:['lats'],secondaryMuscles:['biceps','forearms'],sets:3,reps:[2,5],tempo:'3-1-3',restSeconds:150,cues:['Shift toward one arm gradually.','Keep the assisting arm long.'],a:pullA,b:pullB},
  {id:'typewriter-pull-up',name:'Typewriter Pull-Ups',track:'pull',level:5,equipment:['pull-up bar','rings'],difficulty:'elite',primaryMuscles:['lats'],secondaryMuscles:['biceps','upper back'],sets:3,reps:[2,4],tempo:'controlled lateral',restSeconds:180,cues:['Hold above the bar as you travel.','Build capacity with clean partials.'],a:pullA,b:pullB},
  // Squat: all moves can be done with bodyweight; supports are used only where listed.
  {id:'chair-squat',name:'Chair Squats',track:'squat',level:1,equipment:['chair'],difficulty:'beginner',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[8,12],tempo:'3-1-2',restSeconds:60,cues:['Tap the chair gently.','Keep knees tracking over toes.'],a:squatA,b:squatB},
  {id:'bodyweight-squat',name:'Bodyweight Squats',track:'squat',level:1,equipment:['none'],difficulty:'beginner',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[10,15],tempo:'3-1-2',restSeconds:60,cues:['Keep your whole foot grounded.','Reach a comfortable depth with control.'],a:squatA,b:squatB},
  {id:'reverse-lunge',name:'Reverse Lunges',track:'squat',level:2,equipment:['none'],difficulty:'beginner',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[6,10],tempo:'2-1-2',restSeconds:75,cues:['Step back far enough to stay balanced.','Drive through the front foot.'],a:squatA,b:squatB},
  {id:'bulgarian-split-squat',name:'Bulgarian Split Squats',track:'squat',level:2,equipment:['bench','chair'],difficulty:'intermediate',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[6,10],tempo:'3-1-1',restSeconds:90,cues:['Use a low stable rear-foot support.','Keep most pressure through the front foot.'],a:squatA,b:squatB},
  {id:'close-squat',name:'Close-Stance Squats',track:'squat',level:3,equipment:['none'],difficulty:'intermediate',primaryMuscles:['quadriceps'],secondaryMuscles:['glutes','core'],sets:3,reps:[8,12],tempo:'3-1-2',restSeconds:75,cues:['Use a stance that lets knees track well.','Stay tall through your torso.'],a:squatA,b:squatB},
  {id:'shrimp-squat-negative',name:'Shrimp Squat Negatives',track:'squat',level:3,equipment:['none'],difficulty:'advanced',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[3,6],tempo:'5-0-1',restSeconds:120,cues:['Hold a support if balance is limited.','Lower slowly to a comfortable range.'],a:squatA,b:squatB},
  {id:'assisted-pistol-squat',name:'Assisted Pistol Squats',track:'squat',level:4,equipment:['wall','bench'],difficulty:'advanced',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[4,8],tempo:'3-1-2',restSeconds:120,cues:['Use light support for balance.','Keep the raised leg off the floor.'],a:squatA,b:squatB},
  {id:'elevated-pistol-squat',name:'Elevated Pistol Squats',track:'squat',level:4,equipment:['box','bench'],difficulty:'advanced',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[3,6],tempo:'3-1-2',restSeconds:150,cues:['Stand on a stable low platform.','Move slowly through your available depth.'],a:squatA,b:squatB},
  {id:'pistol-squat',name:'Full Pistol Squat',track:'squat',level:5,equipment:['none'],difficulty:'elite',primaryMuscles:['quadriceps','glutes'],secondaryMuscles:['hamstrings','core'],sets:3,reps:[1,5],tempo:'4-1-1',restSeconds:180,cues:['Keep the support foot rooted.','Use a slow, balanced descent.'],a:squatA,b:squatB},
] as const satisfies readonly RawMovement[]

const trackIds:Record<CalisProTrack,readonly CalisProMoveId[]>={
  push:['wall-push-up','incline-push-up','knee-push-up','standard-push-up','close-grip-push-up','decline-push-up','archer-push-up','one-arm-negative','one-arm-push-up'],
  pull:['dead-hang','scapular-pull','doorframe-row','table-row','negative-pull-up','chin-up','pull-up','archer-pull-up','typewriter-pull-up'],
  squat:['chair-squat','bodyweight-squat','reverse-lunge','bulgarian-split-squat','close-squat','shrimp-squat-negative','assisted-pistol-squat','elevated-pistol-squat','pistol-squat'],
}
const links=new Map<CalisProMoveId,{regressionId:CalisProMoveId|null;progressionId:CalisProMoveId|null}>()
for(const ids of Object.values(trackIds))ids.forEach((id,index)=>links.set(id,{regressionId:ids[index-1]??null,progressionId:ids[index+1]??null}))
const repDbIllustrations:Record<CalisProMoveId,string>={
  'wall-push-up':'wall-push-ups','incline-push-up':'incline-push-ups','knee-push-up':'knee-push-ups',
  'standard-push-up':'push-up','close-grip-push-up':'close-grip-push-ups','decline-push-up':'decline-push-up',
  'archer-push-up':'archer-push-ups','one-arm-negative':'archer-push-ups','one-arm-push-up':'archer-push-ups',
  'dead-hang':'dead-hang','scapular-pull':'scapular-pull-ups','doorframe-row':'ring-row','table-row':'rings-inverted-row',
  'negative-pull-up':'negative-pull-ups','chin-up':'chin-ups','pull-up':'pull-up','archer-pull-up':'archer-pull-ups','typewriter-pull-up':'archer-pull-ups',
  'chair-squat':'box-squat','bodyweight-squat':'bodyweight-squat','reverse-lunge':'bodyweight-reverse-lunge',
  'bulgarian-split-squat':'bulgarian-split-squat','close-squat':'bodyweight-squat','shrimp-squat-negative':'shrimp-squat',
  'assisted-pistol-squat':'pistol-squat','elevated-pistol-squat':'pistol-squat','pistol-squat':'pistol-squat'
}
// RepDB has no one-arm push-up poses. Open Exercise Art has licensed, exact
// movement drawings for these two variations; keep them as still poses instead
// of cycling an Archer Push-Up animation that teaches the wrong technique.
const openExerciseArt:Partial<Record<CalisProMoveId,string>>={
  'one-arm-negative':'data/images/open-exercise-art-one-arm-negative-push-up.svg',
  'one-arm-push-up':'data/images/open-exercise-art-one-arm-push-up.svg',
}
const imagePath=(id:string,frame:'start'|'peak')=>`data/images/${id}-${frame}.webp`
export const calisproCatalog:readonly CalisProMovement[]=definitions.map(({a,b,...move})=>{
  const licensedStill=openExerciseArt[move.id]
  const illustration=repDbIllustrations[move.id]
  return {...move,...links.get(move.id)!,poseA:a,poseB:b,imageStart:licensedStill??imagePath(illustration,'start'),imagePeak:licensedStill??imagePath(illustration,'peak'),...(licensedStill?{imageStatic:true}:{})}
})
export const calisproMovesById:ReadonlyMap<CalisProMoveId,CalisProMovement>=new Map(calisproCatalog.map(move=>[move.id,move]))
