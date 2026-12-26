import test from 'node:test';
import assert from 'node:assert/strict';
import {blinkConfirmation,blinkProfile} from '../public/calibration.js';
import {eyeFrame} from '../public/tracker.js';

const center=[.5,0,0,.24,0,0,.9,.4,.35,0];
const open=(input=center)=>({input,lids:[input[3],input[3]]});
const closed={input:null,lids:[.035,.04]};
const left=[.57,0,0,...center.slice(3)];

// Each step feeds new, time-stamped camera measurements. Keep every
// confirmation to catch an unintended early or double advance.
function trial(records=[],period=40,options){
  const update=blinkConfirmation(records,options);
  let time=0;
  const accepted=[],samples=[];
  return {
    accepted,samples,
    frames(frame,count=1){
      let result;
      for(let i=0;i<count;i++){
        result=update(frame,time);
        time+=period;
        if(result.input)accepted.push(result.input);
        if(result.sample)samples.push(result.sample);
      }
      return result;
    },
    skip(ms){time+=ms;},
  };
}

test('practice learns per-eye dips and blink timing from two or three complete blinks',()=>{
  const soft={lids:[.144,.108],input:[.5,0,0,.126,...center.slice(4)]};
  const practice=trial([],40,{practice:true});
  for(const dip of [soft,soft,closed]){
    practice.frames(open(),14);
    practice.frames(dip,3);
    practice.frames(open(),10);
  }
  assert.equal(practice.samples.length,3);
  assert.equal(practice.samples[0].duration,120);
  for(const count of [0,1,2,3]){
    const profile=blinkProfile(practice.samples.slice(0,count));
    const t=trial([],40,{profile});
    t.frames(open(),14);
    t.frames(soft,3);
    t.frames(open(),14);
    assert.deepEqual(t.accepted,count<2?[]:[center]);
    if(count>=2){
      assert.ok(profile.closed[0]>profile.closed[1]);
      assert.equal(profile.maxMs,460);
      // The same blink shape should work with smaller openings looking down.
      const down=[.5,.04,.025,.15,...center.slice(4)];
      const lower=trial([],40,{profile});
      lower.frames(open(down),12);
      lower.frames({input:null,lids:[.09,.0675]});
      lower.frames(open(down),12);
      assert.deepEqual(lower.accepted,[down]);
    }
  }
});

test('practice rejects winks, small lid variations, prolonged closure and lost tracking',()=>{
  const t=trial([],40,{practice:true});
  for(const f of [{input:null,lids:[.11,.24]}, {input:center,lids:[.2,.19]},closed,null]){
    t.frames(open(),12);
    t.frames(f,22);
    t.frames(open(),12);
  }
  t.frames(closed,2);
  t.skip(240);
  t.frames(open(),12);
  assert.deepEqual(t.samples,[]);
});

test('learned blink timing tolerates slower blinks without changing results commands',()=>{
  for(const duration of [80,240]){
    const sample={ratios:[.56,.58],duration};
    const profile=blinkProfile([sample,sample]);
    const t=trial([],40,{profile});
    t.frames(open(),12);
    t.frames(closed,15);
    t.frames(open(),12);
    assert.deepEqual(t.accepted,duration===80?[]:[center]);
    const command=trial([],40,{profile,deliberate:true});
    command.frames(open(),12);
    command.frames(closed,3);
    command.frames(open(),12);
    assert.deepEqual(command.accepted,[]);
  }
});

test('arm on a steady gaze, then confirm one slow blink with pre-blink coordinates',()=>{
  for(const period of [17,33,66,100]){
    const t=trial([],period);
    assert.ok(t.frames(open(),Math.ceil(450/period)).ready);
    t.frames({input:null,lids:[.14,.13]});
    t.frames(closed,Math.ceil(470/period));
    assert.deepEqual(t.accepted,[]);
    t.frames({input:null,lids:[.11,.15]});
    t.frames(open([.509,.004,...center.slice(2)]),Math.ceil(900/period));
    assert.deepEqual(t.accepted,[center]);
  }
});

