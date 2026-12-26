import { icon, logo } from './ui.js';
import { session } from './session.js';

document.querySelector('.brand').innerHTML=logo;
document.querySelector('#repo').innerHTML=icon('github',18)+'GitHub';

// This entry point never reads study IDs or routes from links. A return
// through the browser's page cache always starts with the camera off.
let controller;
function openPlayground() {
  controller=new AbortController();
  session(null,controller.signal);
}
window.addEventListener('pagehide',()=>controller.abort());
window.addEventListener('pageshow',event=>{if(event.persisted)openPlayground();});
openPlayground();
