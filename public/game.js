import {$,$$,main,icon,esc,download} from './ui.js';
import {session} from './session.js';
import {scenes,ending,targetAt,lookToChoose} from './night.js';
import {poster} from './night-art.js';

const disclaimer='A story about tonight’s choices, just for fun. No psychological assessment.';
const title='<span>Midnight</span> <em>Detour</em>';

export function game(signal) {
  document.title='Midnight Detour · OpenGaze';
  document.body.classList.add('night-page');
  let camera,tracker,observe;
  let answers=[],looks=[],currentLook;
  let state,shown;
  function stopCamera(){
    camera?.abort();
    camera=tracker=observe=null;
  }
  signal.addEventListener('abort',()=>{
    stopCamera();
    document.body.classList.remove('night-page');
  },{once:true});

  function show(html){
    main.innerHTML=`<div class="night">${html}</div>`;
    window.scrollTo(0,0);
    $('.night h1').focus({preventScroll:true});
  }
  function intro(message=''){
    stopCamera();
    state='intro';
    answers=[];looks=[];
    show(`<section class="night-cover">
      <img class="night-landscape" src="${poster('cover')}" alt="A little ferry crossing the bay at sunset beneath a lighthouse">
      <div class="night-invite">
        <div class="night-label">✦ &nbsp; A solo visual game</div>
        <h1 tabindex="-1">${title}</h1>
        <p>You’ve got six choices and one night in a seaside town. Follow your instincts and find out who you are by sunrise.</p>
        <div class="night-actions">
          <button class="sun" id="play-click">Play now ${icon('arrow')}</button>
          <button id="play-eyes">${icon('eye')} Play with eyes</button>
        </div>
        <p class="night-tip">Click or tap to play instantly. With eyes, calibrate first, then look at a picture and blink to pick it. Video stays in your tab.</p>
        ${message?`<p class="night-alert" role="alert">${esc(message)}</p>`:''}
      </div>
    </section><p class="night-note">${disclaimer}</p>`);
    $('#play-click').onclick=()=>round();
    $('#play-eyes').onclick=()=>{
      state='calibration';
      camera=new AbortController();
      session(null,camera.signal,{
        exit:message=>{
          if(state==='round' && message)manual('Tracking stopped. Continue by clicking a picture.');
          else intro(message);
        },
        manual:()=>manual(),
        start:settings=>{
          tracker=settings;
          round();
          return (eyes,now)=>{
            // A short grace period prevents a look at the previous picture
            // from becoming the first look on the next pair.
            if(!observe || now-shown<550)return;
            const result=observe(eyes,now);
            currentLook=result.first;
            if(result.choice!==undefined)return choose(result.choice);
            for(const [i,button] of $$('.night-choice').entries()){
              button.classList.toggle('watching',i===result.highlight);
            }
            const hint=$('#night-hint');
            const text=!eyes?'Keep both eyes visible or click a picture':
              result.highlight>=0?'Blink once to pick the highlighted picture':'Look at a picture until it glows, then blink';
            if(hint.textContent!==text)hint.textContent=text;
          };
        },
      });
    };
  }

  function manual(message=''){
    stopCamera();
    round(message);
  }
  function choose(side){
    if(state!=='round')return;
    answers.push(side);
    looks.push(currentLook);
    if(answers.length===scenes.length)result();
    else round();
  }
  function undo(){
    answers.pop();
    looks.pop();
    round();
  }
  function round(message=''){
    state='round';
    currentLook=undefined;
    const index=answers.length;
    const scene=scenes[index];
    show(`<section class="night-round">
      <div class="night-meta">
        <button class="quiet" id="night-back">${icon('back',16)} ${index?'Back':'Exit'}</button>
        <div class="night-steps" aria-label="Scene ${index+1} of ${scenes.length}">${scenes.map((_,i)=>`<i class="${i===index?'now':i<index?'past':''}"></i>`).join('')}</div>
        <span>${index+1} / ${scenes.length}</span>
      </div>
      <div class="night-label">✦ &nbsp; ${scene.time} &nbsp; ✦</div>
      <h1 tabindex="-1">${scene.question}</h1>
      <div class="night-pair">${scene.choices.map(([name,label],i)=>`
        <button class="night-choice" data-side="${i}" aria-keyshortcuts="${i?'ArrowRight':'ArrowLeft'}">
          <img src="${poster(name)}" alt="">
          <span>${label}<span class="night-key" aria-hidden="true">${i?'→':'←'}</span></span>
        </button>`).join('')}</div>
      <div class="night-help">
        <span id="night-hint">${message || (tracker?'Look at a picture until it glows, then blink':'Pick a picture or use the ← and → keys')}</span>
        ${tracker?'<button class="quiet" id="night-stop">Stop camera</button>':''}
      </div>
    </section>`);
    $('#night-back').onclick=()=>index?undo():intro();
    const cards=$$('.night-choice');
    cards.forEach((card,i)=>card.onclick=()=>choose(i));
    if(tracker){
      $('#night-stop').onclick=()=>manual();
      observe=lookToChoose(tracker,([x,y])=>targetAt([x*innerWidth,y*innerHeight],cards.map(c=>c.getBoundingClientRect())));
    }
    shown=performance.now();
  }

  function result(){
    state='result';
    stopCamera();
    const summary=ending(answers);
    const observed=looks.filter(i=>i!==undefined).length;
    const matches=looks.filter((v,i)=>v===answers[i]).length;
    show(`<section class="night-result">
      <div class="night-print">
        <img src="${poster(summary.art)}" alt="">
        <div><span>Midnight Detour</span><span>✦ &nbsp; 6 / 6</span></div>
      </div>
      <div class="night-reading">
        <div class="night-label">Your sunrise postcard</div>
        <h1 tabindex="-1">${summary.title}</h1>
        <p>${summary.reading}</p>
        <div class="night-traits">${summary.traits.map(t=>`<div><b>${t.label} · ${t.count} of 3</b><p>You chose ${new Intl.ListFormat('en').format(t.examples)}.</p></div>`).join('')}</div>
        ${observed?`<p class="night-glance">${icon('eye',18)} Your first steady look matched your pick on ${matches} of ${observed} tracked rounds.</p>`:''}
        <p class="night-dare"><b>Tomorrow’s tiny quest</b> ${summary.dare}</p>
        <div class="night-actions">
          <button class="sun" id="save-night">${icon('download')} Save postcard</button>
          <button id="night-again">${icon('refresh')} Play again</button>
        </div>
        <p class="night-alert" role="status" id="night-status"></p>
      </div>
    </section><p class="night-note">${disclaimer} Your choices stay in this tab.</p>`);
    $('#night-again').onclick=()=>intro();
    $('#save-night').onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;
      try{
        const file=await postcard(summary,$('.night-print img'));
        if(button.isConnected && !signal.aborted)download('midnight-detour-'+summary.key+'.png',file);
      }catch(error){
        console.error('Postcard export failed',error);
        if(button.isConnected)$('#night-status').textContent='Could not save the postcard. Try a screenshot instead.';
      }finally{ button.disabled=false; }
    };
  }

  window.addEventListener('keydown',e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || state!=='round')return;
    if(e.key==='Escape')return intro();
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();
      choose(e.key==='ArrowLeft'?0:1);
    }
  },{signal});
  intro();
}

async function postcard(summary,image){
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1350;
  const c=canvas.getContext('2d');
  c.fillStyle='#13162f';c.fillRect(0,0,1080,1350);
  c.drawImage(image,0,0,1080,750);
  c.fillStyle='#ffce83';c.font='bold 26px Arial';
  c.fillText('MIDNIGHT  DETOUR     ✦     OPENGAZE',66,828);
  c.fillStyle='#fff4e2';c.font='italic 78px Georgia, serif';
  c.fillText(summary.title,62,942,960);
  c.font='36px Arial';
  let y=1029,row='';
  for(const word of summary.reading.split(' ')){
    if(c.measureText(row+word).width>946){
      c.fillText(row,66,y);
      row='';
      y+=51;
    }
    row+=word+' ';
  }
  c.fillText(row,66,y);
  c.font='bold 27px Arial';c.fillStyle='#ffce83';
  c.fillText(summary.traits.map(t=>t.label+'   '+t.count+'/3').join('       ✦       '),66,1284);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject()));
}
