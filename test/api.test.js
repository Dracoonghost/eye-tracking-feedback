import test from 'node:test';
import assert from 'node:assert/strict';
import {app} from '../server.js';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';

const jpeg=readFileSync(new URL('../public/alpine.jpg',import.meta.url)).toString('base64');
const draft={name:'A test',duration:5,image:'data:image/jpeg;base64,'+jpeg};
async function setup(t){
  const server=app().listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/api/studies';
  const send=(path,method='GET',data,token)=>fetch(url+path,{
    method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)
  });
  const result=await send('','POST',draft);
  assert.equal(result.status,201);
  const {id,owner}=await result.json();
  return {send,path:'/'+id,owner};
}
test('participants can submit but cannot fetch reports or change regions',async t=>{
  const {send,path,owner}=await setup(t);
  const view=await (await send(path)).json();
  assert.deepEqual(Object.keys(view),['duration','image']);
  const record={points:[],answer:'Mountains',video:'discard',email:'discard'};
  assert.equal((await send(path+'/sessions','POST',record)).status,201);
  assert.equal((await send(path+'/report')).status,403);
  assert.equal((await send(path+'/areas','PUT',{areas:[]},'wrong')).status,403);
  const report=await (await send(path+'/report','GET',undefined,owner)).json();
  assert.equal(report.sessions[0].answer,record.answer);
  assert.ok(!('video' in report.sessions[0]) && !('email' in report.sessions[0]));
  assert.ok(!('owner' in report));
});
test('server validates stimulus, duration, regions, bounds and timing',async t=>{
  const {send,path,owner}=await setup(t);
  assert.equal((await send('','POST',{...draft,duration:6})).status,400);
  assert.equal((await send('','POST',{...draft,image:'data:text/html,hello'})).status,400);
  const bad={areas:[{x:.7,y:.5,w:.5,h:.2,name:'out of bounds'}]};
  assert.equal((await send(path+'/areas','PUT',bad,owner)).status,400);
  for(const points of [[[.5,.5,5100]],[[.5,.5,11],[.5,.5,10]],[[.1,1.5,0]]]){
    assert.equal((await send(path+'/sessions','POST',{answer:'',points,error:.1})).status,400);
  }
});
test('only a creator key can delete a study',async t=>{
  const {send,path,owner}=await setup(t);
  assert.equal((await send(path,'DELETE',undefined,'wrong')).status,403);
  assert.equal((await send(path,'DELETE',undefined,owner)).status,200);
  assert.equal((await send(path)).status,404);
});
