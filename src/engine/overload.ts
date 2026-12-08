import type { Session } from '../db/schema'
export function targetFor(id:string, min:number, max:number, bodyweight:boolean, sessions:Session[]) {
  const last = [...sessions].sort((a,b)=>b.completedAt.localeCompare(a.completedAt)).find(s=>s.sets.some(set=>set.exerciseId===id))
  const sets = last?.sets.filter(set=>set.exerciseId===id) ?? []
  if (!sets.length) return {weight:0,reps:min}
  const previous = sets[sets.length-1]
  const ready = sets.every(s=>s.reps>=s.repMax && s.rpe<=8)
  return {
    weight:bodyweight ? 0 : ready && previous.weight > 0 ? Math.max(Math.ceil(previous.weight * 1.025 / 1.25) * 1.25, previous.weight + 1.25) : ready ? Math.round(previous.weight * 1.025 / 1.25) * 1.25 : previous.weight,
    reps:bodyweight ? Math.max(min, previous.reps + (ready ? 2 : 0)) : Math.max(min,Math.min(max,previous.reps)),
  }
}

