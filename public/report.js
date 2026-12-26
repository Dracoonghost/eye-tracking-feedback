import {$,$$,main,dialog,icon,esc,modal,api,library,download,toast} from './ui.js';
import {share,areaEditor} from './studies.js';
import {usable,heatmap,attention,sessionCSV} from './analysis.js';
import {sample} from './sample.js';

const colors=['#7155ec','#339de8','#22b59b','#f3a441','#e6649f','#747f93','#b6762e','#9463c1'];
const label=i=>'Participant '+String(i+1).padStart(2,'0');

export async function report(id,signal,{hosted=false}={}) {
  const demo=id==='demo';
  const owner=demo?null:library().find(s=>s.id===id)?.owner;
  const study=demo?await sample():await api('/'+id+'/report',{owner,signal});
  const img=new Image();
  img.src=study.image;
  await img.decode();
  if(signal.aborted) return;
  const {sessions,duration}=study;
  const valid=sessions.filter(s=>usable(s,duration));
  const answers=sessions.filter(s=>s.answer);
  const excluded=sessions.length-valid.length;
  document.title=study.name+' · OpenGaze';
  main.innerHTML=`
  <div class="page-head">
    <div class="study-info">
      <div class="row title-row"><h1>${esc(study.name)}</h1>${demo?'<span class="pill" title="Fictional image and 24 simulated responses">Sample study</span>':''}</div>
      <div class="meta"><span>${icon('people',16)} ${sessions.length} participant${sessions.length===1?'':'s'}</span><i></i><span>${icon('time',16)} ${duration}s exposure</span><i></i><span>${icon('image',16)} Image study</span></div>
    </div>
    <div class="row actions">
      ${demo?'':`<button class="square" id="refresh" aria-label="Refresh responses" title="Refresh responses">${icon('refresh')}</button>`}
      <button id="export">${icon('download')} Export ${icon('down',14)}</button>
      <button id="share" class="${demo?'':'primary'}">${icon('link')} ${demo?'Share':'Invite participants'}</button>
    </div>
  </div>
  ${!sessions.length?`<div class="banner"><b>Ready to test.</b> Open the study link to collect your first response. <a href="#take/${id}" target="_blank" rel="noopener">Take study ${icon('out',15)}</a></div>`:''}
  ${excluded?`<div class="banner">${excluded} of ${sessions.length} responses had insufficient tracking data. Their recall answers are still available.</div>`:''}
  <div class="report">
    <section class="panel viewer">
      <div class="toolbar row apart">
        <div class="tabs" aria-label="Visualization">
          ${[['flame','Heatmap'],['path','Gaze replay'],['image','Original']].map(([symbol,name],i)=>`<button data-mode="${i}" ${i===1&&!valid.length?'disabled':''}>${icon(symbol)}${name}</button>`).join('')}
        </div>
        <div class="row filters">
          <label class="select-wrap">${icon('people',16)}<select aria-label="Select participant" id="filter" ${!valid.length?'disabled':''}>
            <option value="-1">All participants</option>
            ${valid.map(s=>`<option value="${sessions.indexOf(s)}">${label(sessions.indexOf(s))}</option>`).join('')}
          </select>${icon('down',14)}</label>
          <button class="quiet square" aria-label="Expand viewer" id="expand">${icon('full')}</button>
        </div>
      </div>
      <div class="stage"><canvas aria-label="Study visualization" id="visual"></canvas></div>
      <div class="foot row apart" id="controls"></div>
    </section>
    <aside>
      <section class="panel section">
        <div class="row apart"><h2>Attention by area</h2><button class="quiet square" aria-label="How attention is calculated" id="info">${icon('info',17)}</button></div>
        <div id="rankings"></div>
        <div class="area-footer row apart">
          <label class="row toggle"><input id="areas" type="checkbox" role="switch">Show areas</label>
          <button class="text" id="edit">${icon('edit',15)} Edit areas</button>
        </div>
      </section>
      <section class="panel section recall">
        <div class="row apart"><h2>Recall responses</h2><span class="count" id="count"></span></div>
        <div id="quotes"></div>
        <button class="text" id="responses">View all responses ${icon('arrow',16)}</button>
      </section>
    </aside>
  </div>
  <footer>${demo?'This sample uses simulated gaze and recall data.':'Webcam results estimate broad areas of attention. Use the original responses for context.'}</footer>`;
  const canvas=$('#visual'), ctx=canvas.getContext('2d'), filter=$('#filter');
  canvas.width=img.naturalWidth; canvas.height=img.naturalHeight;
  const w=canvas.width,h=canvas.height;
  let mode=0, opacity=.70, map, frame=0, elapsed=duration*1000, selected=valid, showing=false, rate=1;
  let autoPicked=false;
  const filtered=()=>filter.value==='-1'?valid:[sessions[Number(filter.value)]];
  const quote=s=>`<div class="quote"><div class="respondent"><span></span>${label(sessions.indexOf(s))}</div><p>${esc(s.answer)}</p></div>`;

  function draw() {
    ctx.drawImage(img,0,0);
    if(mode===0 && map) {
      ctx.globalAlpha=opacity;
      ctx.drawImage(map,0,0,w,h);
      ctx.globalAlpha=1;
    }
    if(mode===1) {
      const pts=selected[0].points.filter(p=>p[2]<=elapsed);
      const scale=Math.min(w/1200,h/680);
      ctx.save();
      ctx.lineWidth=3*scale; ctx.strokeStyle='white'; ctx.lineJoin='round';
      ctx.shadowColor='#15182e88'; ctx.shadowBlur=5;
      ctx.beginPath();
      const anchors=pts.filter((p,i)=>i===0 || i===pts.length-1 || Math.floor(p[2]/350)!==Math.floor(pts[i-1][2]/350));
      anchors.forEach(([x,y,t],i)=>{
        const gap=i && t-anchors[i-1][2]>550;
        if(!i||gap)ctx.moveTo(x*w,y*h);else ctx.lineTo(x*w,y*h);
      });
      ctx.stroke();
      anchors.forEach(([x,y],i)=>{
        ctx.fillStyle=i===anchors.length-1?'#fc7a34':'#6644eb';
        ctx.beginPath(); ctx.arc(x*w,y*h,15*scale,0,Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.fillStyle='white'; ctx.font='bold '+14*scale+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(i+1,x*w,y*h);
      });
      ctx.restore();
    }
    if(showing) {
      ctx.save();
      const f=Math.min(w/900,h/500);
      study.areas.forEach(({x,y,w:width,h:height,name},i)=>{
        ctx.lineWidth=2.5*f;ctx.strokeStyle=ctx.fillStyle=colors[i];
        ctx.strokeRect(x*w,y*h,width*w,height*h);
        ctx.font='bold '+14*f+'px Arial';
        const textWidth=ctx.measureText(name).width+16*f;
        const left=Math.min(x*w,w-textWidth);
        ctx.fillRect(left,y*h,textWidth,25*f);
        ctx.fillStyle='white'; ctx.fillText(name,left+8*f,y*h+17*f);
      });
      ctx.restore();
    }
  }
  function stats() {
    const scores=attention(selected,duration,study.areas);
    $('#rankings').innerHTML=scores.map(({name,share,i})=>`<div class="rank">
      <div class="row apart"><span>${esc(name)}</span><b>${selected.length?share+'%':'—'}</b></div>
      <div class="track"><div style="width:${share}%;background:${colors[i]}"></div></div></div>`).join('')||'<p class="note">Mark areas on the image to compare where people looked.</p>';
    $('#areas').disabled=!scores.length;
    const responses=filter.value==='-1'?answers:selected.filter(s=>s.answer);
    $('#count').textContent=responses.length;
    $('#quotes').innerHTML=responses.length?responses.slice(0,2).map(quote).join(''):'<p class="note">Written responses will appear here.</p>';
    $('#responses').disabled=!answers.length;
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;
    if($('#play')) $('#play').innerHTML=icon('play');
  }
  function scrub(ms) {
    elapsed=ms;
    $('#seek').value=ms;
    $('#clock').textContent=(ms/1000).toFixed(1)+' / '+duration+'s';
    draw();
  }
  function play() {
    if(frame) {stop();return;}
    if(elapsed>=duration*1000) elapsed=0;
    $('#play').innerHTML=icon('pause');
    let last=performance.now();
    function tick(now) {
      scrub(Math.min(duration*1000,elapsed+(now-last)*rate));
      last=now;
      if(elapsed>=duration*1000) stop(); else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function view(next=mode,auto=false) {
    stop();
    if(mode===1 && next!==1 && autoPicked) {
      filter.value='-1';
      autoPicked=false;
    }
    mode=next;
    filter.options[0].disabled=mode===1;
    if(mode===1 && filter.value==='-1') {
      filter.selectedIndex=1;
      autoPicked=true;
    }
    selected=filtered();
    $$('.tabs button').forEach((el,i)=>el.setAttribute('aria-pressed',mode===i));
    const ctrl=$('#controls');
    if(mode===0) {
      map=selected.length?heatmap(selected,duration,w/h):null;
      ctrl.innerHTML=`<div class="legend row">Low<span></span>High</div>
        <label class="opacity row">Opacity <input type="range" min="0" max="100" value="${Math.round(opacity*100)}" id="opacity"><output>${Math.round(opacity*100)}%</output></label>`;
      $('#opacity').oninput=e=>{
        opacity=e.target.value/100; $('output').value=e.target.value+'%';draw();
      };
      if (!map) ctrl.textContent='Waiting for usable webcam data.';
    } else if (mode===1) {
      ctrl.innerHTML=`<button id="play" class="quiet square" aria-label="Play or pause">${icon('play')}</button><input id="seek" aria-label="Replay time" type="range" min="0" max="${duration*1000}"><span id="clock"></span><select id="speed" aria-label="Playback speed">${[.5,1,2].map(v=>`<option ${v===rate?'selected':''} value="${v}">${v}×</option>`).join('')}</select>`;
      $('#play').onclick=play;
      $('#seek').oninput=e=>{stop();scrub(+e.target.value);};
      $('#speed').onchange=e=>rate=Number(e.target.value);
      scrub(duration*1000);
      if(auto) play();
    } else ctrl.textContent='Original image · '+w+' × '+h+' px';
    stats(); draw();
  }
  const expand=()=>{
    const full=$('.viewer').classList.toggle('expanded');
    document.body.classList.toggle('no-scroll',full);
    $('#expand').innerHTML=icon(full?'small':'full');
    $('#expand').setAttribute('aria-label',full?'Collapse viewer':'Expand viewer');
  };
  $('#expand').onclick=expand;
  window.addEventListener('keydown',e=>{if(e.key==='Escape' && $('.expanded') && !dialog.open)expand();},{signal});
  $('#areas').onchange=e=>{showing=e.target.checked;draw();};
  $$('.tabs button').forEach((el,i)=>el.onclick=()=>view(i,i===1));
  filter.onchange=()=>{autoPicked=false;view(mode,mode===1);};
  $('#responses').onclick=()=>modal('Recall responses',`<p>What do you remember about what you just saw?</p><div class="all-quotes">${answers.map(quote).join('')}</div>`);
  $('#edit').onclick=()=>areaEditor(study,async areas=>{
    if(!demo) await api('/'+id+'/areas',{method:'PUT',owner,data:{areas}});
    study.areas=areas; showing=$('#areas').checked=Boolean(areas.length); stats(); draw();
    if(demo)toast('Sample edits last until this report is reloaded.');
  });
  $('#info').onclick=()=>modal('Reading this report',`
    <p>Each percentage is the share of tracked viewing time inside a marked area. Unmarked space and overlapping areas can make the total different from 100%.</p>
    <p>The heatmap shows relative density within this selection. Each replay marker represents about 350 ms of the sequence.</p>
    <p>${valid.length} of ${sessions.length} sessions qualify for gaze analysis. Sessions need at least 50% tracked viewing time and an average validation error of 16% of the screen diagonal or less.</p>
    <p class="note">Use large regions. An estimated gaze position cannot tell you whether a person understood or remembered something.</p>`);
  $('#export').onclick=()=>{
    stop();
    modal('Export report',`<div class="stack">
      <button id="save-image">${icon('image')} Current view (.png)</button>
      <button id="save-data">${icon('download')} All sessions (.csv)</button></div>
      <p class="note">The CSV includes normalized image coordinates, elapsed milliseconds, quality flags and written answers for all participants.</p>`);
    $('#save-image').onclick=()=>{canvas.toBlob(blob=>download('opengaze-view.png',blob));dialog.close();};
    $('#save-data').onclick=()=>{download('opengaze-sessions.csv',new Blob([sessionCSV(sessions,duration)],{type:'text/csv'}));dialog.close();};
  };
  $('#share').onclick=()=>share(study,{hosted});
  if(!demo) {
    $('#refresh').onclick=()=>location.reload();
    window.addEventListener('storage',event=>{
      if(event.key!=='opengaze.latest' || event.newValue?.split('/')[0]!==id)return;
      if(!dialog.open && !frame && mode===0 && filter.value==='-1') location.reload();
      else toast('New response received. Refresh to see it.');
    },{signal});
  }
  signal.addEventListener('abort',()=>{stop();document.body.classList.remove('no-scroll');},{once:true});
  view();
}
