import type {GameState} from '../shared/types'
import {MAX_RESOURCE} from '../shared/constants'

// Mirror evaluateTerminal for presentation only. The reducer decides the phase.
export const requiredTasks=(count:number)=>Math.ceil(2*count/3)
export function lossReason(g:GameState){
 if(g.phase!=='lost')return null
 const done=g.stats.completedTasks
 const required=requiredTasks(g.tasks.length)
 const met=done>=required?'You met the task goal, but ':''
 if(g.resources.ramUsed>=MAX_RESOURCE)return 'RAM overload. '+(met?met+'memory':'Memory')+' reached 100%.'
 if(g.resources.energy<=0)return 'Energy exhausted. '+(met?met+'energy':'Energy')+' reached zero before the session cleared.'
 const end=g.elapsedMs>=g.durationMs?'Time ran out.':'All tasks were completed or expired.'
 return end+' You completed '+done+' of the '+required+' tasks required.'
}
