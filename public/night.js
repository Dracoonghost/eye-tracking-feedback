import {blinkConfirmation} from './calibration.js';

// Each scene contrasts one of two preferences. Alternating sides avoids a
// consistent "left" answer. Only deliberate choices determine the ending.
export const scenes=[
  {
    time:'7:10 PM', question:'Your train leaves at dawn. Where do you start?',
    axis:'explore', positive:0,
    choices:[['ferry','Board the mystery ferry','the mystery ferry'],['cafe','Stay for coffee','a warm café']],
  },
  {
    time:'8:45 PM', question:'A band starts playing. Where do you listen?',
    axis:'company', positive:1,
    choices:[['cat','On a rooftop with a cat','the cat on the roof'],['dance','In the dancing crowd','the dance floor']],
  },
  {
    time:'10:30 PM', question:'A brass key fits two doors. Which one opens?',
    axis:'explore', positive:1,
    choices:[['books','An old bookshop','a shelf of old books'],['portal','A doorway in the cliffs','the door in the cliffs']],
  },
  {
    time:'12:20 AM', question:'Midnight noodles, on the house. Your seat?',
    axis:'company', positive:0,
    choices:[['table','Join the long table','the long table'],['bowl','A window all to myself','a quiet window seat']],
  },
  {
    time:'3:15 AM', question:'The tide leaves two gifts. Which one stays?',
    axis:'explore', positive:0,
    choices:[['map','A map that draws itself','a self-drawing map'],['shell','A shell that sings me to sleep','a singing shell']],
  },
  {
    time:'5:40 AM', question:'One wish before sunrise. Where does it go?',
    axis:'company', positive:1,
    choices:[['journal','Into my private notebook','a private wish'],['lanterns','Up with everyone’s lanterns','a sky full of lanterns']],
  }
];

const endings={
  navigator:{
    title:'The Night Navigator', art:'ferry',
    reading:'You like the thrill of a wrong turn, especially when nobody else has the map. Tonight you gave yourself room to follow a hunch all the way to the water.',
    dare:'Take a different route home. Find one thing worth coming back for.',
  },
  spark:{
    title:'The Festival Spark', art:'dance',
    reading:'You picked a little adventure and people to share it with. In this town you’re the one who hears music down a side street and gets the whole group to follow.',
    dare:'Invite a friend to pick a place neither of you has tried.',
  },
  keeper:{
    title:'The Lantern Keeper', art:'table',
    reading:'Tonight you made a strange town feel familiar. Give you a warm light and a few good voices and you’ll turn a five-minute stop into everyone’s favorite part of the trip.',
    dare:'Send someone a tiny memory of a night you spent together.',
  },
  moon:{
    title:'The Moonwatcher', art:'cat',
    reading:'You made a little room for quiet. Tonight’s best moments were the ones you could take at your own pace, long enough to notice what changed when the light shifted.',
    dare:'Spend five minutes by a window and give the view a movie title.',
  },
};

export function ending(answers) {
  if(answers.length!==scenes.length || !scenes.every((_,i)=>[0,1].includes(answers[i]))) {
    throw new Error('Choose one scene from each pair.');
  }
  const counts={explore:0,company:0};
  const details=scenes.map((scene,i)=>{
    const positive=answers[i]===scene.positive;
    if(positive)counts[scene.axis]++;
    return {axis:scene.axis,positive,detail:scene.choices[answers[i]][2]};
  });
  const explore=counts.explore>=2,company=counts.company>=2;
  const key=explore?(company?'spark':'navigator'):(company?'keeper':'moon');
  const traits=['explore','company'].map(axis=>{
    const high=counts[axis]>=2;
    const examples=details.filter(d=>d.axis===axis && d.positive===high);
    return {
      label:axis==='explore'?(high?'Adventure':'Comfort'):(high?'Company':'Solitude'),
      count:examples.length, examples:examples.map(x=>x.detail),
    };
  });
  return {key,...endings[key],traits};
}

// Only use a clear look inside one of the cards. Leave the seam between them
// unassigned, and let a player look at either picture before they blink.
export function targetAt([x,y],cards) {
  return cards.findIndex(r=>x>=r.left && x<=r.right && y>=r.top && y<=r.bottom);
}

// A new reader for every pair prevents one blink from choosing twice.
// Position estimates are used as controls only. The story never sees frames.
export function lookToChoose({profile,neutral,predict},locate) {
  const blink=blinkConfirmation([],{profile,neutral});
  let side=-1, since, ready=false, first;
  const find=input=>locate(predict(input));
  return (eyes,now)=>{
    const result=blink(eyes,now);
    if(result.input && ready && find(result.input)===side && find(result.after)===side){
      return {choice:side,first};
    }
    if(result.armed){
      const focus=find(result.focus);
      if(focus!==side){
        side=focus;
        since=now;
      }
      if(side>=0)first??=side;
      ready=side>=0 && now-since>=300;
    }else if(!result.ready){
      side=-1;
      ready=false;
    }
    return {first,highlight:ready?side:-1};
  };
}
