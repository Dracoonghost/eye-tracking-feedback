export const maxError=.16;
export const clamp = (value,min=0,max=1) => Math.max(min,Math.min(max,value));

// Assign at most 100 ms per sample. A lost face must never create a long dwell.
export function weights(session, duration) {
  return session.points.map((p,i,all)=>Math.min(100,(all[i+1]?.[2] ?? duration*1000)-p[2]));
}
export function usable(session,duration) {
  return session.error != null && session.error<=maxError &&
    weights(session,duration).reduce((total,t)=>total+t,0)>=duration*500;
}
export function attention(sessions,duration,areas) {
  const counts=areas.map(()=>0);
  let total=0;
  for (const s of sessions) {
    const times=weights(s,duration);
    s.points.forEach(([x,y],i)=>{
      total+=times[i];
      areas.forEach((a,k)=>{
        if (x>=a.x && x<=a.x+a.w && y>=a.y && y<=a.y+a.h) counts[k]+=times[i];
      });
    });
  }
  return areas.map((a,i)=>({...a,i,share:total? Math.round(100*counts[i]/total):0})).sort((a,b)=>b.share-a.share);
}

// Gaussian density on a reduced grid. Normalize within the selected view.
export function heatmap(sessions,duration,aspect) {
  const canvas=document.createElement('canvas');
  const w=canvas.width=Math.max(1,Math.round(530*Math.min(1,aspect)));
  const h=canvas.height=Math.max(1,Math.round(530/Math.max(1,aspect)));
  const ctx=canvas.getContext('2d');
  const grid=new Float32Array(w*h);
  for(const s of sessions) {
    const time=weights(s,duration);
    s.points.forEach(([x,y],i)=>grid[Math.min(h-1,Math.floor(y*h))*w+Math.min(w-1,Math.floor(x*w))]+=time[i]);
  }
  const sigma=Math.max(1,Math.min(w,h)*.059), radius=Math.ceil(3*sigma);
  const kernel=Array.from({length:radius*2+1},(_,i)=>Math.exp(-((i-radius)**2)/(2*sigma*sigma)));
  const rows=new Float32Array(w*h), density=new Float32Array(w*h);
  for(let i=0;i<grid.length;i++) {
    if (!grid[i]) continue;
    const x=i%w;
    for(let k=Math.max(-x,-radius);k<=Math.min(w-1-x,radius);k++) rows[i+k]+=grid[i]*kernel[k+radius];
  }
  let peak=0;
  for(let i=0;i<rows.length;i++) {
    if (!rows[i]) continue;
    const y=Math.floor(i/w);
    for(let k=Math.max(-y,-radius);k<=Math.min(h-1-y,radius);k++) {
      peak=Math.max(peak,density[i+k*w]+=rows[i]*kernel[k+radius]);
    }
  }
  if (!peak) return canvas;
  const pixels=ctx.createImageData(w,h);
  const ramp=[[44,40,255,0],[35,80,255,125],[0,216,255,165],[29,249,132,182],[199,255,36,202],[255,217,0,220],[255,95,0,232],[255,18,8,241],[251,0,22,255]];
  density.forEach((value,i)=>{
    const t=clamp((value/peak)**.71*1.08-.025)*(ramp.length-1);
    const k=Math.min(ramp.length-2,Math.floor(t));
    for(let c=0;c<4;c++) pixels.data[4*i+c]=ramp[k][c]+(t-k)*(ramp[k+1][c]-ramp[k][c]);
  });
  ctx.putImageData(pixels,0,0);
  return canvas;
}

export function sessionCSV(sessions,duration) {
  const rows=[['participant','included_in_map','validation_error_ratio','time_ms','x_fraction','y_fraction','recall']];
  sessions.forEach((s,i)=>{
    const included=usable(s,duration);
    (s.points.length?s.points:[['','','']]).forEach(([x,y,t],j)=>{
      rows.push([i+1,included,s.error??'',t,x,y,j===0?s.answer:'']);
    });
  });
  return rows.map(row=>row.map(cell=>{
    const str=String(cell);
    const prefix=/^\s*[=+@-]/.test(str) ? "'" : '';
    return '"'+prefix+str.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
}
