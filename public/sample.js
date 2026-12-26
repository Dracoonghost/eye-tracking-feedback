// The demo is deterministic. Every visualization and export uses these same fictional sessions.
export async function sampleImage() {
  const photo=new Image();
  photo.src=new URL('./alpine.jpg',import.meta.url).href;
  await photo.decode();
  const canvas=document.createElement('canvas');
  canvas.width=1680; canvas.height=945;
  const c=canvas.getContext('2d');
  c.drawImage(photo,0,0,1680,945);
  const tint=c.createLinearGradient(0,0,0,320);
  tint.addColorStop(0,'#0f243963'); tint.addColorStop(1,'#0f243900');
  c.fillStyle=tint; c.fillRect(0,0,1680,320);
  c.fillStyle='white';
  c.fill(new Path2D('M91 105 120 56 130 73 111 105Z M120 105 146 62 172 105 152 105 146 94 140 105Z'));
  c.font='bold 43px Helvetica, Arial'; c.letterSpacing='-1.5px';
  c.fillText('Roam',185,100);
  c.letterSpacing='0px'; c.font='500 25px Helvetica, Arial';
  c.fillText('Destinations',613,93); c.fillText('Experiences',818,93); c.fillText('About',1020,93);
  c.lineWidth=2; c.strokeStyle='#ffffffda'; c.beginPath(); c.roundRect(1360,49,224,70,40); c.stroke();
  c.fillText('Plan a trip',1396,93); c.stroke(new Path2D('M1530 94l21-21m-19 0h19v19'));
  c.font='bold 138px "Helvetica Neue", Helvetica, Arial'; c.letterSpacing='-6px';
  c.fillText('Beyond the',91,422); c.fillText('ordinary.',91,559);
  c.fillStyle='white'; c.beginPath(); c.roundRect(101,642,323,86,50); c.fill();
  c.fillStyle='#192931'; c.letterSpacing='0px'; c.font='bold 27px Helvetica, Arial';
  c.fillText('Explore trips',148,694); c.lineWidth=3; c.strokeStyle=c.fillStyle;
  c.stroke(new Path2D('M342 685h32m-12-12 12 12-12 12'));
  c.fillStyle='white'; c.font='500 21px Helvetica, Arial'; c.fillText('01',102,874);
  c.fillRect(145,865,58,3); c.fillStyle='#ffffff66'; c.fillRect(203,865,112,3); c.fillText('03',335,874);
  return canvas.toDataURL('image/jpeg',.94);
}

const answers=[
  'The hiker in the orange jacket and the mountains behind them.',
  '“Beyond the ordinary” stuck with me. It felt like an invitation to travel.',
  'A huge mountain range at sunrise.',
  'An adventure travel site with a button to explore trips.',
  'A person with a backpack overlooking a valley.',
  'The bold white text against the mountains.',
  'I remember the light on the peaks most.',
  'A hiking trip somewhere in the Alps.',
  'The orange jacket really stood out.',
  'It said something about going beyond the ordinary.',
  'There was a little mountain logo called Roam.',
  'A beautiful landscape and a link for planning trips.',
  'The person on the cliff at sunrise.',
  'A button to explore trips below the big headline.',
  'I mainly remember the mountain in the sunlight.',
  'It seemed like a site for finding adventures.',
  'A backpacker on top of a ridge.',
  'Travel, nature and a huge white headline.',
  'A hiker and some snow on the mountains.',
  'The contrast between the bright coat and the dark landscape.',
  'Beyond the ordinary. I think it was a tour company.',
  'A valley stretching into the distance.',
  'The white Explore trips button.',
  'Roam and a photo of someone looking at the view.'
];

export async function sample() {
  let seed=14;
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const offset=()=>rand()+rand()+rand()-1.5;
  const areas=[
    {name:'Headline',x:.04,y:.29,w:.46,h:.34},
    {name:'Hiker',x:.66,y:.36,w:.2,h:.51},
    {name:'Explore trips button',x:.042,y:.65,w:.24,h:.17},
    {name:'Navigation',x:.03,y:.02,w:.94,h:.14}
  ];
  const sessions=answers.map((answer,index)=>{
    const title=[.22+offset()*.14,.45+offset()*.16], hiker=[.77+offset()*.055,.5+offset()*.18];
    const button=[.156+offset()*.08,.725+offset()*.045];
    const nav=[rand()<.5?.11:.48+offset()*.24,.09+offset()*.04];
    const peak=[.87+offset()*.1,.29+offset()*.07];
    const stops=[title,hiker,[.31+offset()*.2,.46+offset()*.16],button,[.75+offset()*.1,.56+offset()*.22],index%3===0?peak:nav,index%2?title:hiker,index%3?button:title];
    if(index%2===0) stops.reverse();
    const points=[];
    for (let i=0;i<125;i++) {
      const step=i*stops.length/125, n=Math.floor(step);
      const from=stops[n], to=stops[Math.min(n+1,stops.length-1)];
      const pos=from.map((p,j)=>p+(to[j]-p)*Math.max(0,(step-n-.90)*10)+offset()*.018);
      points.push([...pos,i*40]);
    }
    return {id:'sample-'+index,answer,points,error:.052+rand()*.06};
  });
  return {id:'demo',name:'Roam landing page',image:await sampleImage(),duration:5,areas,sessions};
}
