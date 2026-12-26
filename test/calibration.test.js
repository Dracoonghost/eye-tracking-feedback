import test from 'node:test';
import assert from 'node:assert/strict';
import {fixation, assistedFixation, eyesOpen, referenceIssue} from '../public/calibration.js';
import {
  calibration, references, checks, lowerRow, fitLinear, fit, correctLocally, validationError
} from '../public/tracker.js';

// Synthetic eye geometry, including a configurable compression of downward
// iris motion. These tests exercise the mapping, not physical webcam accuracy.
function reading([x,y],compression=0) {
  const vertical=y-.5-2*compression*Math.max(0,y-.5)**2;
  return [.5-.17*(x-.5),.135*vertical,.085*vertical,.24,0,0,.9,.4,.35,0];
}
const sample=target=>({target,input:reading(target)});
const refs=references.map(sample);
const neutral=refs[0].input;
const guide=fitLinear(refs);
const target=lowerRow[0];

test('reference confirmation rejects an unchanged pose or movement on the wrong axis',()=>{
  for(let i=1;i<refs.length;i++) {
    const previous=refs.slice(0,i);
    assert.ok(referenceIssue(neutral,previous));
    assert.equal(referenceIssue(refs[i].input,previous),'');
  }
  assert.ok(referenceIssue(refs[3].input,refs.slice(0,1)));
  assert.ok(referenceIssue(refs[1].input,refs.slice(0,2)));
  assert.ok(referenceIssue(refs[3].input,refs.slice(0,4)));
});

test('visible eyes looking at a different card cannot fill the loader',()=>{
  const update=fixation(target,guide,neutral);
  for(let i=0;i<160;i++){
    const result=update(reading(i<80?[.19,.49]:[.81,.76]),i*40);
    assert.equal(result.progress,0);
    assert.equal(result.input,undefined);
  }
});

test('a slower camera can establish a hold with four distinct recent frames',()=>{
  for(const period of [120,150,185,210]){
    const update=fixation(target,guide,neutral);
    let result;
    for(let i=0;i<25;i++)result=update(reading(target),i*period);
    assert.equal(result.progress,period<190?1:0);
  }
});

test('stalled dots accept a nearby blink only after the prompt and keep the real measurement',()=>{
  const here={input:reading([.40,.76]),lids:[.24,.24]};
  const closed={input:null,lids:[.04,.04]};
  const update=assistedFixation(target,guide,neutral);
  let time=0;
  const step=f=>{
    time+=40;
    return update(f,time,time);
  };
  for(let i=0;i<115;i++){
    const result=step(i===20 ? closed : here);
    assert.equal(result.progress,0);
    assert.equal(result.input,undefined);
    if(i<74)assert.ok(!result.ready);
    if(i>85)assert.equal(result.reason,'Blink once to confirm');
  }
  step(closed);
  step(closed);
  let result;
  for(let i=0;i<12 && !result?.input;i++)result=step(here);
  assert.deepEqual(result.input,here.input);
  assert.ok(validationError([{input:result.input,target}],guide,1440,900)>.1);
});

test('a late blink cannot confirm a different row, a faraway gaze or missing eyes',()=>{
  const frame=p=>({input:reading(p),lids:[.24,.24]});
  const near=frame([.4,.76]), wrong=frame([.19,.5]), far=frame([.9,.76]);
  const closed={input:null,lids:[.04,.04]};
  for(const [before,during,after] of [
    [wrong,closed,wrong],[far,closed,far],[near,closed,wrong],[near,null,near],
    [near,{input:null,lids:[.2,.035]},near]
  ]){
    const update=assistedFixation(target,guide,neutral);
    for(let i=0;i<120;i++){
      const f=i<90?before:i<93?during:after;
      const result=update(f,i*40,i*40);
      assert.equal(result.input,undefined);
      assert.equal(result.progress,0);
    }
  }
});

test('automatic holds still work once the blink option appears',()=>{
  const update=assistedFixation(target,guide,neutral);
  for(let i=0;i<100;i++)update(null,i*40,i*40);
  let result;
  for(let i=100;i<130;i++){
    result=update({input:reading(target),lids:[.24,.24]},i*40,i*40);
    if(result.input)break;
  }
  assert.equal(result.progress,1);
});

