import {$,main,dialog,icon,logo,esc} from './ui.js';
import {createStudy,studies} from './studies.js';
import {report} from './report.js';

let page;
async function render() {
  page?.abort();
  page=new AbortController();
  const {signal}=page;
  if(dialog.open) dialog.close();
  const [route,id]=location.hash.slice(1).split('/');
  const taking=route==='take', play=route==='playground', playing=route==='game';
  const header=$('#header');
  document.title='OpenGaze · Attention studies';
  header.hidden=taking;
  header.innerHTML=taking?'':`<div class="shell row">
    <a class="brand" href="#report/demo" aria-label="OpenGaze sample report">${logo}</a>
    <nav><a href="#studies" class="${!play&&!playing?'active':''}">${icon('studies',17)}Studies</a>
      <a href="#game" class="${playing?'active':''}">Midnight Detour</a>
      <a href="#playground" class="${play?'active':''}">${icon('target')}Playground</a>
    </nav>
    <div class="row tools">
    <a id="source" href="https://github.com/Dracoonghost/eye-tracking-feedback" target="_blank" rel="noopener noreferrer" aria-label="GitHub repository">${icon('github',20)} <span>GitHub</span>${icon('out',14)}</a>
    <button id="new" class="primary">${icon('plus')}New study</button>
    </div></div>`;
  if(!taking) $('#new').onclick=createStudy;
  main.innerHTML='<p class="loading">Loading…</p>';
  main.className='shell';
  window.scrollTo(0,0);
  try {
    if(route==='studies') return studies();
    if(playing) {
      const {game}=await import('./game.js');
      if(!signal.aborted)game(signal);
      return;
    }
    if(taking || play) {
      if(taking && !/^[a-zA-Z0-9_-]{32}$/.test(id)) throw new Error('Invalid study link.');
      const {session}=await import('./session.js');
      if(!signal.aborted) await session(play?null:id,signal);
    } else {
      if(id && id!=='demo' && !/^[a-zA-Z0-9_-]{32}$/.test(id))throw new Error('Invalid report link.');
      await report(id || 'demo',signal);
    }
  } catch(e) {
    if(signal.aborted)return;
    console.error(e);
    main.innerHTML=`<section class="center panel"><h1>Unable to open this page</h1><p>${esc(e.message)}</p><a href="#studies" class="button">Return to studies</a></section>`;
  }
}
window.addEventListener('hashchange',render);
window.addEventListener('pagehide',()=>page?.abort());
window.addEventListener('pageshow',e=>{if(e.persisted)render();});
render();
