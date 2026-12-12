(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const model=TideModel, scene=TideScene.create($('coast'));
  const {min,max,round,floor,abs,cos,sqrt,PI}=Math;
  const mod=(x,n)=>(x%n+n)%n;
  const clamp=(x,a,b)=>max(a,min(b,x));
  const pad=n=>('0'+n).slice(-2);
  function time(minute){
    const m=mod(round(minute),1440);
    return pad(floor(m/60))+':'+pad(m%60);
  }
  function icon(btn,id){$(btn).querySelector('use').setAttribute('href','#'+id)}
  function tip(btn,s){$(btn).dataset.tip=s; $(btn).setAttribute('aria-label',s)}
  function slider(el,value,label){
    el.setAttribute('aria-valuenow',value);
    el.setAttribute('aria-valuetext',label);
  }
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  function read(key,a,b,d) {
    const params=new URLSearchParams(location.hash.slice(1));
    const n=Number(params.get(key));
    return params.has(key)&&Number.isFinite(n)&&n>=a&&n<=b?n:d;
  }
  let minute=round(read('t',0,1439,1122)), phase=read('p',0,1,.5);
  let seconds=read('s',0,1e6,0), playing=false, speed=0, audio=false, next, timer;
  let dirty=true, rendered='', extrema=[], lastPhase=-1;
  const multipliers=[1,3,6,12];
  // A tiny custom bitmap face. Each mask is one seven-pixel row.
  const shape=[
    [62,127,99,99,99,99,99,99,127,62],
    [12,28,60,44,12,12,12,12,63,63],
    [62,127,99,3,7,30,60,96,127,127],
    [126,127,3,3,30,31,3,3,127,126],
    [6,14,30,54,102,102,127,127,6,6],
    [127,127,96,96,126,127,3,99,127,62],
    [30,62,96,96,126,127,99,99,127,62],
    [127,127,3,6,6,12,12,24,24,24],
    [62,127,99,99,62,127,99,99,127,62],
    [62,127,99,99,127,63,3,3,62,60]
  ];
  function clock(str){
    const canvas=$('clock'),c=canvas.getContext('2d');
    canvas.width=38;canvas.height=10;
    c.fillStyle='#fff5d9';
    let x=0;
    for(const ch of str){
      if(ch===':'){
        c.fillRect(x,2,2,2);c.fillRect(x,6,2,2);x+=4;
      }else{
        shape[+ch].forEach((bits,y)=>{
          for(let j=0;j<7;j++)if(bits&(64>>j))c.fillRect(x+j,y,1,1);
        });
        x+=9;
      }
    }
    canvas.setAttribute('aria-label',str);
  }
  function moonIcon(canvas,angle){
    const c=canvas.getContext('2d'),r=canvas.width/2-1;
    c.clearRect(0,0,canvas.width,canvas.height);
    const side=angle>.5?-1:1;
    for(let y=-r;y<=r;y++){
      const w=round(sqrt(r*r-y*y));
      for(let x=-w;x<=w;x++){
        const lit=(x*side>cos(angle*2*PI)*w || abs(angle-.5)<.001);
        c.fillStyle=lit?'#ffdb94':x*x+y*y>(r-1)**2?'#979ab2':'#454967';
        if(lit&&((x+6)**2+(y-2)**2<14||(x-4)**2+(y+6)**2<8))c.fillStyle='#efb975';
        c.fillRect(x+r+1,y+r+1,1,1);
      }
    }
  }
  for(let k=0;k<8;k++){
    const button=document.createElement('button'),canvas=document.createElement('canvas');
    canvas.width=canvas.height=32;
    moonIcon(canvas,k/8);
    button.title=model.phaseName(k/8);button.setAttribute('aria-label',button.title);
    button.append(canvas);$('phases').append(button);
    button.onclick=()=>{setPhase(k/8);lunar(false);$('choose').focus({preventScroll:true})};
  }
  function show(text){
    clearTimeout(timer);
    $('toast').textContent=text;$('toast').classList.add('show');
    timer=setTimeout(()=>$('toast').classList.remove('show'),2750);
  }
  function play(on) {
    playing=on;
    icon('play',on?'pause':'start');
    tip('play',(on?'暂停':'播放时间')+' · 空格');
  }
  function setSpeed(index){
    speed=index%multipliers.length;
    $('speed').textContent=multipliers[speed]+'×';
    tip('speed','每秒 '+10*multipliers[speed]+' 分钟');
  }
  function setMinute(t) {
    const days=floor(t/1440);
    if(days)phase=mod(phase+days/model.PERIOD,1);
    minute=mod(t,1440);
    dirty=true;
  }
  function seek(t){play(false);setMinute(t)}
  function setPhase(n){play(false);phase=clamp(n,0,1);dirty=true}
  function reset(){seek(1122);setPhase(.5);setSpeed(0);seconds=0}
  function strength(){
    const k=cos(4*PI*phase);
    return k>.58?'大潮':k<-.58?'小潮':'中潮';
  }
  function daypart(hour) {
    return hour<5?'深夜':hour<6.5?'破晓':hour<9?'清晨':hour<11.5?'上午':hour<13.5?'正午':hour<17?'午后':hour<18.4?'黄昏':hour<19.6?'薄暮':hour<23?'入夜':'深夜';
  }
  // The horizontal scale is always the full simulated solar day.
  const graph=$('chart'),curve=$('curve'),ctx=curve.getContext('2d');
  let w,h,scale;
  function layout(){
    const size=scene.resize($('app').clientWidth,$('app').clientHeight);
    const d=size.r*2.28*$('app').clientHeight+'px';
    Object.assign($('moon').style,{width:d,height:d,left:size.x*100+'%',top:size.y*100+'%'});
    w=graph.clientWidth;h=graph.clientHeight;scale=min(3,devicePixelRatio||1);
    curve.width=round((w+22)*scale);curve.height=round(h*scale);
    ctx.setTransform(scale,0,0,scale,11*scale,0);
    $('ticks').replaceChildren();
    for(let i=0;i<=24;i+=w<270?6:4){
      const tick=document.createElement('span');
      tick.style.left=i/24*100+'%';
      tick.textContent=pad(i)+(w>485?':00':'');
      $('ticks').append(tick);
    }
    if(!$('lunar').hidden)lunar(true);
    rendered=''; dirty=true;
  }
  function graphPath(t) {
    const getY=v=>h-9-(h-18)*v/4;
    ctx.clearRect(-11,0,w+22,h);
    function line(x,y,toX,toY,col){
      ctx.strokeStyle=col;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(toX,toY);ctx.stroke();
    }
    function circle(x,y,r,fill,stroke){
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.stroke()}
    }
    ctx.setLineDash([3,5]);
    for(let i=0;i<=24;i+=w<270?6:4)line(i*w/24,6,i*w/24,h,'#c3d3ff30');
    for(let i=0;i<3;i++)line(0,getY(2*i),w,getY(2*i),'#c3d3ff20');
    ctx.setLineDash([]);
    const path=new Path2D();
    for(let i=0;i<=320;i++)path.lineTo(w*i/320,getY(model.height(24*i/320,phase)));
    ctx.strokeStyle='#88e5df';ctx.lineWidth=2.25;ctx.stroke(path);
    path.lineTo(w,h);path.lineTo(0,h);path.closePath();
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#5cd3dc60');g.addColorStop(1,'#53d2d904');
    ctx.fillStyle=g;ctx.fill(path);
    for(const e of extrema){
      if(e.hour>24)break;
      circle(w*e.hour/24,getY(e.height),3.2,'#0d2037','#98e9e4');
    }
    const x=w*t/1440,y=getY(model.height(t/60,phase));
    line(x,0,x,h,'#ffcf91dc');
    ctx.shadowColor='#ffbc55';ctx.shadowBlur=12*scale;
    circle(x,y,5.7,'#ffcd86','#fff2c4');ctx.shadowBlur=0;
  }
  const discoveries = [
    ['退潮之礁','潮位低于 0.60 m',(m,z)=>z<.6,'#8ce6dd'],
    ['初光','清晨 05:30 至 06:30',m=>m>=330&&m<=390,'#ffc68f'],
    ['弦月之夜','入夜后看上弦或下弦',m=>(m>=1176||m<300)&&[2,6].includes(round(phase*8)),'#d5c2fc'],
    ['满月之巅','满月时潮位超过 3.60 m',(m,z)=>z>3.6&&round(phase*8)===4,'#ffe5a6']
  ];
  const storeKey='tideglass-observations-1';
  let found=0;
  try{found=Number(localStorage.getItem(storeKey))&15}catch{}
  discoveries.forEach(([title,text,,color],i)=>{
    const node=document.createElement('div');
    node.className='stamp';
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=28;
    const c=canvas.getContext('2d');
    function box(x,y,w,h,v=color){c.fillStyle=v;c.fillRect(x,y,w,h)}
    for(let j=0;j<28;j+=4){box(1,j,26,3,color+'77');box(j,1,3,26,color+'77')}
    box(2,2,23,23,'#212540');
    if(!i){
      box(6,14,13,4);box(8,11,9,3);box(10,8,4,3);box(13,12,3,6,'#55849a');box(18,15,4,3);
    }else{
      for(let j=-6;j<=6;j++){
        const r=round(sqrt(36-j*j));
        box(13-r,(i===1?15:11)+j,i===2?r+1:2*r+1,1);
      }
      if(i===1){box(4,15,19,6,'#212540');box(12,5,2,2)}
      if(i===3){box(7,4,2,2);box(19,14,2,2)}
    }
    for(let j=0;j<3;j++)box(5+j*6,19+(j%2),5,1,'#77dbd5');
    box(10,22,7,1,'#75a9d4');
    const strong=document.createElement('strong'),span=document.createElement('span');
    strong.textContent=title;span.textContent=text;
    node.append(canvas,strong,span);
    $('stamps').append(node);
  });
  function checkStamps(t,z){
    discoveries.forEach(([name,,check],i)=>{
      const bit=1<<i;
      if(!(found&bit)&&check(t,z)){
        found|=bit;
        try{localStorage.setItem(storeKey,String(found))}catch{$('manual').querySelector('.storage').textContent='浏览器未允许存储，印章仅在本次观测中保留。'}
        show('获得印章 · '+name+'　'+found.toString(2).replaceAll('0','').length+' / 4');
      }
      const el=$('stamps').children[i];
      el.classList.toggle('found',!!(found&bit));
      el.querySelector('strong').textContent=(found&bit?'✓ ':'')+name;
    });
  }
  function paintPanel(t,z){
    const key=t+'|'+phase;
    if(rendered===key)return;
    rendered=key;
    if(phase!==lastPhase){
      lastPhase=phase; extrema=model.extrema(0,33,phase);
      const name=model.phaseName(phase),light=round(100*model.light(phase))+'%';
      slider($('moon'),round(100*phase),name+'，照亮 '+light);
      $('phaseName').textContent=name;
      $('strength').textContent=strength();moonIcon($('phaseDisk'),phase);
      $('phaseRange').value=round(phase*1000);$('illumination').textContent='照亮 '+light;
      $('phaseRange').setAttribute('aria-valuetext',name+'，照亮 '+light);
      $('moon').querySelector('span').textContent=$('moon').classList.contains('drag')?name+' · '+light:'左右拖动月亮';
      [...$('phases').children].forEach((b,i)=>b.setAttribute('aria-pressed',round(phase*8)%8===i));
    }
    clock(time(t));
    $('daypart').textContent=daypart(t/60);
    $('height').textContent=z.toFixed(2);
    const slope=model.slope(t/60,phase), slack=abs(slope)<.005;
    const trend=slack?'转潮':slope>0?'涨潮':'落潮';
    $('trend').className=slack?'slack':slope>0?'':'ebb';
    $('trend').querySelector('b').textContent=trend;
    next=extrema.find(e=>round(e.hour*60)>t);
    const nextM=round(next.hour*60);
    $('eventName').textContent=(nextM>=1440?'次日':'下次')+(next.high?'高潮':'低潮');
    $('eventTime').textContent=time(nextM);
    $('next').title='跳至 '+time(nextM)+' · '+next.height.toFixed(2)+' m';
    slider(graph,t,time(t)+'，'+z.toFixed(2)+' 米，'+trend);
    graphPath(t);
    checkStamps(t,z);
    TideSound.update({height:z/4,phase,hour:t/60});
  }
  function redraw(){
    const t=floor(minute),z=model.height(t/60,phase);
    scene.draw(t/60,phase,z,seconds);
    paintPanel(t,z); dirty=false;
  }
  let previous=0;
  function frame(ms){
    requestAnimationFrame(frame);
    if(document.hidden)return;
    const dt=previous?min((ms-previous)/1000,.25):0;
    if(previous&&dt<.039&&!dirty)return;
    previous=ms;
    if(playing)setMinute(minute+10*multipliers[speed]*dt);
    if(!still.matches)seconds+=dt;
    if(dirty||!still.matches)redraw();
  }

  function lunar(open){
    $('lunar').hidden=!open;$('choose').setAttribute('aria-expanded',open);
    if(open){
      const bottom=$('choose').getBoundingClientRect().bottom;
      $('lunar').style.top=min(bottom+12,innerHeight-$('lunar').offsetHeight-10)+'px';
    }
  }
  function focusPhase(){
    lunar(true);
    $('phases').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  function dismissLunar(){
    lunar(false);
    $('choose').focus({preventScroll:true});
  }
  $('choose').onclick=e=>{
    if(!e.detail&&$('lunar').hidden)focusPhase();
    else lunar($('lunar').hidden);
  };
  $('lunar').querySelector('button').onclick=dismissLunar;
  $('phaseRange').oninput=e=>setPhase(e.target.value/1000);
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#choose,#lunar'))lunar(false);
  });
  function drag(el,begin,move,end){
    let pointer=null;
    el.onpointerdown=e=>{
      if(e.button!==0||pointer!==null)return;
      pointer=e.pointerId;
      el.setPointerCapture(pointer);el.classList.add('drag');play(false);
      begin(e);
    };
    el.onpointermove=e=>{if(e.pointerId===pointer)move(e)};
    el.onlostpointercapture=e=>{
      if(e.pointerId===pointer){
        pointer=null;el.classList.remove('drag');end();
      }
    };
  }
  const moon=$('moon');
  let origin,start,moved;
  drag(moon,e=>{origin=e.clientX;start=phase;moved=false},e=>{
    const delta=e.clientX-origin;
    if(abs(delta)>3)moved=true;
    if(moved)setPhase(mod(start+delta/(innerWidth*.68),1));
  },()=>{
    moon.querySelector('span').textContent='左右拖动月亮';
    if(!moved)lunar(true);
  });
  function position(e){
    return clamp((e.clientX-graph.getBoundingClientRect().left)/w,0,1);
  }
  function scrub(e){seek(min(1439,round(1440*position(e))))}
  drag(graph,scrub,scrub,()=>{$('preview').hidden=true});
  graph.addEventListener('pointermove',e=>{
    const x=position(e),t=min(1439,round(1440*x));
    const preview=$('preview');
    preview.textContent=time(t)+' · '+model.height(t/60,phase).toFixed(2)+' m';
    preview.style.left=clamp(x*w,61,w-61)+'px';preview.hidden=false;
  });
  graph.onpointerleave=()=>{$('preview').hidden=true};
  $('play').onclick=()=>play(!playing);
  $('speed').onclick=()=>setSpeed(speed+1);
  $('restart').onclick=reset;
  $('next').onclick=()=>seek(round(next.hour*60));
  $('sound').onclick=async()=>{
    $('sound').disabled=true;
    try{
      if(audio){TideSound.disable();audio=false}
      else audio=await TideSound.enable();
    }catch{show('此浏览器暂时无法播放声音')}
    $('sound').disabled=false;
    $('sound').setAttribute('aria-pressed',audio);
    tip('sound',audio?'关闭海浪声':'开启海浪声');icon('sound',audio?'volume':'muted');
  };
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{show('此浏览器暂时无法全屏')}
  };
  document.onfullscreenchange=()=>{
    icon('full',document.fullscreenElement?'shrink':'expand');
    tip('full',document.fullscreenElement?'退出全屏':'全屏');
  };
  for(const dialog of document.querySelectorAll('dialog')){
    dialog.querySelector('button.dismiss').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{
      if(e.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
      }
    });
  }
  $('guide').onclick=()=>{play(false);lunar(false);$('manual').showModal()};
  function snapshot(){
    play(false);lunar(false);redraw();
    const t=floor(minute),z=model.height(t/60,phase);
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    const src=$('coast'), factor=clamp(round(2000/src.width),2,7);
    const w=src.width*factor,h=round(.735*src.height)*factor;
    const margin=round(w*.029),band=round(w*.097);
    canvas.width=w+margin*2; canvas.height=h+margin+band;
    c.fillStyle='#fff3da';c.fillRect(0,0,canvas.width,canvas.height);
    c.imageSmoothingEnabled=false;
    c.drawImage(src,0,0,src.width,h/factor,margin,margin,w,h);
    const y=margin+h+band*.51;
    c.fillStyle='#151937';c.textBaseline='middle';
    c.font='bold '+round(.031*w)+'px sans-serif';
    c.fillText('汐间',margin,y);
    c.font='bold '+round(.017*w)+'px monospace';
    c.fillText('T I D E G L A S S',margin+.081*w,y);
    c.textAlign='right';
    c.font=round(w*.021)+'px sans-serif';
    c.fillText('望潮湾    /    '+time(t)+'    /    '+model.phaseName(phase)+'    /    '+z.toFixed(2)+' m',w+margin,y);
    $('save').download='Tideglass-'+time(t).replace(':','')+'-'+model.phaseName(phase)+'.png';
    const save=$('save');
    save.removeAttribute('href');
    $('postcard').removeAttribute('src');
    canvas.toBlob(blob=>{
      if(!blob)return;
      save.href=$('postcard').src=URL.createObjectURL(blob);
    },'image/png');
    $('address').value='https://0221lele.github.io/tideglass/#t='+t+'&p='+phase.toFixed(8)+'&s='+seconds.toFixed(3);
    $('address').hidden=true;
    $('copy').lastChild.textContent='复制此刻链接';
    $('post').showModal();
  }
  $('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText($('address').value);
      $('copy').lastChild.textContent='链接已复制';
    }catch{
      $('address').hidden=false;$('address').focus();$('address').select();
      $('copy').lastChild.textContent='请手动复制下方链接';
    }
  };
  $('post').onclose=()=>{
    if($('postcard').src.startsWith('blob:'))URL.revokeObjectURL($('postcard').src);
  };
  $('camera').onclick=snapshot;
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'&&!$('lunar').hidden){dismissLunar();return}
    if(e.target.matches('input'))return;
    if(e.code==='Space'&&!e.target.closest('button')){
      e.preventDefault();if(!e.repeat)play(!playing);
    }
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      const sign=e.key==='ArrowRight'?1:-1;
      if(e.target===moon)setPhase(mod(round(phase*8)+sign,8)/8);
      else seek(minute+sign*(e.shiftKey?60:10));
    }
    if(e.target===moon&&e.key==='Enter')focusPhase();
    if(e.target===graph&&e.key==='Home')seek(0);
    if(e.target===graph&&e.key==='End')seek(1439);
    if(e.code==='KeyM'&&!e.repeat)$('sound').click();
    if(e.code==='KeyP'&&!e.repeat)snapshot();
  });
  document.addEventListener('visibilitychange',()=>{previous=0});
  window.addEventListener('hashchange',()=>{
    document.querySelector('dialog[open]')?.close();
    lunar(false);reset();
    seek(round(read('t',0,1439,1122)));
    setPhase(read('p',0,1,.5));
    seconds=read('s',0,1e6,0);
    redraw();
  });
  window.addEventListener('resize',layout);
  layout();redraw();requestAnimationFrame(frame);
})();
