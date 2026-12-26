export const $ = (selector,root=document) => root.querySelector(selector);
export const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
export const main = $('main'), dialog = $('dialog');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const icons = {
  studies:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  play:'M6 4v16l14-8Z', pause:'M8 5v14m8-14v14',
  target:'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  plus:'M5 12h14M12 5v14', close:'m6 6 12 12M6 18 18 6',
  github:'M9 21v-3.5c-3.6 1.1-4.6-1.8-4.6-1.8-.6-1.3-1.4-1.6-1.4-1.6M15.3 21v-3.9c0-1.2-.4-1.9-1-2.3 3.1-.3 6.3-1.6 6.3-6.1 0-1.3-.5-2.4-1.3-3.2.2-.8.4-2-.1-3.3-1.3-.1-2.9.7-3.9 1.4a12 12 0 0 0-6.6 0C7.7 2.9 6.1 2.1 4.8 2.2c-.5 1.3-.3 2.5-.1 3.3a4.6 4.6 0 0 0-1.3 3.2c0 4.5 3.2 5.8 6.3 6.1-.4.3-.7.9-.7 2.7',
  arrow:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6 6-6-6 6-6',
  out:'M6 18 18 6M7 6h11v11', down:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6',
  people:'M15 21v-1.7A4.3 4.3 0 0 0 10.7 15H6.3A4.3 4.3 0 0 0 2 19.3V21M5 7.5a3.6 3.6 0 1 0 7.2 0 3.6 3.6 0 1 0-7.2 0M16 4a3.6 3.6 0 0 1 0 7m1 4c3 .3 5 2 5 5v1',
  time:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-5v5l3 2',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm-1 15 5-5 3 3 5-6 4 4M7 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  link:'M10 13a4.5 4.5 0 0 0 6.4 0l4-4a4.5 4.5 0 0 0-6.4-6.3L11.6 5M14 11a4.5 4.5 0 0 0-6.4 0l-4 4a4.5 4.5 0 0 0 6.4 6.3l2.4-2.3',
  flame:'M12 2c1 5-6 7-3 11 1-3 4-2 6-7 3 3 5 6 5 9a8 8 0 0 1-16 0C4 9 10 8 12 2Z',
  path:'M2 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0m14-10a3 3 0 1 0 6 0 3 3 0 1 0-6 0M8 17h10a2.5 2.5 0 0 0 0-5H6a2.5 2.5 0 0 1 0-5h10',
  full:'M4 9V4h5m6 0h5v5M4 15v5h5m11-5v5h-5', small:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  info:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-1v5m0-9v.5',
  eye:'M2 12S6 5 12 5s10 7 10 7-4 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  chat:'M5 4h14q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 2-2Z',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  camera:'M5 6h9q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2Zm11 4 6-4v12l-6-4',
  trash:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  edit:'m4 16 12-12a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L8 20l-5 1Zm10-10 4 4',
  check:'m4 13 5 5L20 6', bars:'M4 20V10m8 10V4m8 16v-7',
  refresh:'M21 11A9 9 0 1 0 19 18M21 5v6h-6', lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3',
};
export const icon = (id,size=18) => `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[id]}"/></svg>`;
export const logo = '<img src="./mark.svg" width="34" height="34" alt="">OpenGaze';
let noticeTime;
export function toast(message) {
  clearTimeout(noticeTime);
  const notice = $('#notice');
  notice.textContent = message;
  noticeTime = setTimeout(()=>notice.textContent='',3800);
}
export function modal(title,content,wide=false) {
  dialog.className=wide?'wide':'';
  dialog.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button aria-label="Close" class="quiet square" id="close">${icon('close',21)}</button></div>${content}`;
  $('#close').onclick=()=>dialog.close();
  dialog.showModal();
}
export function alertForm(error) {
  const message = $('.form-error',dialog);
  if (message) message.textContent=error.message;
  else toast(error.message);
}
export async function api(path, {method='GET',owner,data,signal}={}) {
  const headers={};
  if (owner) headers.Authorization='Bearer '+owner;
  if (data) headers['Content-Type']='application/json';
  const res=await fetch('/api/studies'+path,{method,headers,body:JSON.stringify(data),signal});
  const result=await res.json();
  if (!res.ok) throw new Error(result.message);
  return result;
}
export function library() {
  return JSON.parse(localStorage.getItem('opengaze.studies') || '[]');
}
export function saveLibrary(list) {
  localStorage.setItem('opengaze.studies',JSON.stringify(list));
}
export function download(name,blob){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
