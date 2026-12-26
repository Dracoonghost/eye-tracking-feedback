import {$,$$,main,dialog,api,modal,icon,esc,toast,library,saveLibrary,alertForm} from './ui.js';
import {sampleImage} from './sample.js';

async function prepareImage(file) {
  if (!file || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPG or WebP file.');
  if (file.size > 16*1024*1024) throw new Error('Choose an image under 16 MB.');
  const img=new Image();
  const url=img.src=URL.createObjectURL(file);
  try {
    await img.decode();
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,2000/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.round(img.naturalWidth*ratio); canvas.height=Math.round(img.naturalHeight*ratio);
    if(Math.min(canvas.width,canvas.height)<64) throw new Error('Use a larger image or crop this image to a single screen.');
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.9);
  } finally { URL.revokeObjectURL(url); }
}

export function createStudy() {
  modal('New study',`<form id="create-form">
    <label class="field">Study name<input required id="name" type="text" maxlength="80" placeholder="e.g. Summer campaign"></label>
    <div class="field"><div class="row apart">Study image <button type="button" id="use-sample" class="text">Use sample image</button></div>
      <label class="drop" id="drop"><input type="file" accept="image/jpeg,image/png,image/webp" id="file" aria-label="Study image">
        <span id="preview">${icon('upload',24)}<b>Drop an image here or browse</b><small>PNG, JPG or WebP · Up to 16 MB</small></span>
      </label>
    </div>
    <fieldset class="field"><legend>Viewing time</legend><div class="choices">${[5,10,15].map(t=>`<label><input type="radio" name="duration" value="${t}" ${t===5?'checked':''}><span>${t} seconds</span></label>`).join('')}</div></fieldset>
    <p class="note">After viewing, participants will be asked “What do you remember about what you just saw?”</p>
    <p role="alert" class="form-error"></p>
    <button class="primary stretch" id="submit-study">Create study ${icon('arrow')}</button>
  </form>`);
  const drop=$('#drop'), name=$('#name'), submit=$('#submit-study');
  let image='', upload=0;
  async function pick(file,useSample=false) {
    const current=++upload;
    $('.form-error').textContent=''; submit.disabled=true;
    try {
      const result=await (useSample?sampleImage():prepareImage(file));
      if (current!==upload || !drop.isConnected) return;
      image=result;
      if (!name.value) name.value=useSample?'Roam landing page':file.name.replace(/\.[^.]*$/,'').slice(0,80);
      $('#preview').innerHTML=`<img alt="Study preview" src="${image}"><small>Choose another image</small>`;
    } catch(e) { alertForm(e); }
    finally { if(current===upload) submit.disabled=false; }
  }
  $('#use-sample').onclick=()=>pick(null,true);
  $('#file').onchange=e=>pick(e.target.files[0]);
  drop.ondragover=e=>{ e.preventDefault(); drop.classList.add('drag'); };
  drop.ondragleave=()=>drop.classList.remove('drag');
  drop.ondrop=e=>{e.preventDefault(); drop.classList.remove('drag'); pick(e.dataTransfer.files[0]);};
  $('#create-form').onsubmit=async e=>{
    e.preventDefault();
    if (!image || !name.value.trim()) return alertForm(new Error('Add a name and an image.'));
    submit.disabled=true;
    try {
      const study=await api('',{method:'POST',data:{name:name.value.trim(),image,duration:Number(new FormData(e.target).get('duration'))}});
      saveLibrary([study,...library()]);
      dialog.close(); location.hash='report/'+study.id;
    } catch(e) { alertForm(e); submit.disabled=false; }
  };
}

export function share(study,{hosted=false}={}) {
  const demo=study.id==='demo';
  const url=location.origin+location.pathname+'#'+(demo?'report/demo':'take/'+study.id);
  modal(demo?'Share sample report':'Invite participants',`
    <p>${demo?'This link opens the original sample with simulated gaze and recall data. Your area edits stay in this tab.':'Anyone with this link can view the study image and submit a response. Only this browser has the results key.'}</p>
    <div class="row copy"><input id="url" type="text" readonly aria-label="Link" value="${esc(url)}"><button class="primary" id="copy">${icon('copy')} Copy</button></div>
    ${hosted?'':'<p class="note">This server is running locally. The link works only on this computer while the server is running.</p>'}
    ${hosted?'<a class="button stretch" href="https://github.com/Dracoonghost/eye-tracking-feedback#quick-start">Set up your own study locally</a>':
      demo?'<button class="stretch" id="create-own">Create your own study</button>':`<a class="button stretch" href="${esc(url)}" target="_blank" rel="noopener">Open participant view ${icon('out')}</a>`}`);
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);$('#copy').innerHTML=icon('check')+' Copied';}
    catch{ $('#url').select(); }
  };
  if (demo && !hosted) $('#create-own').onclick=()=>{dialog.close();createStudy();};
}