test('normal blinks confirm once at different frame rates, after gaze returns',()=>{
  for(const period of [17,33,66,100]){
    const t=trial([],period);
    assert.equal(t.frames(open(),Math.ceil(450/period)).reason,'Blink once');
    t.frames(closed,Math.max(1,Math.round(110/period)));
    t.frames(open());
    assert.deepEqual(t.accepted,[]);
    t.frames(open(),Math.ceil(650/period));
    assert.deepEqual(t.accepted,[center]);
  }
});

test('one frame needs a clear closure of both eyes, while two can capture a softer blink',()=>{
  const soft={input:null,lids:[.118,.127]};
  for(const [reading,count,accepted] of [[closed,1,true],[soft,1,false],[soft,2,true]]){
    const t=trial();
    t.frames(open(),12);
    t.frames({input:null,lids:[.16,.155]});
    t.frames(reading,count);
    t.frames({input:null,lids:[.16,.155]});
    t.frames(open(),12);
    assert.deepEqual(t.accepted,accepted?[center]:[]);
  }
});

test('results commands still require a deliberate blink',()=>{
  const t=trial([],40,{deliberate:true});
  t.frames(open(),12);
  t.frames(closed,3);
  t.frames(open(),12);
  assert.deepEqual(t.accepted,[]);
  t.frames(closed,12);
  t.frames(open(),12);
  assert.deepEqual(t.accepted,[center]);
});

test('unarmed closure, winks, squints and sustained closure do not confirm',()=>{
  const t=trial();
  t.frames(closed,14);
  for(const [frame,n] of [
    [{input:null,lids:[.03,.24]},13],
    [{input:null,lids:[.21,.04]},13],
    [{input:null,lids:[.14,.14]},15],
    [closed,55]
  ]){
    t.frames(open(),15);
    t.frames(frame,n);
    t.frames(open(),15);
  }
  assert.deepEqual(t.accepted,[]);
  t.frames(closed,12);
  t.frames(open(),12);
  assert.deepEqual(t.accepted,[center]);
});

test('missing faces, lost iris tracking, and stale video never substitute for a blink',()=>{
  for(const interruption of ['missing','iris','stall']){
    const t=trial();
    t.frames(open(),12);
    t.frames(closed,6);
    if(interruption==='stall')t.skip(400);
    else t.frames(interruption==='missing'?null:{input:null,lids:[.24,.24]},9);
    t.frames(closed,6);
    t.frames(open(),15);
    assert.deepEqual(t.accepted,[]);
  }
});

test('a blink at a repeated reference or a different gaze on reopening is rejected',()=>{
  const t=trial([{input:center,target:[.5,.5]}]);
  t.frames(open(),12);
  t.frames(closed,12);
  t.frames(open(),12);
  t.frames(open(left),20);
  t.frames(closed,12);
  t.frames(open(),12);
  assert.deepEqual(t.accepted,[]);
  t.frames(open(left),20);
  t.frames(closed,12);
  t.frames(open(left),12);
  assert.deepEqual(t.accepted,[left]);
});

test('looking down with narrow eyelids needs a distinct closure to confirm',()=>{
  const down=[.5,.036,.018,.114,...center.slice(4)];
  const t=trial([{input:center},{input:left},{input:[.43,...center.slice(1)]},{input:center}]);
  assert.ok(t.frames(open(down),40).ready);
  assert.deepEqual(t.accepted,[]);
  t.frames(closed,2);
  t.frames(open(down),12);
  assert.deepEqual(t.accepted,[down]);
});

test('the landmark reader preserves two lid gaps even when closed eyes have unusable irises',()=>{
  const landmarks=Array.from({length:478},()=>({x:.5,y:.4}));
  for(const [x,a,b,top,bottom] of [[.4,33,133,159,145],[.6,362,263,386,374]]){
    landmarks[a].x=x-.05;
    landmarks[b].x=x+.05;
    landmarks[top].y=.397;
    landmarks[bottom].y=.403;
  }
  const reading=eyeFrame(landmarks,1);
  assert.ok(reading.lids.every(n=>Math.abs(n-.06)<1e-6));
  assert.equal(reading.input,null);
  assert.equal(eyeFrame([],1),null);
  landmarks[145].y=NaN;
  assert.equal(eyeFrame(landmarks,1),null);
});
