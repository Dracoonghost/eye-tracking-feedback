// Original travel posters, drawn at 720 × 500. Each is a self-contained SVG
// so its gradients are isolated and the same art can be printed on a postcard.
const ink='#121631',dark='#22204b',berry='#713662',red='#ea6654',cream='#ffedbd',gold='#ffb854',aqua='#79e1d0';
const colors={
  ferry:['#302b77','#db6080','#ffbd67','#086187'],
  cafe:['#1f1f57','#80507b','#f8ad80','#594074'],
  cat:['#081940','#205e96','#95e3cd','#146e87'],
  dance:['#291952','#a43976','#ff8560','#9e3964'],
  books:['#151945','#434981','#f7b273','#365478'],
  portal:['#101339','#5949a1','#f9a5a7','#413278'],
  table:['#25153f','#914161','#ee795e','#823a6e'],
  bowl:['#0a1640','#275e90','#74cfc3','#166383'],
  map:['#12255a','#387687','#ffd38d','#1f5363'],
  shell:['#36216c','#b1539b','#ffb0a1','#774da3'],
  journal:['#493c81','#dd7475','#ffd09a','#725c9d'],
  lanterns:['#513887','#eb7c72','#ffcc83','#99375b'],
  cover:['#151344','#614293','#ff9982','#2c5982'],
};
const many=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const path=(d,fill,opacity=1)=>`<path fill="${fill}" opacity="${opacity}" d="${d}"/>`;
const line=(d,color,width=2,opacity=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${width}" opacity="${opacity}"/>`;
const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const disc=(x,y,r,fill,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
const place=(x,y,body,angle=0,scale=1)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${body}</g>`;
const glow=(x,y,r)=>disc(x,y,r,'url(#glow)');
const spark=(x,y,s)=>place(x,y,path('M0 -14Q1 -1 10 0Q1 1 0 14Q-1 1 -10 0Q-1 -1 0 -14',cream),0,s);
const moon=(x,y,r)=>glow(x,y,r*2.4)+disc(x,y,r,cream)+disc(x-r*.16,y-r*.11,r*.72,'#fff5d8',.45);
const bulb=(x,y,r)=>glow(x,y,r*3.5)+disc(x,y,r,gold)+disc(x-1,y-1,r*.6,cream);
const string=(y,tilt=0)=>line(`M0 ${y}q360 ${144+tilt/2} 720 ${tilt}`,ink,4)+many(13,i=>{
  const t=(i+.5)/13,x=t*720,h=y+288*t*(1-t)+t*tilt;
  return rect(x-2,h,4,13,ink)+bulb(x,h+17,7);
});
const lamp=(x,y,s)=>place(x,y,glow(0,0,86)+rect(-18,-34,36,68,berry,8)+rect(-24,-26,48,52,red,12)+
  rect(-18,-26,36,52,gold,10)+rect(-9,-26,18,52,cream,8)+line('M0 34V52',gold,4),0,s);
const tree=(x,y,s)=>place(x,y,rect(-4,-35,8,35,ink)+path('M0-186C-14-150-39-22-4-20C40-12 9-147 0-186',ink)+path('M0-185Q11-91 1-49Q26-50 0-185','#333058'),0,s);
const foliage=(x,y,a,s)=>place(x,y,line('M0 0Q20 -94 0 -186',ink,4)+many(7,i=>{
  const dy=-18-i*22;
  return place(8,dy,path('M0 0Q-8-36-60-40Q-43-4 0 0M0 0Q18-37 54-31Q37-4 0 0',i%2?ink:'#201e42'));
}),a,s);

export function poster(name) {
  let seed=1327;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const pick=list=>list[Math.floor(random()*list.length)];
  const [top,middle,horizon,water]=colors[name];
  const defs=`<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".66" stop-color="${middle}"/><stop offset="1" stop-color="${horizon}"/></linearGradient>
    <linearGradient id="sea" x2="0" y2="1"><stop stop-color="${water}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
    <linearGradient id="light" x2=".2" y2="1"><stop stop-color="${cream}"/><stop offset=".6" stop-color="${gold}"/><stop offset="1" stop-color="${red}"/></linearGradient>
    <radialGradient id="glow"><stop stop-color="#ffcf78" stop-opacity=".86"/><stop offset="1" stop-color="#ff8956" stop-opacity="0"/></radialGradient>
    <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".63" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>`;
  const sky=rect(0,0,720,337,'url(#sky)')+many(85,()=>disc(random()*720,random()*230,random()*1.8+.5,cream,.75))+
    many(7,()=>spark(random()*720,random()*174+18,.35+random()*.6))+
    many(11,()=>place(random()*750,135+random()*146,path('M-120 0Q-40-7 20 -9L150 0Z',horizon,.26),-3,random()+.3));
  const slopes=path('M-5 150L105 231 169 212 243 252 274 238 436 299 570 227 626 244 725 168V337H-5Z',middle,.74)+
    path('M0 222Q80 249 111 277L187 247 285 295 373 310 631 254 720 207V360H0Z',top,.68);
  function sea(sun){
    return rect(0,329,720,171,'url(#sea)')+many(86,()=>rect(random()*720,330+random()*170,random()*62+5,1+random()*3,pick([top,water,middle]),2))+
      many(37,i=>rect(sun+(random()-.68)*(50+i*4),331+i*4,random()*(17+i*1.3)+7,1.6+random()*2.5,pick([cream,gold,horizon]),2));
  }
  function village(x,y,s,count) {
    return place(x,y,many(count,i=>{
      const h=25+Math.floor(random()*65);
      return place(i*32,-h,rect(0,0,34,h,pick([dark,berry,top,ink]))+
        path('M-4 1 16 -15 38 1Z',ink)+many(Math.floor(h/18),k=>rect(6,k*16+6,6,9,pick([cream,gold,ink]))+rect(21,k*16+6,6,9,pick([ink,ink,red]))));
    }),0,s);
  }
  const hill=slopes+village(-10,331,.8,11)+village(490,331,.72,11);
  function crowd(count,y,s,raising,seats){
    return many(count,i=>place(seats?.[i]??720*(i+.3)/count,y+random()*54,
      (raising?line('M-12 62L-42 28 -54 -10 M17 64L44 17 54 -14',ink,13):'')+
      disc(0,0,22,gold)+disc(1,3,22,ink)+path('M-47 138Q-46 21-17 20L16 17Q51 25 48 138Z',pick([ink,dark,berry]))+
      (i%2?disc(-9,-17,10,ink):''),random()*16-8,s*(.85+random()*.3)));
  }
  const lanternSky=()=>many(30,()=>lamp(random()*720,random()*290,.12+random()*.45));
  const birds=(x,y)=>place(x,y,line('M-24 1Q-9 -4 0 6Q11 -8 29 -7 M34 18Q44 12 51 17Q63 5 73 10',ink,3));
  const counter=rect(0,370,720,130,ink)+path('M0 370H720V405L0 478Z',dark);
  const mug=(x,y,s)=>place(x,y,
    line('M61 12Q126 2 97 47Q86 59 60 59',gold,12)+path('M-70 0H70Q71 97 0 97T-70 0','url(#light)')+
    `<ellipse rx="70" ry="17" fill="${cream}"/><ellipse cy="4" rx="57" ry="11" fill="${berry}"/>`+
    line('M-10-29C26-69-48-69-6-131M16 -36Q38-61 17-77',cream,6,.72),0,s);

  let art=rect(0,0,720,500,ink)+sky;
  switch(name) {
    case 'cover':
    case 'ferry': {
      const title=name==='cover';
      const x=title?467:235;
      art+=moon(x,156,title?103:82)+slopes+village(-12,332,.86,11)+village(525,332,.72,10)+sea(x);
      // Lighthouse on the headland and a little island ferry.
      art+=path('M460 383L539 327 616 302 743 269V520H645L625 433Z',ink)+
        place(593,319,path('M-19 0 -10-133H11L24 0Z',cream)+path('M-15-49 -13-81H16L19-49Z',red)+
          rect(-20,-143,40,12,ink)+rect(-13,-173,26,30,gold)+path('M-22-173 0-196 22-173Z',ink)+
          path('M0-163L-330-216 -330-129Z',cream,.23)+bulb(0,-158,11)+rect(-5,-27,10,27,ink,4))+
        tree(676,315,.92)+tree(711,309,1.44)+birds(328,128);
      art+=place(title?300:268,368,
        path('M-162-11 147-11 111 22H-107L-145 10Z',ink)+path('M-156-8H144L130 4H-132Z',red)+
        rect(-105,-47,194,36,cream,4)+rect(-65,-78,121,32,gold,3)+
        rect(-72,-83,135,8,ink)+rect(-112,-53,210,7,ink)+rect(-49,-111,20,28,red)+
        rect(-49,-111,20,8,ink)+rect(28,-140,4,58,ink)+path('M32-140 67-134 32-125Z',gold)+
        many(8,i=>rect(-94+i*22,-41,14,19,i%3?ink:gold,3))+many(5,i=>rect(-56+i*22,-73,15,15,ink,2))+
        line('M-221 26H152 M-185 35H-70',cream,3),0,title?.77:1);
      art+=path('M0 300Q58 358 98 422T316 500H0Z',ink)+foliage(12,468,27,1.12)+foliage(118,515,41,.64)+foliage(650,504,-25,.8);
      break;
    }
    case 'cafe':
      art+=moon(476,130,62)+hill+sea(480)+counter+
        path('M0 0H720V36H0ZM0 0H56V380H0ZM657 0H720V380H657Z',ink)+
        many(10,i=>place(i*72,0,path('M0 0H72V77Q36 125 0 77Z',i%2?cream:red)))+
        line('M113 50V205',ink,5)+lamp(113,213,1.06)+tree(598,372,.94)+
        `<ellipse cx="320" cy="425" rx="140" ry="28" fill="${red}"/>`+mug(310,314,1.18)+
        foliage(80,485,-9,.73)+foliage(677,449,-23,1);
      break;
    case 'cat':
      art+=moon(398,140,94)+hill+sea(400)+village(0,420,1.45,5)+village(519,434,1.5,5)+
        path('M0 485 387 332 720 460V500H0Z',ink)+line('M23 481L392 338 720 464',aqua,5)+
        place(392,333,line('M-22 -8Q-86 13 -42 52T-19 110',ink,22)+
          path('M-51 7Q-49-97-27-108L-37-125 -41-180 -15-159Q3-165 16-159L43-181 38-122 23-105Q51-64 53 7Z',ink)+
          line('M-50-9Q-48-90-27-108M-37-122L-41-180 -15-159 M16-159L43-181 38-133',cream,3)+
          path('M-29-106L29-106 26-94H-31Z',red)+path('M-30-104Q-81-70-117-98L-105-80 -127-69Q-53-63-30-92',red))+
        rect(74,263,44,172,ink)+rect(68,255,57,15,ink)+line('M0 60Q128 165 243 86',ink,3);
      break;
    case 'dance':
      art+=moon(388,178,66)+hill+string(-40,93)+string(41,32)+
        place(367,287,disc(0,0,20,ink)+path('M-13 16Q-44 26-35 112H35Q31 15 13 16Z',ink)+
          line('M-21 43L-68 56 -86 18 M17 47L56 54 89-41',ink,13)+
          line('M-31 74L104 12',gold,10)+disc(-24,71,36,red)+disc(-9,60,14,ink))+
        many(48,()=>place(random()*720,64+random()*267,rect(0,0,5,12,pick([aqua,cream,gold,red])),random()*180))+
        crowd(15,356,.76,true)+crowd(9,404,1.38,true);
      break;
    case 'portal':
      art+=moon(360,179,85)+slopes+sea(360)+
        path('M0 0H217L178 102 262 233 226 380 0 472ZM720 0H534L493 157 531 263 481 409 720 426Z',dark)+
        path('M0 0H114L94 134 181 227 124 413 0 470ZM720 0H663L568 182 620 341 720 429Z',ink)+
        path('M0 441 179 380 340 347H425L720 418V500H0Z',ink)+
        path('M325 360L146 500H539L408 360Z',middle)+
        path('M260 371V185A100 100 0 0 1 460 185V371Z',dark)+
        path('M280 366V185A80 80 0 0 1 440 185V366Z','url(#light)')+
        glow(360,227,124)+spark(363,208,2.3)+spark(334,170,1)+spark(396,195,.8)+
        path('M280 363L340 325 399 343 440 310V365Z',red)+path('M279 364H443L503 500H233Z',cream,.38)+
        many(6,i=>rect(260-i*12,365+i*20,200+i*24,6,ink,2))+
        foliage(120,494,25,.95)+foliage(652,507,-19,1.23);
      break;
    case 'books':
      art+=moon(360,173,59)+hill+rect(0,330,720,170,ink)+
        rect(355,0,10,338,dark)+rect(0,244,720,10,dark);
      for(const x of [0,503]){
        art+=rect(x,0,217,500,ink)+many(5,k=>place(x,k*96,
          rect(0,82,217,12,berry)+many(9,i=>{
            const h=random()*36+39;
            return place(i*23+6,81-h,rect(0,0,19,h,pick([red,berry,middle,gold,water]),2)+
              rect(1,8,17,3,cream)+rect(1,h-10,17,2,ink),i===8?6:0);
          })));
      }
      art+=rect(0,0,720,38,ink)+rect(206,0,16,408,berry)+rect(498,0,16,408,berry)+
        line('M360 0V55',ink,6)+glow(360,90,149)+disc(360,94,22,cream)+path('M296 86L340 51H380L424 86Z',red)+
        counter+place(360,443,path('M-178-25H183L175 9H-169Z',red)+
          path('M0 0Q-69-49-163-36L-138-142Q-49-160 0-103Q66-163 135-141L166-36Q66-49 0 0',cream)+
          path('M0-103Q66-163 135-141L166-36Q68-49 0 0',gold)+
          many(6,i=>line(`M-126 ${-121+i*13}q57 -4 103 19M23 ${-102+i*13}q42 -23 100-19`,berry,3,.62))+
          path('M86 -145L106-148 111-80 101-92 89-78Z',red))+spark(441,286,1.35);
      break;
    case 'table':
      art+=hill+string(-34,9)+string(34,13)+many(5,i=>rect(i*154+49,0,4,155,ink)+lamp(i*154+51,164,i%2?.8:1.15))+
        crowd(8,244,1.04,false)+path('M0 331H720V500H0Z',berry)+path('M276 331H444L649 500H74Z',red)+
        many(3,i=>place(240+i*132,367+i%2*72,
          `<ellipse rx="52" ry="12" fill="${dark}"/>`+path('M-43-30H44Q37 8 0 8T-43-30Z',cream)+
          line('M20 -29L54-78 M28 -30L67-70',gold,4)+glow(0,-22,45)))+
        crowd(2,337,2.2,false,[40,689]);
      break;
    case 'bowl':
      art+=moon(463,127,63)+hill+sea(462)+rect(0,0,58,400,ink)+rect(662,0,58,400,ink)+
        rect(159,0,14,399,dark)+rect(547,0,14,399,dark)+rect(0,224,720,8,dark)+
        many(67,()=>line(`M${random()*720} ${random()*370}l-6 16`,aqua,2,.4))+counter+
        place(348,288,line('M-29 -34C-97-85 22-111-32-186 M32 -44Q0-85 29-110T38-158',cream,8,.69)+
          path('M-158 14H158Q142 169 0 169T-158 14','url(#light)')+
          `<ellipse rx="161" ry="45" cy="12" fill="${cream}"/><ellipse rx="142" ry="33" cy="17" fill="${red}"/>`+
          many(4,i=>line(`M-126 ${6+i*7}q28 -17 50 0t48 0t48 0t48 0t41 0`,gold,4))+
          disc(-70,7,32,cream)+disc(-71,7,16,gold)+
          line('M41 9L172-139 M57 9L203-117',ink,8)+line('M-133 77Q0 137 132 77',berry,12))+
        foliage(36,456,11,.85);
      break;
    case 'map':
      art+=moon(584,135,65)+hill+sea(583)+
        place(345,260,path('M-240-110L-80-185 80-134 238-186 235 131 82 184-80 132-240 186Z',cream)+
          path('M-80-185L80-134 82 184-80 132Z',gold,.58)+
          path('M-240 -108L-144-156 -112 -95 -176-77 -113 -36 -147 32 -240 72Z',water)+
          path('M50 70Q105 91 120 38L151 13 189 59 236 16V129L81 183Z',water)+
          line('M-184 96Q-178 12 -103 47T7 25Q69-43 3-51T-14-97Q18-123 125-71',red,6)+
          line('M109-86L143-54M142-88L108-51',ink,7)+
          many(3,i=>path(`M${-87+i*32} -4l24 -43 32 43Z`,i%2?berry:ink))+
          place(-190,110,disc(0,0,57,ink)+disc(0,0,49,gold)+disc(0,0,43,cream)+
            path('M0-38L11 0 0 39-11 0Z',red)+path('M-11 0H11L0 39Z',dark)+disc(0,0,5,ink),24),-8)+
        spark(447,177,1.5)+foliage(690,496,-34,.84);
      break;
    case 'shell':
      art+=moon(349,120,75)+hill+sea(345)+
        path('M0 392Q119 319 258 389T506 375Q611 345 724 331V500H0Z',berry)+
        path('M0 435Q110 369 201 425T433 437L720 374V500H0Z',dark)+
        glow(350,278,219)+place(353,352,many(11,i=>place(0,0,
          path('M0 12L-30 -157Q-32 -215 0 -218Q32-216 26-157Z',i%2?'#f69988':cream)+
          path('M0 7L0-208 21-177Z',red,.46),-62+12.4*i,1-.009*(i-5)**2))+
          path('M-58 17L-39-22H38L64 18Z',gold)+disc(0,-16,38,'#fff7e9')+glow(0,-16,85),-10)+
        many(23,()=>spark(118+random()*498,100+random()*339,.28+random()*.65));
      break;
    case 'journal':
      art+=moon(220,163,94)+hill+sea(221)+counter+
        place(352,295,rect(-142,-176,307,353,ink,13)+rect(-132,-172,287,335,red,10)+
          rect(-125,-176,266,325,cream,8)+rect(-117,-176,18,325,gold)+
          many(11,i=>line(`M-76 ${-116+i*20}h189`,berry,1.6,.35))+
          many(3,i=>line(`M-73 ${-120+i*20}q14 -18 22-1t28-2t30 1t24 -4t26 5`,dark,3))+
          path('M34 -13L131-25 135 99 43 112Z',gold)+spark(89,39,2)+
          place(95,44,rect(0,-168,15,212,ink,7)+rect(0,-130,15,7,gold)+path('M0 37H15L7 66Z',ink),26),-12)+
        mug(586,285,.79)+foliage(117,482,-15,1.4);
      break;
    case 'lanterns':
      art+=moon(341,267,75)+slopes+sea(340)+lanternSky()+lamp(202,146,1.56)+lamp(492,231,1.07)+lamp(591,79,.98)+
        crowd(12,371,.9,true)+crowd(7,415,1.47,false);
      break;
    default: throw new Error('Unknown poster');
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 500" width="720" height="500">${defs}${art}<rect width="100%" height="100%" opacity=".10" filter="url(#paper)"/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