test('a severe miss requests a retry, never a sample, even after a long wait',()=>{
  const update=assistedFixation(target,guide,neutral);
  let retry=false;
  for(let t=0;t<=10000;t+=40){
    const result=update({input:neutral,lids:[.24,.24]},t,t);
    assert.equal(result.input,undefined);
    assert.equal(result.progress,0);
    if(result.recenter){
      assert.ok(t>=8000);
      retry=true;
    }
  }
  assert.ok(retry);
});

test('after the center cue, a compressed motion requires the right direction and a blink',()=>{
  const edge=checks[1];
  const compressed=edge.map(v=>.5+.4*(v-.5));
  for(const [position,accept] of [
    [compressed,true],[[.5,.5],false],[[.5,.65],false],[[.31,.31],false],[[.88,.5],false]
  ]){
    const update=assistedFixation(edge,guide,neutral,undefined,neutral);
    const here={input:reading(position),lids:[.24,.24]};
    let accepted;
    for(let i=0;i<45;i++){
      const f=i===26?{input:null,lids:[.03,.03]}:here;
      const result=update(f,i*40,i*40);
      if(i<27)assert.equal(result.input,undefined);
      if(result.input)accepted=result.input;
    }
    assert.deepEqual(accepted,accept?here.input:undefined);
  }
});

test('leaving a target, missing frames or blinking each require a new hold',()=>{
  for(const event of ['away','blink','gap']){
    const update=fixation(target,guide,neutral);
    const here=reading(target);
    let result;
    for(let t=0;t<=640;t+=40)result=update(here,t);
    assert.ok(result.progress>0 && result.progress<1);
    const when=event==='gap'?1300:680;
    const moved=event==='away'?neutral:event==='blink'?null:here;
    result=update(moved,when);
    assert.equal(result.progress,0);
    for(let t=40;t<=640;t+=40)assert.equal(update(here,when+t).input,undefined);
    for(let t=680;t<=920;t+=40)result=update(here,when+t);
    assert.equal(result.progress,1);
    assert.deepEqual(result.input,here);
  }
});

test('a noisy frame cannot finish the hold and consecutive off-target frames reset it',()=>{
  const here=reading(target), noisy=reading([.44,.76]);
  const update=fixation(target,guide,neutral);
  let result;
  for(let t=0;t<=760;t+=40)result=update(here,t);
  assert.ok(result.progress>.9 && result.progress<1);
  const spike=update(noisy,800);
  assert.equal(spike.progress,result.progress);
  assert.equal(spike.input,undefined);
  assert.equal(update(here,840).progress,result.progress);
  assert.equal(update(noisy,880).progress,result.progress);
  assert.equal(update(noisy,920).progress,0);
});

test('a narrow downward gaze is distinct from a blink relative to neutral',()=>{
  const down=reading(target);
  down[3]=.117;
  assert.equal(eyesOpen(down,neutral),true);
  down[3]=.09;
  assert.equal(eyesOpen(down,neutral),false);
});

test('slight jitter at each automatic target and held-out check permits completion',()=>{
  for(const point of [...calibration.slice(references.length),...checks]){
    const update=fixation(point,guide,neutral);
    let result;
    for(let i=0;i<35;i++){
      const noise=.02*Math.sin(i);
      result=update(reading([point[0]+noise,point[1]-noise]),i*33);
      if(result.input)break;
    }
    assert.equal(result.progress,1);
    assert.ok(result.input);
  }
});

test('local correction improves synthetic bottom-row compression on unseen positions',()=>{
  const bottom=checks.filter(([,y])=>y>.7);
  assert.equal(bottom.length,3);
  assert.ok(checks.every(check=>!calibration.some(p=>p[0]===check[0] && p[1]===check[1])));
  for(const compression of [.25,.4,.55]){
    const record=target=>({target,input:reading(target,compression)});
    const training=calibration.map(record);
    const score=model=>validationError(bottom.map(record),model,1440,900);
    assert.ok(score(fit(training))<score(fitLinear(training)));
  }
});

test('bottom-only correction leaves the upper row alone and remains continuous',()=>{
  const baseline=([x,y])=>[x,y-.06];
  const refined=correctLocally(baseline,lowerRow.map(target=>({input:target,target})));
  assert.ok(Math.abs(refined([.5,.2])[1]-.14)<.0001);
  assert.ok(refined([.5,.76])[1]>.74);
  assert.ok(refined([.52,.76])[0]>refined([.5,.76])[0]);
});
