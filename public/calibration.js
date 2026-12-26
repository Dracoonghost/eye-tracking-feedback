import {center} from './tracker.js';
import {clamp} from './analysis.js';

export function eyesOpen(input,neutral) {
  // Some people show less iris when looking down. Use a conservative fraction
  // of their own neutral lid gap in addition to the per-eye check in features().
  return Boolean(input && (!neutral || input[3] >= neutral[3]*.42));
}

// The first point has no screen mapping. Require explicit confirmation for
// every reference, reject repeated poses and check the requested axis.
export function referenceIssue(input,records) {
  if(!records.length) return '';
  const neutral=records[0].input;
  const dx=input[0]-neutral[0];
  const vertical=.85*(input[1]-neutral[1])+.15*(input[2]-neutral[2])-.12*(input[3]-neutral[3]);
  if(records.length<=2){
    // A mirrored camera reverses the horizontal sign. Learn it from the left.
    const opposite=records.length===1 || dx*(records[1].input[0]-neutral[0])<0;
    if(!opposite || Math.abs(dx)<.014 || Math.abs(vertical)>Math.abs(dx)*1.3){
      return 'Move your eyes toward the dot';
    }
  } else {
    const span=Math.abs(records[2].input[0]-records[1].input[0]);
    const direction=records.length===3 ? -1 : 1;
    if(direction*vertical<.005 || Math.abs(dx)>.36*span){
      return 'Look directly at the dot';
    }
  }
  return '';
}

// Ratios are relative to each eye's local open position, so looking down
// doesn't reuse the much larger lid gap measured at the center of the screen.
const normalBlink={closed:[.55,.55],single:[.42,.42],maxMs:1500};
const practiceBlink={closed:[.70,.70],single:[.61,.61],maxMs:650};
const commandBlink={closed:[.48,.48],single:[.42,.42],maxMs:1500};

export function blinkProfile(samples) {
  if(samples.length<2)return normalBlink;
  // Use the middle observation for each eye (mean of the two if only two
  // were captured). Leave room for variation and camera sampling phase.
  const typical=values=>{
    const sorted=values.toSorted((a,b)=>a-b);
    const mid=Math.floor(sorted.length/2);
    return sorted.length%2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
  };
  const dips=[0,1].map(i=>typical(samples.map(s=>s.ratios[i])));
  return {
    closed:dips.map(v=>clamp(v+.17,.50,.70)),
    single:dips.map(v=>clamp(v+.09,.40,.62)),
    maxMs:clamp(typical(samples.map(s=>s.duration))*3+100,450,1000),
  };
}

// A blink must be bracketed by two stable looks at the same location. Only
// results commands need a deliberate hold, independent of the learned profile.
export function blinkConfirmation(records=[],{
  deliberate=false,practice=false,profile=normalBlink,
  neutral=records[0]?.input,issue=input=>referenceIssue(input,records),
}={}) {
  const limits=deliberate ? commandBlink : practice ? practiceBlink : profile;
  let steady=fixation(null,null,neutral);
  let anchor,lastFrame,lastOpen,closedAt,lastClosed,reopenedAt,ratios;
  let clearClosure=false;
  const waiting={ready:false,reason:'Look at the dot'};
  function reset(reason) {
    anchor=closedAt=lastClosed=reopenedAt=ratios=undefined;
    clearClosure=false;
    steady=fixation(null,null,neutral);
    return reason ? {ready:false,reason} : waiting;
  }
  return (frame,now)=>{
    const gap=now-lastFrame;
    lastFrame=now;
    if(!frame || gap>190 || gap<=0)return reset('Keep both eyes visible');
    const {input,lids}=frame;
    if(anchor) {
      // Use each eye's opening at this dot. In particular, the lower row
      // often has smaller openings than the center reference.
      const closed=lids.every((gap,i)=>gap<=Math.min(.78*anchor.lids[i],Math.max(.07,anchor.lids[i]*limits.closed[i])));
      const open=input && lids.every((gap,i)=>gap>=anchor.lids[i]*.80);
      if(closed) {
        if(reopenedAt!==undefined)return reset();
        if(closedAt===undefined){
          if(now-lastOpen>220)return reset();
          closedAt=now;
          ratios=[1,1];
          steady=fixation(null,null,neutral);
        }
        if(now-closedAt>limits.maxMs)return reset('Open your eyes and try again');
        ratios=lids.map((gap,i)=>Math.min(ratios[i],gap/anchor.lids[i]));
        // A quick blink can occupy only one camera frame. Accept a single
        // deep dip in both lids, but require two readings for a shallower dip.
        clearClosure ||= lids.every((gap,i)=>gap<=Math.min(.65*anchor.lids[i],Math.max(.06,anchor.lids[i]*limits.single[i])));
        lastClosed=now;
        return {ready:true,reason:'Reopen your eyes'};
      }
      if(!open) {
        if(now-(lastClosed??lastOpen)>220)return reset('Keep both eyes visible');
        return {ready:true,reason:'Keep looking at the dot'};
      }
      if(closedAt!==undefined) {
        reopenedAt??=now;
        if(reopenedAt-closedAt>limits.maxMs)return reset();
        if(deliberate && lastClosed-closedAt<280)return reset();
        if(!clearClosure && lastClosed===closedAt)return reset('Blink once more');
        if(now-lastClosed>750)return reset();
        const after=steady(input,now).input;
        if(!after)return {ready:true,reason:'Keep looking at the dot'};
        const before=anchor.input;
        const moved=Math.abs(after[0]-before[0])>.034 || Math.abs(after[1]-before[1])>.03 ||
          Math.hypot(after[6]-before[6],after[7]-before[7])>.05;
        if(moved || issue(after))return reset('Return to the dot and try again');
        const sample={ratios,duration:reopenedAt-closedAt};
        reset();
        return practice ? {input:before,sample} : {input:before,after};
      }
    }

    const stable=steady(input,now);
    if(!stable.input){
      anchor=undefined;
      return stable.reason ? {ready:false,reason:stable.reason} : waiting;
    }
    const reason=issue(stable.input);
    if(reason)return {...reset(reason),offTarget:true};
    lastOpen=now;
    // Smooth open-eye measurements so the first part of a blink doesn't
    // immediately lower the threshold for the rest of that same blink.
    const baseline=anchor ? lids.map((gap,i)=>.8*anchor.lids[i]+.2*gap) : lids;
    anchor={input:stable.input,lids:baseline};
    return {ready:true,armed:true,focus:anchor.input,reason:deliberate?'Blink slowly':'Blink once'};
  };
}

