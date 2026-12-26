import test from 'node:test';
import assert from 'node:assert/strict';
import { maxError, attention, weights, usable, sessionCSV } from '../public/analysis.js';
import { calibration, checks, fit, features, validationError, imagePoint } from '../public/tracker.js';

function face([x,y]){
  const a=Array.from({length:478},()=>({x:.5,y:.5}));
  for(const [cx,l,r,i,t,b] of [[.4,33,133,468,159,145],[.6,362,263,473,386,374]]) {
    a[l]={x:cx-.045,y:.4}; a[r]={x:cx+.045,y:.4};
    a[t]={x:cx,y:.379}; a[b]={x:cx,y:.421};
    a[i]={x:cx+.018*(x-.5),y:.4+.024*(y-.5)};
  }
  return a;
}
const sample=target=>({target,input:features(face(target),16/9)});

test('tracks synthetic iris movement on held-out targets',()=>{
  const model=fit(calibration.map(sample));
  assert.ok(validationError(checks.map(sample),model,1440,900)<.05);
});
test('rejects a constant calibration that always predicts the center',()=>{
  const model=fit(calibration.map(target=>({...sample([.5,.5]),target})));
  assert.ok(validationError(checks.map(sample),model,1440,900)>maxError);
});
test('missing faces and closed eyes do not generate gaze points',()=>{
  const landmarks=face([.4,.5]);
  landmarks[159]=landmarks[145];
  assert.equal(features(landmarks,16/9),null);
  assert.equal(features([],16/9),null);
});
test('accounts for letterboxing and drops estimates outside the stimulus',()=>{
  const rect={left:100,top:200,width:800,height:600};
  assert.deepEqual(imagePoint([.3,.35],rect,1000,1000),[.25,.25]);
  assert.equal(imagePoint([.3,.15],rect,1000,1000),null);
});
test('lost tracking contributes at most 100 ms and can invalidate a session',()=>{
  const session={error:.09,points:[[.2,.2,0],[.6,.2,50],[.8,.55,4950]]};
  assert.deepEqual(weights(session,5),[50,100,50]);
  assert.equal(usable(session,5),false);
  const dense={error:.08,points:Array.from({length:100},(_,i)=>[.3,.2,50*i])};
  assert.equal(usable(dense,5),true);
  assert.equal(usable({...dense,error:.24},5),false);
  const scores=attention([session],5,[{x:0,y:0,w:.5,h:.5},{x:.5,y:0,w:.5,h:.5}]);
  assert.deepEqual(scores.map(a=>a.share),[50,25]);
});
test('CSV includes recall-only responses and protects spreadsheet fields',()=>{
  const csv=sessionCSV([{points:[],answer:'=bad,"quote"',error:null}],5);
  assert.ok(csv.includes('"false"'));
  assert.ok(csv.includes('"\'=bad,""quote"""'));
});
