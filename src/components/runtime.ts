import { startGameLoop } from "../engine/gameLoop";
import { startEventManager } from "../ai/eventManager";
import { store, send } from "./session";
import type { GameAction } from "../shared/actions";

// The director polls game time and ignores paused sessions. Only the frame
// clock needs a fresh timestamp on resume.
export function startRuntime() {
 const read=()=>store.getState().game
 let disposed=false
 let stopClock:(()=>void)|undefined
 const dispatch=(action:GameAction)=>{
 if(!disposed&&read().phase==='running')send(action)
 }
 function syncClock(){
 if(read().phase==='running')stopClock??=startGameLoop(dispatch)
 else {stopClock?.();stopClock=undefined}
 }
 const unsubscribe=store.subscribe(({game},{game:previous})=>{
 if(game.phase!==previous.phase)syncClock()
 })
 syncClock()
 const cancel=startEventManager(read,dispatch)
 return ()=>{
 if(disposed)return
 disposed=true
 unsubscribe()
 stopClock?.()
 cancel()
 }
}
