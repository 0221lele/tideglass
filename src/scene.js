/* Tideglass • an original pixel diorama. Every coordinate is a logical pixel. */
(() => {
  'use strict';
  const {min,max,floor,ceil,round,sin,cos,sqrt,abs,PI,exp,pow} = Math;
  const TAU = PI*2;
  const clamp = t => min(1,max(0,t));
  const lerp = (a,b,t) => a+(b-a)*t;
  const mod = (x,w) => (x%w+w)%w;
  function random(seed) {
    return () => {
      seed = (Math.imul(1664525,seed)+1013904223)>>>0;
      return seed/4294967296;
    };
  }
  const color = hex => [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  const rgb = a => 'rgb('+a.map(round).join(',')+')';
  const blend = (a,b,k) => a.map((n,i)=>lerp(n,b[i],k));
  const mix = (a,b,k) => rgb(blend(a,b,clamp(k)));
  const CREAM = color('fff6cb'), INK = color('090e27'), ICE = color('baeaff');
  // Sky zenith, middle, horizon, glow, clouds (shade, body, light), distant ridge,
  // near ridge, sea far / near, foam, stone lit / mid / shade, grass, tower, lamp.
  const palettes = [
    [0, '090e29 182052 354d86 8acde1 202958 314379 53649a 26396a 182550 304f83 101837 7299c3 404a72 222a4b 10132d 28425a 94acd3 ffd080'],
    [4.5,'131437 302e69 646599 f1a58f 2c3264 505287 91679b 3f4673 242856 50548c 161b40 9d99cc 4f4770 2c2952 11132e 363158 a39ac8 ffd080'],
    [5.8,'453c84 b574a0 ffb68a ffe580 7d558d c97895 ffba8d 885683 503867 c68994 23265a ffc098 935172 483258 1a1a3a 685071 fbb8a2 ffc562'],
    [7.2,'506fb4 e394a0 ffd692 fff2c6 9176aa ed99a0 ffe4b6 a17aa1 625a88 d6939a 204473 ffe1a5 b16e79 564368 202342 907458 ffdeba ffd475'],
    [10,'287bb1 63bfce f5e7b0 fff3c1 939ecc f2d7c2 fff9da 7e9aba 4f7397 57a8c7 155283 b5f4e3 b38073 514c65 232444 8b9757 ffeec8 ffe1a0'],
    [14,'246cb4 59b4dd faebcb ffffdf 7f95c7 c7dcdf fffadf 81a0c1 486f9b 4aafca 173f80 a3f3ef a67467 4d4968 202040 809158 fff1cf ffe3a1'],
    [16.8,'464d9a a485bc ffd2a4 ffe995 816aa8 d78eb2 ffdaa1 95759f 604d88 d086a7 293d80 ffd6a3 b46e70 5c405d 271e40 9d7856 ffd2a7 ffda75'],
    [18,'3b327b ab619e ff9c79 ffd076 704184 c76185 ffa570 864e80 503066 b76b88 25235b ffbb86 99546b 512d55 23193d 89524c ffc997 ffc960'],
    [18.7,'17194d 634988 f28a86 ffbc78 523774 9c507e f68a84 714073 39295f 9a5281 1b2052 fea28a 714063 3c2854 181634 66404c f8ad8d ffc260'],
    [19.55,'101439 3a357c b06898 ff9472 352863 684182 b66793 503479 302461 61447e 151941 c982aa 513666 302450 13122f 463356 c78ca8 ffd080'],
    [21,'0c0f30 242664 685999 be86b9 27235a 453474 885695 3b336d 211e50 474483 13153b 9484cd 443767 292152 10112f 353456 b094c5 ffd080'],
    [24,'090e29 182052 354d86 8acde1 202958 314379 53649a 26396a 182550 304f83 101837 7299c3 404a72 222a4b 10132d 28425a 94acd3 ffd080']
  ].map(([h,s])=>[h,s.split(' ').map(color)]);
  function palette(hour) {
    let i=1;
    while (i<palettes.length-1 && palettes[i][0]<hour) i++;
    const [a,p]=palettes[i-1], [b,q]=palettes[i];
    return p.map((v,j)=>blend(v,q[j],clamp((hour-a)/(b-a))));
  }

  function create(canvas) {
    const main=canvas.getContext('2d',{alpha:false});
    let c=main, W,H,Y,L,unit,head,moonX,moonY,R,compact;
    let p,night,stars,sea,rocks,bay,sky,front,clouds,cache='',sx,sy;
    const layer=()=>{ const d=document.createElement('canvas');d.width=W;d.height=H;return d; };
    function resize(width,height) {
      const aspect=width/height;
      H=round(min(520,max(320,aspect<1?480:396,204/aspect)));
      W=round(H*aspect);
      if(W>1140){W=1140;H=round(W/aspect)}
      canvas.width=W; canvas.height=H;
      compact = aspect<1.08;
      Y=round(H*(compact?.49:.515));
      unit=min(1.4,H/396,W/(compact?308:495));
      L=round(W*(compact?.792:.805));
      head=Y-round(30*unit);
      moonX=round(W*(compact?(aspect>.63?.594:.645):.52));
      moonY=round(H*(compact?.253:.282));
      R=round(min(H*.078,W*.093));
      sky=layer();bay=layer();rocks=layer();front=layer();
      clouds=layer();
      const rng=random(113);
      stars=Array.from({length:floor(W*Y/460)},()=>[floor(rng()*W),floor(pow(rng(),1.25)*Y*.89),rng(),rng()*TAU]);
      sea=Array.from({length:floor(W*H/64)},()=>[rng(),rng(),rng(),rng()*TAU,rng()]);
      cache='';
      return {x:moonX/W,y:moonY/H,r:R/H};
    }
    function box(x,y,w,h,col) {
      if(w<=0||h<=0)return;
      c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h));
    }
    function dot(x,y,col){box(x,y,1,1,col)}
    function line(x,y,x2,y2,col,w=1) {
      const n=max(1,ceil(max(abs(x2-x),abs(y2-y))));
      for(let i=0;i<=n;i++) box(lerp(x,x2,i/n),lerp(y,y2,i/n),w,w,col);
    }
    function disk(x,y,r,col) {
      for(let dy=-r;dy<=r;dy++){
        const w=round(sqrt(r*r-dy*dy));
        box(x-w,y+dy,w*2+1,1,col);
      }
    }
    function glow(x,y,r,col,intensity) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      for(const k of [0,.15,.4,.7,1])g.addColorStop(k,'rgba('+col.join(',')+','+clamp(intensity*(1-k)**3)+')');
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    function blendSky(h) {
      c=sky.getContext('2d');
      const gradient=c.createLinearGradient(0,0,0,Y);
      gradient.addColorStop(0,rgb(p[0]));gradient.addColorStop(.47,rgb(p[1]));
      gradient.addColorStop(.84,rgb(p[2]));gradient.addColorStop(1,rgb(p[3]));
      box(0,0,W,Y+1,gradient);
      sx=W*(compact?.39:.377);
      sy=round(Y*(1.06-1.41*sin(PI*(h-5.95)/12.4)));
      if(h>5&&h<19.2) {
        glow(sx,sy,H*.46,p[3].map(round),.93);
        if(sy<Y+R) {
          disk(sx,sy,round(.65*R),'#fff5c0');
          glow(sx,sy,H*.16,[255,238,150],.7);
        }
      }
      // Hand-shaped banks of stepped clouds with scalloped rims and wind streaks.
      c=clouds.getContext('2d');c.clearRect(0,0,W,H);
      const rng=random(1729);
      function cluster(cx,base,w,h,opacity) {
        c.globalAlpha=opacity;
        const bumps=[];
        for(let i=0;i<27;i++){
          const dx=(rng()*2-1)*w, k=1-abs(dx/w);
          let r=(.05+rng()*.19)*w;
          bumps.push([dx,r,(.15+.85*rng())*h*k,.33+h*.08*rng()]);
        }
        for(let dx=-w;dx<w;dx++) {
          let top=0,under=0;
          for(const [x,r,a,b] of bumps){
            if(abs(dx-x)>r)continue;
            const f=sqrt(1-((dx-x)/r)**2);
            top=max(top,a*f);under=max(under,b*f);
          }
          if(top<.6)continue;
          const t=round(top+.65*sin(dx*.26)),u=round(under);
          const x=cx+dx;
          const k=.22+.6*(1-top/(h+1));
          box(x,base-t,1,t+u,mix(p[4],p[5],k));
          let rim=round(min(t+u,1+max(0,cos(dx*.24)+sin(dx*.07))*1.5));
          box(x,base+u-rim,1,rim,mix(p[5],p[6],.32+.45*rng()));
          if(top>4)box(x,base-t,1,1,mix(p[5],p[6],.2));
        }
        for(let i=0;i<30;i++){
          let x=cx+(rng()*2-1)*w*1.08, y=base+floor((rng()-.48)*h*.7);
          box(x,y,1+rng()*w*.4,1,mix(p[5],p[6],rng()*.75));
        }
        c.globalAlpha=1;
      }
      for(let i=0;i<19;i++) {
        let x=rng()*W,y=Y*(.42+.54*rng());
        if(abs(x-moonX)<R*1.55 && y<moonY+R)continue;
        cluster(x,y,round(9+36*rng()),2+rng()*6,.24+rng()*.32);
      }
      for(const [x,y,w,h,a] of [[0,.66,.20,.17,.86],[.125,.681,.18,.062,.9],[.29,.757,.15,.045,.65],[.96,.43,.21,.18,.64],[.76,.513,.102,.028,.52],[.95,.69,.34,.13,.83],[.59,.786,.17,.036,.77],[.12,.84,.27,.09,.76],[.93,.876,.245,.066,.7]]) {
        cluster(W*x,round(Y*y),ceil(W*w),h*Y,a);
      }
    }
    function moon(phase,t) {
      const x=moonX,y=moonY,r=R;
      const f=sin(PI*phase)**2, sun=cos(TAU*phase), orient=phase<=.5?1:-1;
      const warmth=clamp(1-abs(p[2][0]-244)/147);
      const lit=blend([223,245,255],[255,238,176],warmth);
      glow(x,y,r*4,lit.map(round),.37*f+.1);
      c.globalAlpha=.06+.065*f;
      disk(x,y,r+5,rgb(lit));
      disk(x,y,r+2,rgb(lit));
      c.globalAlpha=1;
      const shadow=blend(p[0],p[1],.64);
      const spots=[[-.49,-.48,.2],[-.37,-.32,.21],[-.15,-.42,.15],[-.52,-.02,.18],[-.72,.02,.12],[-.37,.19,.12],[.34,-.32,.24],[.6,-.15,.12],[.28,.48,.09],[.5,.38,.14],[.14,-.62,.09],[-.21,.63,.13]];
      const tones=[rgb(lit),mix(lit,[226,137,116],.18),mix(lit,[249,157,105],.29),mix(lit,CREAM,.55)];
      const dark=[rgb(shadow),mix(shadow,p[1],.16),mix(shadow,p[1],.22),mix(shadow,ICE,.26)];
      const rng=random(733);
      for(let j=-r;j<=r;j++) {
        const w=round(sqrt(r*r-j*j));
        for(let i=-w;i<=w;i++) {
          const X=i/r, Z=j/r, edge=X*X+Z*Z;
          const visible = orient*i > sun*w || f>.999;
          let k=edge>.92?3:0;
          if(k===0){
            for(const [a,b,sz] of spots)if((X-a)**2+(Z-b)**2<sz*sz*(.74+rng()*.55)){
              k=rng()<.74?1:2;break;
            }
            if(rng()<.042) k=1;
          }
          dot(x+i,y+j,visible?tones[k]:dark[k]);
        }
      }
      glow(x,y,r*1.95,lit.map(round),.3*f);
    }
    function atmosphere(t,phase,h) {
      c=main;
      c.drawImage(sky,0,0);
      for(const [x,y,k,o] of stars){
        const a=night*(.58+.35*sin(o+t*(1+k)))*min(1,(Y-y)/Y*1.9);
        if(a<.03) continue;
        c.globalAlpha=a;
        const col=k<.8?'#fff7e6':'#ffddb0';
        dot(x,y,col);
        if(k>.93){
          c.globalAlpha=a*.65;
          box(x-1,y,3,1,col);box(x,y-(k>.98?2:1),1,k>.98?5:3,col);
        }
      }
      const shooting=mod(t+6,18);
      if(night>.5 && shooting<1.4) {
        for(let i=0;i<38;i++){
          c.globalAlpha=(1-i/38)*night*sin(shooting/1.4*PI);
          dot(W*.46-84*shooting+i,Y*.07+41*shooting-i*.49,'#fff6df');
        }
      }
      c.globalAlpha=1;
      moon(phase,t);
      const drift=round(sin(t*.029)*W*.024);
      c.drawImage(clouds,drift,0);
      if(drift>0)c.drawImage(clouds,0,0,1,H,0,0,drift,H);
      if(drift<0)c.drawImage(clouds,W-1,0,1,H,W+drift,0,-drift,H);
      c.drawImage(bay,0,0);
    }
    function ridges() {
      c=bay.getContext('2d'); c.clearRect(0,0,W,H);
      const rng=random(1848);
      for(let i=0;i<4;i++){
        let a=0;
        for(let x=0;x<W;x++){
          const k=x/W,u=k<.52?k:1-k,off=i*18.45;
          a=a*.86+rng()-.53;
          const profile=max(0,(.46-u-i*.034)*.55 + .041*cos(k*26+off)+.02*cos(k*69+off)+.008*cos(k*151+off));
          let depth=round(Y*(profile*.63+.009-i*.019)+a);
          if(depth<0)continue;
          let tint=blend(p[7],p[8],i*.38);
          if(!i)tint=blend(tint,p[2],.37);
          box(x,Y-depth,1,depth+1,rgb(tint));
          if(i>=2 && rng()<.38){
            box(x,Y-depth-rng()*4,1,4,rgb(tint));
          }
          if(i===3 && rng()<.16) {
            const b=ceil(rng()*4);
            box(x,Y-b,round(rng()*5+1),b,rgb(tint));
            dot(x,Y-b,mix(tint,CREAM,night*.93));
          }
        }
      }
    }
    function waves(time,phase,level) {
      c=main;
      const depth=H-Y, f=sin(phase*PI)**2;
      let g=c.createLinearGradient(0,Y,0,Y+depth*.68);
      g.addColorStop(0,mix(p[9],p[3],.34));
      g.addColorStop(.135,rgb(p[9]));g.addColorStop(.52,rgb(p[10]));g.addColorStop(1,mix(p[10],INK,.85));
      box(0,Y,W,depth,g);
      box(0,Y,W,1,mix(p[11],p[2],.25));
      const colors=[p[10],p[9],p[11],p[2],p[7]].map(rgb);
      const glint=mix(ICE,CREAM,clamp((p[3][0]-160)/80));
      const center=moonX+cos(TAU*phase)*R*.36*(phase<.5?1:-1)*(1-f);
      glow(center,Y,H*.23,CREAM,.42*f);
      for(const [a,b,d,o,k] of sea) {
        let u=mod(a+.003*(.45+level)*time,1);
        let v=u*u;
        let y=Y+floor(v*depth*.62);
        let x=b*W+(2+v*8)*sin(o+time*.41);
        let w=1+floor((2+22*v)*d);
        let shimmer=.5+.5*cos(1.9*time+o);
        let shine=abs(center-x-w*.5)/(R*(.85+1.7*v));
        if(shine<1.4 && k<(.93-shine*.64)*(.2+.8*f)) {
          c.globalAlpha=clamp((.44+.54*shimmer)*(1-shine*.24)*(.8+.32*f));
          box(x,y,w+u*5,1,k<.31?glint:colors[2]);
        } else {
          c.globalAlpha=.18+shimmer*.45;
          box(x,y,w,1,k>.8?colors[2]:k>.74?colors[3]:k>.45?colors[1]:colors[0]);
        }
      }
      c.globalAlpha=1;
      const rng=random(9580);
      for(let i=0;i<120;i++){
        const d=rng(),a=rng(),b=rng();
        c.globalAlpha=(.33+.22*sin(time*2.4+b*TAU))*night;
        box(L+(a-.5)*d*38,Y+4+d*38,1+b*d*6,1,'#ffb067');
      }
      c.globalAlpha=1;
    }

    function pine(x,y,h,rng) {
      const trunk=mix(p[14],INK,.37), light=mix(p[15],p[14],.61);
      box(x,y-h,1,h,trunk);
      for(let j=0;j<h*.93;j++) {
        const k=j/h;
        const w=round((.76+.28*sin(5.5*TAU*k))*j*(.156+rng()*.12));
        const a=x-w+floor(rng()*2);
        box(a,y-h+j,w*2+1,1,trunk);
        if(j%3===2)box(a,y-h+j,w*.84,1,light);
      }
    }
    function cliff() {
      c=rocks.getContext('2d');c.clearRect(0,0,W,H);
      const rng=random(293);
      const far=mix(p[14],p[8],.42), sh=rgb(p[14]), dark=mix(p[14],INK,.46);
      const lit=rgb(p[12]), edge=rgb(p[15]), middle=rgb(p[13]);
      for(let i=0;i<52;i++){
        const x=L+(25+rng()*147)*unit;
        pine(x,head+7*unit,unit*(10+22*rng()+max(0,(x-L)*.15)),rng);
      }
      const edgeX=L-119*unit;
      let noise=0;
      for(let i=round(edgeX);i<W;i++){
        const k=(i-L)/unit;
        noise=(noise+rng()-.5)*.95;
        const y=round(head+unit*(2+.55*max(-k-22,0)-.13*max(k-39,0)+1.8*sin(k*.08)+noise));
        box(i,y,1,H*.82-y,sh);
        box(i,y,1,round(unit*10),far);
        box(i,y-1,1,round(unit*(2+rng()*3)),edge);
        if(rng()<.45)dot(i,y-1,lit);
      }
      function stone(x,y,w,h,a,b,d) {
        const cut=rng()*.47, lean=rng()*.87;
        for(let j=0;j<h;j++){
          const u=j/h, start=x-w*min(1,.5+u*1.4)+floor(1.3*rng());
          const end=x+w*min(1,cut+.33+u*.8);
          const crack=x-w*(-.16+u*lean)+cos(j*.35);
          box(start,y+j,end-start,1,d);
          box(start,y+j,crack-start,1,b);
          if(j<h*.15)box(start,y+j,(end-start)*(.38+rng()*.5),1,a);
          else if(j<h*.66)box(start,y+j,rng()*2,1,a);
        }
      }
      for(let j=0;j<5;j++){
        let x=L-(36+21*j)*unit;
        while(x<W+20){
          const w=(4+rng()*13)*unit;
          const y=head+unit*(7+j*11+rng()*7+sin(x*.18)*2);
          stone(x,y,w,(13+23*rng())*unit,j>=3?middle:lit,j>=3?sh:middle,rng()>.43?sh:dark);
          x+=w*(1+rng());
        }
      }
      // Keepers' cottages with tiled roofs and little panes of amber light.
      const light=mix(p[13],p[17],night);
      c.save();
      c.translate(L,head);c.scale(unit,unit);
      const red=mix([186,60,63],p[8],.42), rust=mix([250,88,54],p[5],night*.38);
      const wall=rgb(p[16]), shade=mix(p[16],p[8],.62);
      function home(x,y,w,h){
        box(x,y-h,w,h,shade); box(x,y-h,13,h,wall);
        box(x+w-8,y-h-10,4,8,far);box(x+w-9,y-h-10,6,1,dark);
        for(let i=0;i<=8;i++){
          box(x+6-i,y-h-8+i,w-10+2*i,1,i%3?red:rust);
          box(x+7-i,y-h-7+i,i*2,1,wall);
        }
        line(x-2,y-h,x+7,y-h-9,dark,2);
        line(x+7,y-h-8,x+16,y-h,dark,2);
        box(x+16,y-h,w-10,2,dark);
        box(x+5,y-8,4,8,sh);
        box(x+6,y-7,2,3,light);
        for(let i=x+18;i<x+w-2;i+=7){
          box(i,y-8,5,6,dark);box(i+1,y-7,3,4,light);box(i+2,y-7,1,4,red);
        }
        box(x+6,y-h-2,2,2,sh);
        box(x,y,w,2,sh);
      }
      home(33,1,20,9);home(12,2,27,12);
      for(let x=-44;x<15;x+=6) {
        let y=round(1+max(-x-17,0)*.44);
        box(x,y-5,1,6,sh); line(x,y-4,x+6,1+max(-x-23,0)*.44-4,sh);
      }
      // Tapered banded lighthouse, facing the warm side of the sky.
      for(let i=0;i<73;i++){
        const y=i-71, w=6+floor(i/13);
        const band=i>=15&&i<31||i>=48&&i<63;
        const paint=band?rust:wall;
        box(-w-1,y,w*2+2,1,sh);
        box(-w,y,2*w,1,band?red:shade);
        box(-w,y,w+1,1,paint);
        box(-w,y,2,1,band?'#ff9973':mix(p[16],CREAM,.56));
        box(round(w*.45),y,round(w*.49),1,band?middle:mix(p[13],p[16],.28));
        if(rng()<.36)box(1-w+rng()*w,y,2,1,band?red:shade);
      }
      for(const y of [-58,-39,-23]){
        box(-4,y,4,7,middle);box(-3,y+1,2,4,light);box(-5,y+6,6,1,sh);
      }
      box(-6,-9,6,11,sh);box(-5,-8,4,10,middle);box(-4,-7,2,3,light);
      box(-12,1,25,3,middle);box(-13,3,27,2,sh);
      box(-7,-87,15,15,sh);
      box(-6,-85,13,10,light);box(-4,-85,7,9,mix(p[16],CREAM,.83));
      for(let i=-6;i<=7;i+=4)box(i,-86,1,12,middle);
      box(-11,-73,23,3,dark);box(-9,-70,19,2,middle);
      box(-11,-78,23,1,sh);
      for(let i=-11;i<=11;i+=2)box(i,-78,1,5,sh);
      box(-10,-87,21,2,dark);
      for(let i=0;i<=7;i++){
        box(-i-1,-94+i,i*2+3,1,middle);
        box(-i,-94+i,i+2,1,rust);
      }
      box(0,-101,1,8,sh);box(-1,-96,3,3,dark);dot(0,-101,'#ffd2a0');
      c.restore();
      c=front.getContext('2d');c.clearRect(0,0,W,H);
      for(let i=0;i<2;i++){
        const size=i?.165:.274;
        for(let x=0;x<W*size;x++){
          const at=i?W-1-x:x,k=1-x/(W*size);
          const y=round(H*(.792-.168*k-(i?.005:.018)*sin(.09*x)))+rng()*3;
          box(at,y,1,H-y,dark);
          if(rng()>.4)continue;
          for(let j=0;j<4;j++){
            const h=(1+rng()*17)*k+2;
            const dx=rng()*h-h*.27;
            const stem=j%2?sh:dark;
            line(at,y+4,at+dx,y-h,stem);
            if(rng()<.26) {
              const col=rng()<.7?mix(p[6],p[15],.4):lit;
              box(at+dx,y-h,2,2,col); dot(at+dx+1,y-h,mix(p[16],CREAM,.2));
            }
          }
        }
      }
    }
    function lamp(t) {
      const x=L,y=head-round(81*unit), beam=cos(.32*t+.4);
      const end=x-W*.52*beam;
      const g=c.createLinearGradient(x,y,end+1,y);
      g.addColorStop(0,'rgba(255,238,172,0.46)');g.addColorStop(1,'rgba(255,202,158,0)');
      c.globalAlpha=night*.82;
      for(let i=0;i<abs(x-end);i++){
        const k=i/W;
        box(x+i*(beam<0?1:-1),y-2-k*44,1,4+k*96,g);
      }
      c.globalAlpha=1;
      glow(x,y,40*unit,[255,163,73],night*.85);
      glow(x,y,16*unit,[255,241,109],night);
      if(night>.2){
        box(x-3*unit,y-2*unit,6*unit,4*unit,'#fffacb');
        glow(x+27*unit,head-5,20*unit,[255,155,57],night*.38);
      }
    }
    function ship(t) {
      const x=round(W*.276+sin(.063*t)*.059*W),y=round(Y+H*.051+sin(1.3*t)*.85);
      const hull=rgb(p[14]), sail=mix(p[16],CREAM,.42);
      const w=round(11*unit);
      c.globalAlpha=.42;
      for(let i=1;i<w;i++)box(x-w*.7+sin(i+t)*3,y+3+i,w*1.35-i,1,hull);
      c.globalAlpha=1;
      box(x-w,y,w*2,2,hull);box(x-w+2,y+2,w*2-5,1,hull);
      box(x,y-w*2,1,w*2,hull);
      for(let i=0;i<w*1.63;i++){
        box(x+1,y-w*1.85+i,ceil(.45*i),1,sail);
        if(i>3)box(x-.53*i-1,y-w*1.85+i,.53*i,1,mix(p[16],p[5],.64));
      }
      box(x+1,y-w*2,4,1,'#e87963');
      dot(x+2,y-1,'#ffeab5');
      box(x-w-4,y+2,5,1,rgb(p[11]));
    }
    function draw(h,phase,height,t) {
      const key=round(h*30);
      if(key!==cache) {
        p=palette(h);night=clamp(max((h-16.1)/3,(8.4-h)/3));
        blendSky(h);ridges();cliff();cache=key;
      }
      atmosphere(t,phase,h);
      waves(t,phase,height/4);
      ship(t);
      const waterline=round(Y+(44-8*height)*unit+sin(t*1.54));
      const shore=L-128*unit;
      // Occlude the submerged portion of the promontory.
      c.drawImage(rocks,0,0,W,waterline,0,0,W,waterline);
      const rng=random(822);
      const foam=mix(p[11],ICE,.35);
      for(let x=round(shore);x<W;x+=3){
        const dy=round(1+(x-shore)*.057+cos(x*.26+t));
        if(dy>0)c.drawImage(rocks,x,waterline,3,dy,x,waterline,3,dy);
      }
      for(let i=0;i<86;i++){
        const x=shore+rng()*(W-shore);
        let y=waterline+floor((x-shore)*.057+rng()*3);
        let w=ceil(rng()*18);
        if(y>waterline+2)c.drawImage(rocks,round(x),waterline,w,y-waterline,round(x),waterline,w,y-waterline);
        c.globalAlpha=.39+.33*sin(i*3+t*1.7);
        box(x,y,w,1,foam);c.globalAlpha=1;
      }
      for(let i=0;i<12;i++){
        const x=W*(i<5?rng()*.22:.54+.22*rng()), y=round(Y+H*(.071+rng()*.074));
        const size=round((2+rng()*9-height*1.9)*unit);
        if(size<1)continue;
        for(let j=0;j<size;j++){
          let w=round(sqrt(size*size-j*j)*1.7);
          box(x-w,y-j,w*2,1,rgb(p[14]));
          box(x-w,y-j,w*.47,1,rgb(j===size-1?p[12]:p[13]));
        }
        c.globalAlpha=.56+.29*sin(i+t);
        box(x-size*1.85+sin(i+2*t)*2,y+1,size*3.6,1,foam);
        c.globalAlpha=1;
      }
      lamp(t);
      for(let i=0;i<5;i++){
        const x=round(mod(W*.34-i*9+t*3,W)), y=round(Y*(.75-.018*i)+sin(.45*t+i)*3);
        const a=round(sin(t*3+i*1.3)+.45);
        line(x-2,y-a,x,y,rgb(p[8]));line(x,y,x+2,y-a,rgb(p[8]));
      }
      c.drawImage(front,0,0);
      if(night>.2)for(let i=0;i<22;i++){
        const x=(i>9?W:0)+(i>9?-1:1)*W*.19*rng()+sin(i+.45*t)*7;
        const y=H*(.57+.15*rng())+sin(.72*t+i)*4;
        c.globalAlpha=night*(.46+.45*sin(1.6*t+i));
        dot(x,y,'#ffe59c');glow(x,y,5,[255,142,42],.54);
      }
      c.globalAlpha=1;
    }
    return {resize,draw};
  }
  window.TideScene={create};
})();
