import { $, $$, main, dialog, icon, logo } from './ui.js';

$('.brand').innerHTML=logo;
$('#repo').innerHTML=icon('github',18)+'GitHub';

// Only known demos are routable. Never use a study or participant ID from a URL.
let controller;
async function render() {
  controller?.abort();
  controller=new AbortController();
  const {signal}=controller;
  if(dialog.open)dialog.close();
  const page=location.hash==='#report/demo'?'report':location.hash==='#game'?'game':'playground';
  document.body.dataset.page=page;
  document.title='Gaze playground · OpenGaze';
  for(const a of $$('nav a')){
    if(a.hash===(page==='report'?'#report/demo':'#'+page))a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('#content').classList.toggle('landing',page==='playground');
  $('#preview-grid').hidden=page!=='playground';
  main.className=page==='report'?'shell':'';
  main.innerHTML='<p class="loading">Loading…</p>';
  window.scrollTo(0,0);
  try {
    if(page==='report'){
      const {report}=await import('./report.js');
      if(!signal.aborted)await report('demo',signal,{hosted:true});
    }else if(page==='game'){
      const {game}=await import('./game.js');
      if(!signal.aborted)game(signal);
    }else{
      const {session}=await import('./session.js');
      if(!signal.aborted)await session(null,signal);
    }
  } catch(error) {
    if(signal.aborted)return;
    console.error(error);
    main.innerHTML='<p class="loading" role="alert">This demo could not load. Reload the page to try again.</p>';
  }
}
window.addEventListener('hashchange',render);
window.addEventListener('pagehide',()=>controller.abort());
window.addEventListener('pageshow',event=>{if(event.persisted)render();});
render();
