import {$,main,icon,logo,esc,api} from './ui.js';
import {clamp,maxError,usable} from './analysis.js';
import {detector,eyeFrame,references,calibration,checks,fitLinear,fit,correctLocally,validationError,smooth,imagePoint} from './tracker.js';
import {eyesOpen,blinkProfile,blinkConfirmation,fixation,assistedFixation} from './calibration.js';

export async function session(id,signal,game=null) {
  const study=id?await api('/'+id,{signal}):null;
  const stimulus=new Image();
  if(study) {
    stimulus.src=study.image; stimulus.alt='Study visual';
    await stimulus.decode();
  }
  if(signal.aborted)return;
  const video=document.createElement('video');
  video.muted=true; video.playsInline=true; video.autoplay=true;
  let model,stream,frame,timeout,run=0,lastTime=-1;
  let phase='intro', width,height, error=null, points=[], estimate;

  let guide,baseline,neutral,bottomError,profile;

  function release() {
    guide=null; baseline=null; neutral=null; profile=null;
    ++run;
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track=>track.stop());
    video.srcObject=null;
    video.remove();
    stream=null;
    model?.close();
    model=null;
    estimate=null;
    lastTime=-1;
  }
  function leave() {
    release();
    document.body.classList.remove('no-scroll');
  }
  signal.addEventListener('abort',leave,{once:true});
  function later(fn,ms) {
    clearTimeout(timeout);
    timeout=setTimeout(fn,ms);
  }
  function overlay(content,cls='') {
    document.body.classList.add('no-scroll');
    main.innerHTML=`<div class="screen ${cls}">${content}<button id="exit" class="quiet square" aria-label="Exit session" title="Exit session (Esc)">${icon('close',22)}</button></div>`;
    $('#exit').onclick=()=>intro();
  }
  function intro(message='') {
    leave(); phase='intro';points=[];error=null;
    if(game)return game.exit(message);
    main.innerHTML=`
    ${study?`<div class="brand participant-brand">${logo}</div>`:''}
    <section class="panel center welcome">
      <div class="emblem">${icon(study?'eye':'target',29)}</div>
      <h1>${study?'A quick visual study':'Gaze playground'}</h1>
      <p>${study?`Look at one image for ${study.duration} seconds, then describe what you remember.`:'Calibrate your webcam and see a ring follow your estimated gaze across the screen.'}</p>
      <div class="instructions">
        <div>${icon('camera')}<div><b>Get ready</b><p>Use a laptop or desktop in even light. Keep your head still and your whole face in view.</p></div></div>
        <div>${icon('target')}<div><b>Hands-free calibration</b><p>Practice three natural blinks. Then blink once at each of the first five purple dots. For the rest, look until the ring fills or blink when prompted.</p></div></div>
        <div>${icon('lock')}<div><b>Your camera stays on this device</b><p>${study?'If you submit, the study owner receives estimated gaze positions, timing, accuracy and your written response. No audio or camera footage is saved.':'Camera frames are processed in this tab. No gaze points or video are saved.'}</p></div></div>
      </div>
      ${message?`<p role="alert" class="form-error">${esc(message)}</p>`:''}
      <button class="primary stretch" id="start-camera">${icon('camera')} Enable camera</button>
      ${study?'<button id="skip" class="text">Continue with recall only</button>':''}
    </section>`;
    $('#start-camera').onclick=begin;
    if(study) $('#skip').onclick=()=>{release();error=null;points=[];countdown();};
  }

  async function begin() {
    if(!navigator.mediaDevices?.getUserMedia)return intro('Camera access needs a supported browser on localhost or HTTPS.');
    phase='setup';
    const active=++run;
    overlay(`<section class="center panel">
      <h1>Position your face</h1>
      <div class="camera-preview"></div>
      <p id="status" role="status">Allow camera access to begin.</p>
      <p class="note">Blink practice starts automatically when both eyes are visible.</p>
    </section>`);
    $('.camera-preview').append(video);
    try {
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:60}}});
      if(active!==run) {media.getTracks().forEach(t=>t.stop());return;}
      stream=media;
      video.srcObject=stream;
      $('#status').textContent='Loading the eye tracker… The first visit may take a moment.';
      await video.play();
      if(active!==run)return;
      const instance=await detector();
      if(active!==run) {instance.close();return;}
      model=instance;
      stream.getVideoTracks()[0].onended=()=>{if(active===run)intro('Camera disconnected. Reconnect and try again.');};
      let visibleSince,previous;
      const status=$('#status');
      function preview(now) {
        if(phase!=='setup')return;
        const f=read(now);
        if(phase!=='setup')return;
        if(f!==undefined) {
          if(!f || now-previous>190)visibleSince=undefined;
          previous=now;
          if(f){
            visibleSince??=now;
            if(now-visibleSince>=1200)return practiceBlinks();
          }
          status.textContent=f?'Eyes detected. Hold still for blink practice.':'Center your face, move closer and keep both eyes open.';
        }
        frame=requestAnimationFrame(preview);
      }
      frame=requestAnimationFrame(preview);
    } catch(e) {
      if(active!==run)return;
      intro(e.name==='NotAllowedError'?'Camera permission was denied. Allow access in your browser to try again.':
        e.name==='NotFoundError'?'No webcam was found. Connect a camera to try again.':
        e.name==='NotReadableError'?'Close other apps using the camera and try again.':
        location.protocol==='https:'?'Could not load the eye tracker. Check your connection and reload this page.':
        'Could not start tracking. Check your camera and local model files, then try again.');
    }
  }

  function readEyes(now) {
    if(!model || video.readyState<2 || video.currentTime===lastTime)return undefined;
    lastTime=video.currentTime;
    try {
      return eyeFrame(model.detectForVideo(video,Math.round(now)).faceLandmarks[0],video.videoWidth/video.videoHeight);
    } catch {
      intro('Tracking stopped unexpectedly. Check your camera and try again.');
      return null;
    }
  }

  function read(now) {
    const observation=readEyes(now);
    if(!observation)return observation;
    return eyesOpen(observation.input,neutral)?observation.input:null;
  }

  function practiceBlinks() {
    phase='practice';
    width=innerWidth;height=innerHeight;
    // Keep the video element connected throughout calibration and exposure.
    // Browsers may suspend a detached video even when its stream remains live.
    document.body.append(video);
    video.play().catch(()=>{ if(phase==='practice')intro('Camera playback stopped. Please retry.'); });
    overlay(`<section class="panel center" id="blink-practice">
      <h1>Blink naturally three times</h1>
      <p>Look at the eye and pause briefly between blinks. This helps the tracker learn your blink for this session.</p>
      <span class="emblem">${icon('eye',32)}</span>
      <div id="blink-meter" aria-hidden="true"><i></i><i></i><i></i></div>
      <div role="status"><b id="blink-count">0 of 3</b><div class="note" id="blink-hint">Look at the eye</div></div>
    </section>`);
    const blink=blinkConfirmation([],{practice:true});
    const samples=[],start=performance.now();
    const meter=$('#blink-meter'),hint=$('#blink-hint');
    let lastBlink;
    function practice(now) {
      if(phase!=='practice')return;
      const eyes=readEyes(now);
      if(phase!=='practice')return;
      if(eyes!==undefined){
        const result=blink(eyes,now);
        const ready=Boolean(result.armed);
        $('#blink-practice').classList.toggle('ready',ready);
        if(result.sample){
          meter.children[samples.length].classList.add('filled');
          samples.push(result.sample);
          lastBlink=now;
          $('#blink-count').textContent=samples.length+' of 3';
        }
        const message=ready?'Blink now':!eyes?'Keep both eyes visible':'Keep looking at the eye';
        if(hint.textContent!==message)hint.textContent=message;
      }
      // Two readings suffice if the third is missed. Never block setup on
      // practice, and discard all samples once the thresholds are computed.
      if(samples.length===3 || (samples.length===2 && now-lastBlink>2500) || now-start>12000){
        profile=blinkProfile(samples);
        hint.textContent=samples.length>=2?'Blink learned · Follow the dots':'Using standard blink settings';
        return later(calibrate,850);
      }
      frame=requestAnimationFrame(practice);
    }
    frame=requestAnimationFrame(practice);
  }

  function calibrate() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    guide=null; baseline=null; neutral=null;
    runTargets(calibration);
  }

  function refineLowerRow() {
    cancelAnimationFrame(frame);
    // Use the rendered card centers, including the space taken by controls.
    const targets=[...document.querySelectorAll('.practice-grid span')].slice(6).map(card=>{
      const r=card.getBoundingClientRect();
      return [(r.left+r.width/2)/width,(r.top+r.height/2)/height];
    });
    runTargets(targets);
  }

  function runTargets(targets) {
    phase='calibration';
    const tuning=Boolean(baseline);
    const records=[],test=[];
    let predict;
    overlay(`<div id="dot" aria-hidden="true"><i></i></div>
      <div id="dot-hint" role="status"></div>
      <div class="cal-footer"><div id="cal-state"></div>
        <button id="restart" class="text" hidden>Restart calibration</button>
      </div>`,'calibration');
    const dot=$('#dot'), hint=$('#dot-hint'), status=$('#cal-state'), restart=$('#restart');
    restart.onclick=calibrate;
    function next(retry) {
      const centering=retry?.centering;
      const checking=records.length===targets.length;
      if(checking && !predict) {
        if(tuning) {
          // Start from the original fit on every retry. Never stack corrections.
          predict=correctLocally(baseline,records);
        } else {
          baseline=predict=fit(records);
        }
      }
      if(test.length===checks.length){
        error=validationError(test,predict,width,height);
        const bottom=test.filter(r=>r.target[1]>.7);
        bottomError=validationError(bottom,predict,width,height);
        estimate=smooth(predict);
        accuracy(predict);return;
      }

      const reference=!tuning && records.length<references.length;
      // Refresh the coarse guide as new training dots are confirmed. Freeze
      // it for all checks and lower-row retries so none can train themselves.
      if(!retry && !tuning && !reference && test.length===0)guide=fitLinear(records);
      const target=centering?[.5,.5]:checking?checks[test.length]:targets[records.length];
      const index=checking?test.length:reference||tuning?records.length:records.length-references.length;
      const total=checking?checks.length:reference?references.length:tuning?targets.length:targets.length-references.length;
      const title=checking?'Checking accuracy':reference?'Set reference points':tuning?'Refining the bottom row':'Calibrating';
      status.textContent=title+' · '+(index+1)+' of '+total;
      dot.style.left=target[0]*100+'%';
      dot.style.top=target[1]*100+'%';
      dot.style.setProperty('--angle','0deg');
      dot.classList.toggle('reference',reference);
      dot.classList.remove('ready');
      hint.style.left=clamp(target[0]*width,125,width-125)+'px';
      hint.style.top=target[1]*height+(target[1]>.68?-57:57)+'px';
      hint.textContent=centering?'Look here to retry this dot':reference?'Look at the dot':'';
      $('.cal-footer').classList.toggle('top',target[1]>.68);
      restart.hidden=true;

      let update;
      if(reference)update=blinkConfirmation(records,{profile});
      else if(centering)update=fixation(target,guide,neutral);
      else update=assistedFixation(target,guide,neutral,profile,retry?.centerInput);
      const start=performance.now();
      const started=retry?.started??start;
      let lastFrame=start;
      function accept(input) {
        // The return to center is a cue for a single retry. It never becomes
        // a training or validation sample, and the dot count stays the same.
        if(centering)return next({centerInput:input,started});
        (checking?test:records).push({input,target});
        if(!neutral)neutral=input;
        next();
      }
      function collect(now) {
        if(phase!=='calibration')return;
        const elapsed=now-start;
        if(centering && elapsed>5000)return next({started});
        if(elapsed>6500)restart.hidden=false;
        if(now-started>45000)return intro('Calibration paused. Check the lighting and camera position, then try again.');
        let f=readEyes(now);
        if(phase!=='calibration')return;
        // Allow time for the eyes to travel. Repeated video frames never count.
        if(f===undefined && now-lastFrame>190)f=null;
        if(elapsed>300 && f!==undefined) {
          lastFrame=now;
          const result=update(centering?f?.input:f,now,elapsed);
          if(result.input)return accept(result.input);
          if(result.recenter && !retry)return next({centering:true,started});
          dot.classList.toggle('ready',Boolean(result.ready));
          if(reference || result.ready){
            if(hint.textContent!==result.reason)hint.textContent=result.reason;
          } else {
            dot.style.setProperty('--angle',(result.progress||0)*360+'deg');
            const message=centering?'Look here to retry this dot':
              result.progress>0 || elapsed<1200 ? '' : result.reason || 'Hold your gaze on the dot';
            if(hint.textContent!==message)hint.textContent=message;
          }
        }
        frame=requestAnimationFrame(collect);
      }
      frame=requestAnimationFrame(collect);
    }
    next();
  }

  function accuracy(predict) {
    phase='result';
    const ok=error<=maxError;
    const autoPlay=ok && !study;
    const proceed=study?countdown:game?()=>startGame(predict):playground;
    overlay(`<section class="panel center">
      <span class="emblem">${icon(ok?'check':'target',28)}</span>
      <h1>${ok?'Calibration complete':'Let’s recalibrate'}</h1>
      <p>Average error on six new targets was <b>${(error*100).toFixed(1)}%</b> of the screen diagonal. The bottom row averaged <b>${(bottomError*100).toFixed(1)}%</b>. ${ok?'Use the estimate for broad regions.':'Aim for 16% or less. Keep your head still and follow each dot with your eyes.'}</p>
      <p class="note">${autoPlay?(game?'Your night starts in four seconds.':'The ring will appear in four seconds.'):ok?'Blink slowly to start the image countdown.':'Blink slowly to calibrate again.'}</p>
      <div class="stack">
        ${ok||(!study&&!game)?`<button id="continue" class="primary">${study?'View image':game?'Start the game':ok?'Try the ring':'Preview low-accuracy ring'} ${icon('arrow')}</button>`:''}
        ${game&&!ok?'<button id="manual" class="primary">Play without camera</button>':''}
        <button id="retry">Calibrate again</button>
        ${!ok&&study?'<button class="text" id="skip">Continue with recall only</button>':''}
      </div>
    </section>`);
    $('#retry').onclick=calibrate;
    if($('#manual'))$('#manual').onclick=()=>{leave();game.manual();};
    if($('#continue'))$('#continue').onclick=()=>{
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      proceed();
    };
    if($('#skip'))$('#skip').onclick=()=>{release();error=null;countdown();};
    if(autoPlay)return later(proceed,4000);
    // A spontaneous blink while reading results shouldn't start a study or retry.
    const blink=blinkConfirmation([],{deliberate:true});
    function listen() {
      if(phase!=='result')return;
      const now=performance.now();
      const eyes=readEyes(now);
      if(phase!=='result')return;
      if(eyes!==undefined && blink(eyes,now).input)return ok?proceed():calibrate();
      frame=requestAnimationFrame(listen);
    }
    frame=requestAnimationFrame(listen);
  }

  function startGame(predict) {
    phase='game';
    document.body.classList.remove('no-scroll');
    const observe=game.start({predict,profile,neutral});
    let last=performance.now();
    function tick(now) {
      const eyes=readEyes(now);
      if(phase!=='game' || signal.aborted)return;
      if(eyes!==undefined || now-last>190) {
        last=now;
        observe(eyes??null,now);
      }
      if(!signal.aborted)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  function playground() {
    phase='ring';
    overlay(`<div class="practice-grid">${Array.from({length:9},(_,i)=>`<span>${i+1}</span>`).join('')}</div>
      <div id="ring" hidden></div>
      <div class="live-status"><span id="ring-status"></span><button id="refine">Refine 7–9</button><button id="retry">Recalibrate</button><button id="done">Stop camera</button></div>`,'playground');
    $('#retry').onclick=calibrate;
    $('#refine').onclick=refineLowerRow;
    $('#done').onclick=()=>intro();
    const ring=$('#ring');
    function tick(now) {
      const f=read(now);
      if(phase!=='ring')return;
      if(f!==undefined){
        ring.hidden=!f;
        $('#ring-status').textContent=f?'Validation error '+(100*error).toFixed(1)+'%':'Eyes not visible';
        if(f){
          const [x,y]=estimate(f,now);
          ring.style.left=clamp(x)*100+'%';ring.style.top=clamp(y)*100+'%';
        }
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  function countdown() {
    phase='countdown'; width=innerWidth;height=innerHeight;
    overlay('<div id="countdown">3</div>','exposure');
    let n=3;
    function tick() {
      if(--n===0)return expose();
      $('#countdown').textContent=n;
      later(tick,800);
    }
    later(tick,800);
  }

  function expose() {
    phase='exposure';
    const screen=$('.screen');
    stimulus.style.width=Math.min(width,height*stimulus.naturalWidth/stimulus.naturalHeight)+'px';
    screen.replaceChildren(stimulus);
    points=[];
    const rect=stimulus.getBoundingClientRect();
    const start=performance.now(),duration=study.duration*1000;
    later(recall,duration);
    function record(now){
      if(phase!=='exposure')return;
      const ms=Math.round(now-start);
      if(ms>=duration)return recall();
      const f=read(now);
      if(phase!=='exposure')return;
      if(f && ms>=0 && ms-(points.at(-1)?.[2]??-100)>=16) {
        const point=imagePoint(estimate(f,now),rect,width,height);
        if(point)points.push([...point,ms]);
      }
      frame=requestAnimationFrame(record);
    }
    if(model)frame=requestAnimationFrame(record);
  }

  function recall() {
    if(phase!=='exposure')return;
    phase='answer';
    leave();
    const qualified=usable({points,error},study.duration);
    if(!qualified) {points=[];error=null;}
    main.innerHTML=`<form class="panel center" id="answer">
      <div class="emblem">${icon('chat',26)}</div>
      <h1>What do you remember about what you just saw?</h1>
      <p>Use your own words. Please leave out personal details.</p>
      <textarea aria-label="Recall response" placeholder="I remember…" maxlength="1200" ${qualified?'':'required'}></textarea>
      <p class="note">${qualified?'Your camera is off. Submit to share your estimated gaze and answer.':'Only your written answer will be shared. No usable gaze data was recorded.'}</p>
      <p class="form-error" role="alert"></p>
      <div class="stack"><button class="primary">Submit response</button><button class="text" type="button" id="discard">Discard response</button></div>
    </form>`;
    $('#discard').onclick=()=>intro();
    $('#answer').onsubmit=async e=>{
      e.preventDefault();
      const buttons=e.target.querySelectorAll('button');
      buttons.forEach(b=>b.disabled=true);
      try {
        await api('/'+id+'/sessions',{method:'POST',data:{points,error,answer:$('textarea').value.trim()},signal});
        if(signal.aborted)return;
        phase='done';points=[];
        try {
          localStorage.setItem('opengaze.latest',id+'/'+Date.now());
          localStorage.removeItem('opengaze.latest');
        } catch { /* The response is already saved even if site storage is disabled. */ }
        main.innerHTML=`<section class="panel center"><div class="emblem">${icon('check',28)}</div><h1>Thanks for taking part!</h1><p>Your response has been saved. You can close this tab.</p></section>`;
      } catch(e) {
        if(signal.aborted)return;
        $('.form-error').textContent=e.message;buttons.forEach(b=>b.disabled=false);
      }
    };
  }

  const running=()=>!['intro','answer','done'].includes(phase);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && running())intro();
  },{signal});
  window.addEventListener('resize',()=>{
    if(running() && phase!=='setup' && (width!==innerWidth || height!==innerHeight))intro('The window size changed. Restart to keep gaze positions aligned.');
  },{signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && running())intro('Session stopped when the tab was hidden. No response was saved.');
  },{signal});
  if(game)await begin();
  else intro();
}
