import test from 'node:test';
import assert from 'node:assert/strict';
import {ending,scenes,lookToChoose,targetAt} from '../public/night.js';
import {poster} from '../public/night-art.js';

test('all 64 paths are playable and the four endings are equally reachable',()=>{
  const totals={};
  for(let n=0;n<64;n++){
    const path=scenes.map((_,i)=>(n>>i)&1);
    const story=ending(path);
    totals[story.key]=(totals[story.key]??0)+1;
    assert.deepEqual(ending(path),story);
    assert.equal(story.traits.length,2);
    for(const {count,examples} of story.traits){
      assert.ok(count===2 || count===3);
      assert.equal(examples.length,count);
      assert.ok(examples.every(x=>scenes.some((scene,i)=>scene.choices[path[i]][2]===x)));
    }
  }
  assert.deepEqual(totals,{spark:16,navigator:16,keeper:16,moon:16});
  assert.throws(()=>ending([]));
  assert.throws(()=>ending([0,1,0,2,0,0]));
});

test('each choice has a distinct, reproducible illustration',()=>{
  const art=scenes.flatMap(s=>s.choices.map(([key])=>poster(key)));
  assert.equal(new Set(art).size,12);
  for(const url of [...art,poster('cover')]){
    assert.ok(url.startsWith('data:image/svg+xml'));
    assert.doesNotMatch(decodeURIComponent(url),/undefined|NaN|<script|<image/);
  }
  assert.equal(art[0],poster('ferry'));
});

test('a glance needs a matching steady look and blink to choose',()=>{
  const cards=[{left:0,right:.45,top:.2,bottom:.85},{left:.55,right:1,top:.2,bottom:.85}];
  const locate=p=>targetAt(p,cards);
  const open=x=>({input:[x,.5,.01,.24,0,0,0,0],lids:[.24,.24]});
  const closed={input:null,lids:[.04,.04]};
  for(const [left,dip,right,expected] of [
    [.2,closed,.2,0],[.8,closed,.8,1],[.5,closed,.5,undefined],[.8,null,.8,undefined],
    [.2,closed,.8,undefined],[.2,open(.2),.2,undefined],[.2,{input:null,lids:[.24,.04]},.2,undefined]
  ]){
    const observe=lookToChoose({predict:f=>f},locate);
    const choices=[];
    for(let i=0;i<54;i++){
      const result=observe(i<29?open(left):i<32?dip:open(right),40*i);
      if(result.choice!==undefined)choices.push(result.choice);
    }
    assert.deepEqual(choices,expected===undefined?[]:[expected]);
  }
});
