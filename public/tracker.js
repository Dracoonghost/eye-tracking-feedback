import {clamp} from './analysis.js';

// The five confirmed references establish both axes before any automatic dwell.
export const references=[[.5,.5],[.08,.5],[.92,.5],[.5,.09],[.5,.91]];
// Alternate distant positions so the last fixation can't also satisfy the next dot.
export const lowerRow=[[.19,.76],[.5,.76],[.81,.76]];
export const calibration=[
  ...references,[.08,.09],[.92,.91],[.25,.32],lowerRow[2],
  [.08,.91],[.92,.09],lowerRow[0],[.75,.32],lowerRow[1],
];
// These positions never train either the acquisition model or the final fit.
export const checks=[[.20,.20],[.86,.83],[.48,.42],[.14,.83],[.80,.20],[.5,.85]];

const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
export const center=samples=>samples[0].map((_,i)=>median(samples.map(f=>f[i])));

// Project both irises onto local eye axes. Normalizing by corner distance
// compensates for small changes in head roll and distance from the camera.
export function eyeFrame(landmarks,aspect) {
  if(!landmarks?.[477])return null;
  const required=[1,33,133,468,159,145,362,263,473,386,374];
  if(!Number.isFinite(aspect) || aspect<=0 || required.some(i=>
    !Number.isFinite(landmarks[i]?.x) || !Number.isFinite(landmarks[i]?.y)))return null;
  const point=i=>[landmarks[i].x*aspect,landmarks[i].y];
  const eye=(a,b,iris,top,bottom)=>{
    const [x,y]=point(a), [x1,y1]=point(b);
    const dx=x1-x,dy=y1-y,len=dx*dx+dy*dy;
    if(len<.0004)return null;
    const rel=i=>{
      const [u,v]=point(i);
      return [((u-x)*dx+(v-y)*dy)/len,((v-y)*dx-(u-x)*dy)/len];
    };
    const [ix,iy]=rel(iris);
    const lid=rel(top)[1], base=rel(bottom)[1];
    return [ix,iy,iy-(base+lid)/2,Math.abs(base-lid)];
  };
  const a=eye(33,133,468,159,145),b=eye(362,263,473,386,374);
  if(!a||!b)return null;
  const [x,y]=point(33), [x1,y1]=point(263), [nx,ny]=point(1);
  const size=Math.hypot(x1-x,y1-y), mx=(x1+x)/2, my=(y1+y)/2;
  if(size<.105)return null;
  // Preserve lid measurements even when the iris is occluded. A missing
  // face has no lid measurements and must never be interpreted as a blink.
  const lids=[a[3],b[3]];
  if([a,b].some(([ix,,,gap])=>gap<.085 || ix<.14 || ix>.86))return {lids,input:null};
  const avg=a.map((v,i)=>(v+b[i])/2);
  return {lids,input:[...avg,(nx-mx)/size,(ny-my)/size,mx,my,size,(y1-y)/size]};
}

export function features(landmarks,aspect) {
  return eyeFrame(landmarks,aspect)?.input ?? null;
}

// A small regularized least squares model. Feature scales give head translation
// less leverage than iris movement. Solve the two outputs together.
export function fitLinear(records) {
  const origin=center(records.map(r=>r.input));
  // Scale the iris channels to this person's observed range. A small vertical
  // range would otherwise be heavily regularized back toward screen center.
  const range = index => {
    const values = records.map(r=>r.input[index]);
    return Math.max(...values)-Math.min(...values);
  };
  const scales=[clamp(range(0)*.32,.021,.055),clamp(range(1)*.32,.013,.040),
    .025,.11,.24,.19,.32,.25,.24,.38];
  function vector(input){
    return [1,...input.map((v,i)=>(v-origin[i])/scales[i])];
  }
  const n=origin.length+1;
  // Penalize large coefficients, leaving the intercept unregularized.
  const matrix = Array.from({length:n}, (_,i) =>
    Array.from({length:n+2}, (_,j) => i===j && i!==0 ? 0.28 : 0)
  );
  for(const {input,target} of records) {
    const v=vector(input);
    const extended=[...v,...target];
    for(let i=0;i<n;i++)for(let j=0;j<n+2;j++)matrix[i][j]+=v[i]*extended[j];
  }
  for(let k=0;k<n;k++){
    const diagonal=matrix[k][k];
    for(let j=k;j<n+2;j++) matrix[k][j]/=diagonal;
    for(let i=0;i<n;i++){
      if(i===k)continue;
      const factor=matrix[i][k];
      for(let j=k;j<n+2;j++)matrix[i][j]-=factor*matrix[k][j];
    }
  }
  return input=>{
    const v=vector(input);
    return [n,n+1].map(k=>clamp(v.reduce((sum,x,i)=>sum+x*matrix[i][k],0),-.25,1.25));
  };
}

// Nearby residuals correct the linear fit where the iris response bends,
// particularly near the lower eyelid. These are continuous corrections, with
// no knowledge of the practice grid or any target during live prediction.
export function correctLocally(predict,records) {
  const anchors=records.map(({input,target})=>{
    const pos=predict(input);
    const delta=target.map((v,i)=>clamp(v-pos[i],-.115,.115));
    return {pos,delta};
  });
  return input=>{
    const [x,y]=predict(input);
    let dx=0,dy=0,total=.18;
    for(const {pos,delta} of anchors){
      const distance=((x-pos[0])/.16)**2+((y-pos[1])/.115)**2;
      const weight=Math.exp(-.5*distance);
      dx+=weight*delta[0];
      dy+=weight*delta[1];
      total+=weight;
    }
    return [x+dx/total,y+dy/total];
  };
}

export function fit(records) {
  return correctLocally(fitLinear(records),records);
}

export function validationError(records,predict,width,height){
  const sum=records.reduce((sum,{input,target})=>{
    const [x,y]=predict(input);
    return sum+Math.hypot((x-target[0])*width,(y-target[1])*height);
  },0);
  return clamp(sum/(records.length*Math.hypot(width,height)));
}

export function smooth(predict){
  const history=[];
  let previous,last=0;
  return (f,now)=>{
    if(now-last>180){history.length=0;previous=null;}
    last=now;
    history.push(predict(f));
    if(history.length>3)history.shift();
    const current=history.length===3?center(history):history.at(-1);
    const distance=previous && Math.hypot(previous[0]-current[0],previous[1]-current[1]);
    const mix = !previous ? 1 : distance > .12 ? .74 : .38;
    previous=current.map((v,i)=>mix*v+(1-mix)*(previous?.[i]??0));
    return previous;
  };
}

export function imagePoint([x,y],rect,width,height) {
  const nx=(x*width-rect.left)/rect.width, ny=(y*height-rect.top)/rect.height;
  if(nx<0 || nx>1 || ny<0 || ny>1)return null;
  return [nx,ny].map(v=>Math.round(v*10000)/10000);
}

export async function detector() {
  // Use the module location for both localhost and project subpaths on Pages.
  const {FilesetResolver,FaceLandmarker}=await import('./vision/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(new URL('./vision/wasm',import.meta.url).href);
  return FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('./face_landmarker.task',import.meta.url).href,delegate:'CPU'},
    runningMode:'VIDEO',numFaces:1,minTrackingConfidence:.55,
  });
}