// All times refer to distinct frames from the camera. A missing face, a
// visible saccade, or a stalled stream invalidates the current hold.
export function fixation(target,guide,neutral) {
  const recent=[];
  const held=[];
  const distance=point=>Math.hypot((point[0]-target[0])/.155,(point[1]-target[1])/.175);
  let last,unconfirmed=false,heldMs=0;
  const progress=()=>Math.min(1,heldMs/580,held.length/7);
  function reset(reason) {
    recent.length=0;
    held.length=0;
    unconfirmed=false;
    heldMs=0;
    return {progress:0,reason};
  }
  return (input,now)=>{
    const elapsed=last===undefined?0:now-last;
    if(elapsed>190)reset();
    last=now;
    if(!eyesOpen(input,neutral))return reset('Keep both eyes visible');

    // A jump to another region resets immediately. A single ambiguous
    // frame pauses the hold and contributes neither a position nor time.
    const offset=guide ? distance(guide(input)) : 0;
    if(offset>2 || (offset>1.25 && unconfirmed))return reset('Look back at the dot');
    if(offset>1.25){
      unconfirmed=true;
      return {progress:progress()};
    }
    const paused=unconfirmed;
    unconfirmed=false;
    recent.push({input,now});
    // Four distinct readings can span more than 340 ms on slower cameras.
    // A stalled stream still resets above, irrespective of the sample count.
    while(recent.length>4 && recent[0].now<now-340)recent.shift();
    if(recent.length<4 || now-recent[0].now<175)return {progress:0};
    const samples=recent.map(r=>r.input);
    const median=center(samples);
    const deviates=f=>Math.abs(f[0]-median[0])>.023 || Math.abs(f[1]-median[1])>.02 ||
      Math.hypot(f[6]-median[6],f[7]-median[7])>.035;
    if(samples.filter(deviates).length>samples.length*.32) return reset('Hold your gaze steady');
    if(!guide)return {progress:0,input:median};

    if(distance(guide(median))>1) return reset('Look back at the dot');
    if(held.length && !paused)heldMs+=elapsed;
    held.push(input);
    const fraction=progress();
    return {progress:fraction,input:fraction===1?center(held):undefined};
  };
}

// For a badly compressed edge estimate, compare movement from a fresh
// center fixation with the requested movement. Require a clear move along
// the right axis. A stationary gaze or a move to another row won't do.
function followedDot(target,origin,position) {
  const dx=target[0]-.5,dy=target[1]-.5;
  const distance=Math.hypot(dx,dy);
  if(distance<.2)return false;
  const x=position[0]-origin[0],y=position[1]-origin[1];
  const along=(x*dx+y*dy)/distance;
  const across=Math.abs(x*dy-y*dx)/distance;
  return along>=Math.max(.11,distance*.35) && along<=distance+.18 &&
    across<=Math.min(.14,along*.42);
}

// Keep the automatic hold strict. When the guide misses by a little, an
// explicit blink can confirm a nearby stable look, never a gaze across the
// screen. Both sides of the blink must pass this check. Preserve the actual
// measurement even on validation dots, where a miss should affect the score.
export function assistedFixation(target,guide,neutral,profile,centerInput) {
  const hold=fixation(target,guide,neutral);
  const origin=centerInput && guide(centerInput);
  const issue=input=>{
    const position=guide(input);
    const distance=Math.hypot((position[0]-target[0])/.27,(position[1]-target[1])/.29);
    const wrongSide=target.some((v,i)=>Math.abs(v-.5)>.2 && (position[i]-.5)*Math.sign(v-.5)<.055);
    const stationary=origin && Math.hypot(position[0]-origin[0],position[1]-origin[1])<.08;
    if(distance<=1 && !wrongSide && !stationary)return '';
    if(origin && followedDot(target,origin,position))return '';
    return 'Look back at the dot';
  };
  const confirm=blinkConfirmation([],{profile,neutral,issue});
  return (frame,now,elapsed)=>{
    const result=hold(frame?.input,now);
    if(result.input || (!origin && elapsed<3000))return result;
    const blink=confirm(frame,now);
    if(blink.input)return blink;
    if(blink.ready){
      return {progress:result.progress,ready:true,
        reason:blink.armed?'Blink once to confirm':blink.reason};
    }
    if(!origin && elapsed>=8000 && blink.offTarget)return {...result,recenter:true};
    return result;
  };
}