export function studies() {
  const list=[...library(),{name:'Roam landing page',duration:5,id:'demo'}];
  main.innerHTML=`<section class="library"><div class="page-head"><div><h1>Studies</h1><p>Reports created in this browser</p></div></div>
    <div class="panel">${list.map((s,i)=>`<div class="study-row">
      <a href="#report/${s.id}"><span class="emblem">${icon('image',22)}</span>
      <span class="study-name"><b>${esc(s.name)}</b><small>${s.created?new Date(s.created).toLocaleDateString():'Sample study'} · ${s.duration}s exposure</small></span></a>
      ${s.owner?`<button class="square quiet remove" aria-label="Delete study" data-index="${i}">${icon('trash')}</button>`:''}
      <a class="button" href="#report/${s.id}">View report ${icon('right',15)}</a>
    </div>`).join('')}</div>
    <p class="note">${icon('lock',16)} Keep this browser’s site data to retain your private report keys.</p></section>`;
  $$('.remove').forEach(btn=>btn.onclick=()=>{
    const s=list[btn.dataset.index];
    modal('Delete study?',`<p>This permanently deletes “${esc(s.name)}”, its image and all responses from this server.</p>
      <p role="alert" class="form-error"></p><button class="danger stretch" id="delete">Delete study and responses</button>`);
    $('#delete').onclick=async()=>{
      try{
        await api('/'+s.id,{method:'DELETE',owner:s.owner});
        saveLibrary(library().filter(item=>item.id!==s.id)); dialog.close(); studies(); toast('Study deleted');
      }catch(e){alertForm(e);}
    };
  });
}

export function areaEditor(study,save) {
  const areas=structuredClone(study.areas);
  modal('Edit attention areas',`<p>Drag across the image to mark up to eight regions. Use large, distinct areas for webcam estimates.</p>
    <div id="edit-box"><img draggable="false" src="${study.image}" alt="Study image"><div id="shapes"></div></div>
    <div id="area-names"></div><p class="form-error" role="alert"></p><button class="primary stretch" id="save-areas">Save areas</button>`,true);
  const box=$('#edit-box');
  const draw=(list=areas)=>$('#shapes').innerHTML=list.map((a,i)=>`<span style="left:${a.x*100}%;top:${a.y*100}%;width:${a.w*100}%;height:${a.h*100}%">${i+1}</span>`).join('');
  function fields() {
    draw();
    $('#area-names').innerHTML=areas.map((a,i)=>`<div class="row">${i+1}<input aria-label="Area ${i+1}" value="${esc(a.name)}" maxlength="35"><button class="quiet square" aria-label="Remove area ${i+1}">${icon('trash')}</button></div>`).join('');
    $$('#area-names input').forEach((el,i)=>el.oninput=()=>areas[i].name=el.value);
    $$('#area-names button').forEach((el,i)=>el.onclick=()=>{areas.splice(i,1);fields();});
  }
  fields();
  let start=null;
  function coord(e) {
    const r=box.getBoundingClientRect();
    return ['x','y'].map((k,i)=>Math.min(1,Math.max(0,((i?e.clientY:e.clientX)-r[k])/(i?r.height:r.width))));
  }
  function rect(e) {
    const [x,y]=coord(e);
    return {x:Math.min(start[0],x),y:Math.min(start[1],y),w:Math.abs(start[0]-x),h:Math.abs(start[1]-y),name:'Area '+(areas.length+1)};
  }
  box.onpointerdown=e=>{
    if(areas.length===8 || !e.isPrimary) return;
    box.setPointerCapture(e.pointerId); start=coord(e);
  };
  box.onpointermove=e=>{ if(start && e.isPrimary) draw([...areas,rect(e)]); };
  box.onpointercancel=()=>{start=null;draw();};
  box.onpointerup=e=>{
    if(!start || !e.isPrimary) return;
    const a=rect(e); start=null;
    if(a.w>=.025 && a.h>=.025) areas.push(a);
    fields();
  };
  $('#save-areas').onclick=async()=>{
    try {
      if(areas.some(a=>!a.name.trim())) throw new Error('Name each area.');
      await save(areas);
      dialog.close();
    }catch(e){alertForm(e);}
  };
}
