// ================= POLYBIUS (2026-11-11): CRT / vector-arcade texture =================
// texture: phosphor glow + scanlines + slow CRT band. Everything periodic in p (16 s loop).
const S={};
function scanlines(x,y,w,h,a=0.28){ctx.fillStyle=`rgba(0,0,0,${a})`;for(let yy=y;yy<y+h;yy+=4)ctx.fillRect(x,yy,w,2)}
function crtBand(x,y,w,h,p,k=2,a=0.18){const by=y+((p*k)%1)*(h+120)-120;const g=ctx.createLinearGradient(0,by,0,by+120);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle=g;ctx.fillRect(x,by,w,120);ctx.restore()}
function vecLine(x1,y1,x2,y2,col,lw=2,gl=8){ctx.save();ctx.globalCompositeOperation='lighter';ctx.shadowColor=col;ctx.shadowBlur=gl;ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.restore()}
function vecPoly(pts,col,lw=2,gl=10){ctx.save();ctx.globalCompositeOperation='lighter';ctx.shadowColor=col;ctx.shadowBlur=gl;ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.stroke();ctx.restore()}
// nested polygons rushing inward (depth phase periodic). n sides, k rings
function tunnel(cx,cy,R,p,f,n=6,rings=9,spin=1,hue=190){const ph=(p*4)%1;   // 4 rings per loop pass
  for(let i=rings;i>=0;i--){const d=((i+ph)%rings)/rings;const r=R*Math.pow(d,1.8)+6;const a=TAU*spin*p+ i*0.07;const col=`hsla(${hue+ i*9},100%,${55+30*d}%,${0.25+0.75*d})`;
    const pts=[];for(let j=0;j<n;j++){const t=a+TAU*j/n;pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}vecPoly(pts,col,1.5+2.5*d,14*d)}
  glow(ctx,cx,cy,R*0.9,'90,200,255',0.18+0.08*cyc(p,8))}
// an arcade cabinet (front view) at x,y with width w (height = 2.1w). screen drawer gets (sx,sy,sw,sh)
function cabinet(x,y,w,body,screen,opt={}){const h=w*2.1;ctx.fillStyle=body;rr(ctx,x,y,w,h,w*0.03);ctx.fill();
  ctx.fillStyle=opt.marq||'#22202c';ctx.fillRect(x+w*0.05,y+w*0.06,w*0.9,w*0.22);
  if(opt.marqGlow)glow(ctx,x+w/2,y+w*0.17,w*0.7,opt.marqGlow,opt.marqA??0.35);
  const sx=x+w*0.1,sy=y+w*0.36,sw=w*0.8,sh=w*0.62;ctx.fillStyle='#07070b';rr(ctx,sx-6,sy-6,sw+12,sh+12,8);ctx.fill();
  ctx.save();ctx.beginPath();ctx.rect(sx,sy,sw,sh);ctx.clip();if(screen)screen(sx,sy,sw,sh);scanlines(sx,sy,sw,sh,0.22);ctx.restore();
  ctx.fillStyle=opt.panel||'#2b2936';ctx.fillRect(x+w*0.05,y+w*1.06,w*0.9,w*0.16);
  ctx.fillStyle='#15141b';ctx.fillRect(x+w*0.1,y+w*1.3,w*0.8,w*0.7);ctx.fillStyle=opt.coin||'#3a3848';ctx.fillRect(x+w*0.38,y+w*1.45,w*0.24,w*0.3);
  if(opt.coinLight)glow(ctx,x+w*0.5,y+w*1.6,w*0.25,'255,120,60',opt.coinLight)}

// ---------- hook: dolly down a dark arcade toward the black cabinet ----------
const FOC=620;
S.hook=(p,f)=>{const k=ease(p);const cam=k*6.6;const FL=Math.abs(f-240)<4;
  let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0912');g.addColorStop(.55,'#141226');g.addColorStop(1,'#07060b');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const pr=(xw,yw,z)=>[640+xw/z,360+yw/z,1/z];
  // floor grid (perspective)
  ctx.strokeStyle='rgba(140,120,220,.2)';ctx.lineWidth=1;for(let i=0;i<22;i++){const z=0.8+((i*0.8-cam)%17.6+17.6)%17.6;const [,y]=pr(0,230,z);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
  for(let xw=-900;xw<=900;xw+=150){const [x1,y1]=pr(xw,230,0.9),[x2,y2]=pr(xw,230,40);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
  // cabinets along both walls, far to near
  const items=[];for(let i=0;i<12;i++){for(const side of [-1,1]){const z=1.0+i*1.25-cam+((i%2)*0.3);if(z>0.35)items.push({z,xw:side*600,i,side})}}
  items.push({z:9.2-cam,xw:0,black:true});items.sort((a,b)=>b.z-a.z);
  for(const it of items){const [x,y,s]=pr(it.xw,210,it.z);const w=420*s;ctx.globalAlpha=Math.min(1,(it.z-0.35)/0.45);const hue=[185,320,40,130,200][it.i%5|0];const fl=flick(f,17+(it.i|0)*3+(it.side||0),0.5);
    if(it.black){const bw=w*1.15;const bx=x-bw/2,by=y-bw*2.1;const br=0.6+0.4*cyc(p,6);
      glow(ctx,x,by+bw*0.7,bw*1.6,'80,200,255',0.25*br);cabinet(bx,by,bw,'#050508',(sx,sy,sw,sh)=>{ctx.fillStyle='#02030a';ctx.fillRect(sx,sy,sw,sh);tunnel(sx+sw/2,sy+sh/2,sw*0.55,p,f,6,8,1.5,190);
        if(FL){ctx.fillStyle='rgba(230,245,255,.9)';ctx.fillRect(sx,sy,sw,sh)}},{marq:'#0d0d14',coinLight:0.35*br});
      ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(bx,by,bw,bw*0.3)}
    else{const bx=x-w/2-(it.side<0?w*0.1:-w*0.1),by=y-w*2.1;ctx.save();ctx.transform(1,it.side*0.12,0,1,0,0);
      cabinet(bx,by-it.side*0.12*bx,w,'#1c1a28',(sx,sy,sw,sh)=>{ctx.fillStyle=`hsla(${hue},80%,${22*fl}%,1)`;ctx.fillRect(sx,sy,sw,sh);ctx.strokeStyle=`hsla(${hue},100%,70%,${0.8*fl})`;ctx.lineWidth=2;
        for(let j=0;j<4;j++){ctx.strokeRect(sx+sw*0.15+j*7,sy+sh*0.2+j*6+4*cyc(p,3,j*.2),sw*0.7-j*14,sh*0.6-j*12)}},{marqGlow:`${hue>200?'255,120,220':'120,220,255'}`,marqA:0.18*fl});ctx.restore()}ctx.globalAlpha=1}
  for(let i=0;i<14;i++){const z=0.8+((i*1.3-cam)%18.2+18.2)%18.2;const [x,y,s]=pr(0,-300,z);const a=Math.min(1,(z-0.35)/0.6)*0.9;ctx.fillStyle=`rgba(255,230,180,${a})`;ctx.beginPath();ctx.arc(x,y,Math.max(1.5,10*s),0,TAU);ctx.fill();glow(ctx,x,y,Math.max(10,120*s),'255,220,160',0.25*a)}
  // ceiling dark + far haze
  g=ctx.createLinearGradient(0,0,0,160);g.addColorStop(0,'rgba(5,4,10,.9)');g.addColorStop(1,'rgba(5,4,10,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,160);
  glow(ctx,640,360,420,'60,70,160',0.12);
  // white flash at the closest moment
  if(FL){ctx.fillStyle='rgba(220,240,255,.5)';ctx.fillRect(0,0,W,H)}
  dust(ctx,p,40,3,'150,170,255');scanlines(0,0,W,H,0.10);crtBand(0,0,W,H,p,1,0.08);grain(ctx,f,0.3);vignette(ctx,0.7)};

// ---------- ch1: close-up of the black screen ----------
S.ch1=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a0a12');g.addColorStop(1,'#15131f');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const z=1+0.05*ease(p);ctx.save();ctx.translate(640,330);ctx.scale(z,z);ctx.translate(-640,-330);
  // bezel + screen
  ctx.fillStyle='#0c0c12';rr(ctx,250,40,780,470,30);ctx.fill();ctx.fillStyle='#02030a';rr(ctx,290,70,700,410,22);ctx.fill();
  ctx.save();rr(ctx,290,70,700,410,22);ctx.clip();tunnel(640,275,300,p,f,6,10,1,190);
  // small darting shapes (enemies)
  for(let i=0;i<5;i++){const t=(p*2+i/5)%1;const r=14+t*230;const a=TAU*(i/5)+TAU*p*(i%2?1:-1);const x=640+r*Math.cos(a),y=275+r*Math.sin(a)*0.9;vecPoly([[x,y-8*t-3],[x+7*t+3,y+5*t+2],[x-7*t-3,y+5*t+2]],'hsla(330,100%,70%,.9)',1.5,10)}
  scanlines(290,70,700,410,0.3);crtBand(290,70,700,410,p,2,0.14);ctx.restore();
  const v=ctx.createRadialGradient(640,275,120,640,275,520);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=v;ctx.fillRect(290,70,700,410);
  glow(ctx,640,275,520,'80,190,255',0.16+0.06*cyc(p,8));
  // control panel
  ctx.fillStyle='#1b1a24';ctx.beginPath();ctx.moveTo(230,520);ctx.lineTo(1050,520);ctx.lineTo(1110,640);ctx.lineTo(170,640);ctx.fill();
  ctx.fillStyle='#26242f';ctx.fillRect(170,640,940,80);
  const jx=7*cyc(p,2),jy=4*cyc(p,3,.2);ctx.strokeStyle='#44424f';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(500,600);ctx.lineTo(500+jx*2,548+jy);ctx.stroke();ctx.fillStyle='#d8d4e0';ctx.beginPath();ctx.arc(500+jx*2,540+jy,22,0,TAU);ctx.fill();
  const pr=flick(f,29,0.4)<1?1:0;ctx.fillStyle=pr?'#ff6b6b':'#c21e1e';ctx.beginPath();ctx.ellipse(760,585,30,18,0,0,TAU);ctx.fill();glow(ctx,760,585,70,'255,70,70',0.25);
  // coins on the ledge + a rolling quarter
  for(let i=0;i<7;i++){ctx.fillStyle='#b9b3a4';ctx.fillRect(900+i*3,612-i*5,52,6);ctx.fillStyle='#8f8a7c';ctx.fillRect(900+i*3,616-i*5,52,2)}
  const qx=300+ease(p,1)*560,qa=TAU*4*p;ctx.save();ctx.translate(qx,628);ctx.rotate(qa);ctx.fillStyle='#cfc9b8';ctx.beginPath();ctx.ellipse(0,0,16,16,0,0,TAU);ctx.fill();ctx.strokeStyle='#8a8577';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9,0);ctx.lineTo(9,0);ctx.stroke();ctx.restore();
  // coin slot light
  const cl=0.5+0.5*(Math.floor(f/20)%2);ctx.fillStyle='#17161e';ctx.fillRect(610,660,60,44);ctx.fillStyle=`rgba(255,140,70,${cl})`;ctx.fillRect(632,668,16,28);glow(ctx,640,682,60,'255,130,60',0.35*cl);
  ctx.restore();dust(ctx,p,26,13,'120,200,255');grain(ctx,f,0.3);vignette(ctx,0.75)};

// ---------- ch1b: back lot, men in black (faceless), open back panel ----------
S.ch1b=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0d0f18');g.addColorStop(.6,'#1a1c2a');g.addColorStop(1,'#0b0b12');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // back wall of the arcade with a steel door and a small lamp
  ctx.fillStyle='#1f2130';ctx.fillRect(0,120,W,330);ctx.fillStyle='#2a2c3c';for(let y=130;y<450;y+=34){ctx.fillRect(0,y,W,2)}
  ctx.fillStyle='#141622';ctx.fillRect(1000,190,140,260);ctx.fillStyle='#8c7a4a';ctx.fillRect(1110,320,10,10);
  const la=flick(f,41,0.3);glow(ctx,1070,150,220,'255,200,130',0.35*la);ctx.fillStyle=`rgba(255,220,160,${0.9*la})`;ctx.fillRect(1058,138,24,10);
  // ground
  g=ctx.createLinearGradient(0,450,0,H);g.addColorStop(0,'#23232c');g.addColorStop(1,'#0e0e14');ctx.fillStyle=g;ctx.fillRect(0,450,W,270);
  // the black car, headlights sweeping
  const sw=0.28*cyc(p,1);
  ctx.save();ctx.translate(230,470);ctx.fillStyle='#0a0a0e';rr(ctx,-200,-80,400,90,22);ctx.fill();rr(ctx,-120,-140,230,80,26);ctx.fill();ctx.fillStyle='#050507';ctx.beginPath();ctx.arc(-120,14,30,0,TAU);ctx.arc(120,14,30,0,TAU);ctx.fill();
  ctx.fillStyle='#fff3d0';ctx.fillRect(170,-60,24,22);ctx.restore();
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.translate(420,420);ctx.rotate(sw);g=ctx.createLinearGradient(0,0,700,0);g.addColorStop(0,'rgba(255,240,200,.55)');g.addColorStop(1,'rgba(255,240,200,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(760,-170);ctx.lineTo(760,210);ctx.lineTo(0,14);ctx.fill();ctx.restore();
  // the cabinet from behind, back panel open, glowing boards inside
  ctx.fillStyle='#09090c';ctx.fillRect(720,250,150,330);ctx.fillStyle='#121218';ctx.fillRect(740,290,110,200);
  ctx.strokeStyle=`rgba(90,230,160,${0.6+0.3*cyc(p,4)})`;ctx.lineWidth=2;for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(750,310+i*30);ctx.lineTo(800+20*((i*7)%3),310+i*30);ctx.lineTo(800+20*((i*7)%3),324+i*30);ctx.lineTo(842,324+i*30);ctx.stroke()}
  glow(ctx,795,390,120,'90,230,160',0.25);
  // door panel swung open
  ctx.save();ctx.translate(870,250);ctx.transform(0.35,0.18,0,1,0,0);ctx.fillStyle='#0d0d11';ctx.fillRect(0,0,150,330);ctx.restore();
  // cable to a recorder box, LED blinking
  const sag=8*cyc(p,2);ctx.strokeStyle='#30303a';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(800,480);ctx.quadraticCurveTo(900,560+sag,980,560);ctx.stroke();
  ctx.fillStyle='#1a1a22';rr(ctx,980,535,90,50,6);ctx.fill();if(Math.floor(f/12)%2==0){ctx.fillStyle='#ff4a4a';ctx.beginPath();ctx.arc(1055,548,5,0,TAU);ctx.fill();glow(ctx,1055,548,40,'255,70,70',0.5)}
  // two tall faceless silhouettes
  for(const [x,hh] of [[560,0],[660,12]]){const sh=0.2+0.35*Math.max(0,Math.cos(sw*3));ctx.fillStyle=`rgba(0,0,0,${sh})`;ctx.beginPath();ctx.ellipse(x+90,585,120,16,0,0,TAU);ctx.fill();
    ctx.fillStyle='#050507';ctx.beginPath();ctx.ellipse(x,250+hh,22,28,0,0,TAU);ctx.fill();ctx.beginPath();ctx.moveTo(x-46,300+hh);ctx.lineTo(x+46,300+hh);ctx.lineTo(x+38,585);ctx.lineTo(x-38,585);ctx.fill();ctx.fillStyle='#0b0b10';ctx.fillRect(x-10,330+hh,20,250)}
  // fog layers
  ctx.save();ctx.globalAlpha=.5;for(let i=0;i<3;i++){const o=((p*(i+1)*1280)%1280);g=ctx.createLinearGradient(0,380+i*80,0,560+i*80);g.addColorStop(0,'rgba(170,180,210,0)');g.addColorStop(.5,'rgba(170,180,210,.16)');g.addColorStop(1,'rgba(170,180,210,0)');ctx.fillStyle=g;for(let x=-o;x<W;x+=1280){ctx.beginPath();ctx.ellipse(x+640,470+i*80,900,70+30*cyc(p,2,i*.3),0,0,TAU);ctx.fill()}}ctx.restore();
  dust(ctx,p,30,23,'200,210,240');grain(ctx,f,0.3);vignette(ctx,0.75)};

// ---------- ch2: year-2000 CRT with the database listing ----------
function crt2(x,y,w,h,f,p,inner){ctx.fillStyle='#b9b2a2';rr(ctx,x-40,y-34,w+80,h+110,22);ctx.fill();ctx.fillStyle='#8f897b';rr(ctx,x-40,y+h+30,w+80,46,8);ctx.fill();ctx.fillStyle='#0b0b10';rr(ctx,x-12,y-12,w+24,h+24,18);ctx.fill();
  ctx.save();rr(ctx,x,y,w,h,14);ctx.clip();inner();scanlines(x,y,w,h,0.22);crtBand(x,y,w,h,p,2,0.14);const v=ctx.createRadialGradient(x+w/2,y+h/2,h*.35,x+w/2,y+h/2,w*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.5)');ctx.fillStyle=v;ctx.fillRect(x,y,w,h);ctx.restore()}
S.ch2=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b0a10');g.addColorStop(1,'#1a1620');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const z=1+0.05*ease(p);ctx.save();ctx.translate(640,330);ctx.scale(z,z);ctx.translate(-640,-330);
  // desk
  ctx.fillStyle='#2a2320';ctx.fillRect(0,560,W,160);ctx.fillStyle='#352c28';ctx.fillRect(0,560,W,10);
  // lamp (left)
  const la=flick(f,53,0.55);ctx.fillStyle='#3a3630';ctx.fillRect(120,300,10,260);ctx.beginPath();ctx.moveTo(60,310);ctx.lineTo(200,310);ctx.lineTo(165,270);ctx.lineTo(95,270);ctx.fill();glow(ctx,130,330,300,'255,210,140',0.35*la);
  // CRT
  crt2(410,110,560,400,f,p,()=>{ctx.fillStyle='#e9e6dc';ctx.fillRect(410,110,560,400);ctx.fillStyle='#2b3a7a';ctx.fillRect(410,110,560,34);ctx.fillStyle='#8aa0e0';ctx.fillRect(420,120,90,14);ctx.fillRect(530,120,60,14);
    const rows=9,rh=38,o=((p*2)%1)*rh*rows;ctx.save();ctx.beginPath();ctx.rect(410,150,560,360);ctx.clip();
    for(let i=-1;i<rows*2+1;i++){const y=160+((i*rh-o)%(rh*rows)+rh*rows)%(rh*rows);const r=rng(100+((i%rows)+rows)%rows);ctx.fillStyle='#4a4a58';ctx.fillRect(430,y+10,110+r()*60,12);ctx.fillStyle='#bdbdc8';ctx.fillRect(640,y+10,40+r()*20,12);ctx.fillStyle='#d8d4ca';ctx.fillRect(430,y+30,520,1)}
    ctx.restore();
    // highlighted row + blinking cursor
    ctx.fillStyle='rgba(60,90,200,.25)';ctx.fillRect(412,330,556,38);ctx.fillStyle='#3a3a48';ctx.fillRect(430,340,140,12);ctx.fillStyle='#c33';ctx.fillRect(640,340,54,12);if(Math.floor(f/15)%2==0){ctx.fillStyle='#1a1a22';ctx.fillRect(700,338,10,18)}
    // tiny "screenshot" thumbnail: black square with a polygon
    ctx.fillStyle='#000';ctx.fillRect(830,160,110,80);vecPoly([[885,170],[930,200],[885,230],[840,200]],'hsla(190,100%,70%,.9)',1.5,6)});
  glow(ctx,690,300,420,'180,200,255',0.18);
  // modem with chasing LEDs + keyboard
  ctx.fillStyle='#d9d4c6';rr(ctx,1000,470,200,46,6);ctx.fill();for(let i=0;i<6;i++){const on=(Math.floor(f/6)+i)%6<2;ctx.fillStyle=on?'#48ff8a':'#1d3a26';ctx.fillRect(1020+i*28,488,14,10);if(on)glow(ctx,1027+i*28,493,30,'80,255,140',0.5)}
  ctx.fillStyle='#cfc9bb';rr(ctx,430,575,520,60,8);ctx.fill();ctx.fillStyle='#b4ae9f';for(let r=0;r<3;r++)for(let c=0;c<16;c++)ctx.fillRect(445+c*31,585+r*16,24,11);
  ctx.restore();dust(ctx,p,30,33,'255,230,190');grain(ctx,f,0.3);vignette(ctx,0.78)};

// ---------- ch2b: spreading network over a dark map ----------
const NET=(()=>{const r=rng(2000);const nodes=[];for(let i=0;i<70;i++){const x=120+r()*1040,y=90+r()*440;nodes.push([x,y])}nodes[0]=[170,150];
  const edges=[];for(let i=0;i<nodes.length;i++){const d=nodes.map((q,j)=>[Math.hypot(q[0]-nodes[i][0],q[1]-nodes[i][1]),j]).sort((a,b)=>a[0]-b[0]);for(let k=1;k<=3;k++)edges.push([i,d[k][1]])}
  // BFS distance from node 0 along graph (hop-based), used as ignition time
  const adj=nodes.map(()=>[]);edges.forEach(([a,b])=>{adj[a].push(b);adj[b].push(a)});const dist=nodes.map(()=>99);dist[0]=0;const q=[0];while(q.length){const a=q.shift();for(const b of adj[a])if(dist[b]>dist[a]+1){dist[b]=dist[a]+1;q.push(b)}}
  const md=Math.max(...dist.filter(v=>v<99));return {nodes,edges,dist,md}})();
S.ch2b=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#070812');g.addColorStop(1,'#10122a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // faint grid
  ctx.strokeStyle='rgba(120,140,220,.07)';ctx.lineWidth=1;for(let x=0;x<W;x+=64){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<H;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
  const wave=p*(NET.md+3);const FO=Math.min(1,(1-p)*6);   // one wave per loop; everything fades out in the last 1/6 so the loop is seamless
  const {nodes,edges,dist}=NET;
  for(const [a,b] of edges){const d0=Math.min(dist[a],dist[b]),d1=Math.max(dist[a],dist[b]);const t=Math.min(1,Math.max(0,wave-d0))*FO;if(t<=0)continue;
    const A=nodes[dist[a]<=dist[b]?a:b],B=nodes[dist[a]<=dist[b]?b:a];const X=A[0]+(B[0]-A[0])*t,Y=A[1]+(B[1]-A[1])*t;vecLine(A[0],A[1],X,Y,`rgba(120,200,255,${0.25+0.3*Math.min(1,t)})`,1.5,6);
    if(t<1){ctx.fillStyle='#dff6ff';ctx.beginPath();ctx.arc(X,Y,3,0,TAU);ctx.fill();glow(ctx,X,Y,22,'150,220,255',0.6)}}
  for(const [a,b] of edges){vecLine(nodes[a][0],nodes[a][1],nodes[b][0],nodes[b][1],'rgba(120,160,255,.10)',1,0)}
  nodes.forEach((n,i)=>{const lit=Math.min(1,Math.max(0,wave-dist[i]+0.3))*FO;const r=i==0?7:3.5;ctx.fillStyle=`rgba(${110+140*lit},${140+110*lit},255,${0.55+0.45*lit})`;ctx.beginPath();ctx.arc(n[0],n[1],r,0,TAU);ctx.fill();if(lit>0)glow(ctx,n[0],n[1],26+30*lit,'120,190,255',0.45*lit)});
  glow(ctx,170,150,260,'255,120,90',0.35+0.15*cyc(p,4));ctx.fillStyle='#ffb08a';ctx.beginPath();ctx.arc(170,150,8,0,TAU);ctx.fill();
  // drifting pages (magazines / posts)
  const r=rng(77);ctx.save();for(let i=0;i<10;i++){const x0=r()*W,y0=r()*H,vy=1+Math.floor(r()*2),a=0.06+r()*0.1;const y=((y0-vy*p*H)%H+H)%H;const x=x0+10*cyc(p,2,r());ctx.fillStyle=`rgba(220,225,245,${a})`;ctx.fillRect(x,y,60,80);ctx.fillStyle=`rgba(0,0,0,${a*2})`;for(let j=0;j<5;j++)ctx.fillRect(x+8,y+12+j*12,44-(j%3)*10,3)}ctx.restore();
  scanlines(0,0,W,H,0.08);grain(ctx,f,0.3);vignette(ctx,0.7)};

// ---------- ch3: the real 1981 arcade: 28 hours on a vector screen ----------
S.ch3=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#17121f');g.addColorStop(.6,'#2a1f30');g.addColorStop(1,'#120d16');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // carpet + wall stripes (1981)
  ctx.fillStyle='#2b1d2e';ctx.fillRect(0,480,W,240);ctx.fillStyle='rgba(255,120,80,.07)';for(let y=490;y<H;y+=18)ctx.fillRect(0,y,W,4);
  ctx.fillStyle='#3a2a44';ctx.fillRect(0,0,W,24);ctx.fillStyle='#4a3a55';ctx.fillRect(0,24,W,6);
  const ml=flick(f,61,0.5);
  // the cabinet (left-center) with rock shapes
  const cx=330,cy=120,cw=300;glow(ctx,cx+cw/2,cy+cw*0.17,cw*0.8,'255,200,80',0.35*ml);
  cabinet(cx,cy,cw,'#2b2a35',(sx,sy,sw,sh)=>{ctx.fillStyle='#02040a';ctx.fillRect(sx,sy,sw,sh);
    const r=rng(81);for(let i=0;i<7;i++){const x0=r(),y0=r(),vx=Math.floor(r()*3)-1||1,vy=Math.floor(r()*3)-1,rad=10+r()*18,rot=TAU*(1+Math.floor(r()*2))*p*(r()<.5?1:-1);
      const x=sx+((x0+vx*p)%1+1)%1*sw,y=sy+((y0+vy*p)%1+1)%1*sh;const pts=[];for(let j=0;j<7;j++){const t=rot+TAU*j/7;const rr2=rad*(0.75+0.25*((j*5)%3)/2);pts.push([x+rr2*Math.cos(t),y+rr2*Math.sin(t)])}vecPoly(pts,'rgba(220,240,255,.9)',1.2,6)}
    const a=TAU*2*p;const px=sx+sw/2,py=sy+sh/2;vecPoly([[px+12*Math.cos(a),py+12*Math.sin(a)],[px+10*Math.cos(a+2.5),py+10*Math.sin(a+2.5)],[px+10*Math.cos(a-2.5),py+10*Math.sin(a-2.5)]],'rgba(255,255,255,1)',1.5,8);
    if(f%10<3)vecLine(px,py,px+40*Math.cos(a),py+40*Math.sin(a),'rgba(255,255,255,.9)',1.5,6);
    ctx.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<4;i++)ctx.fillRect(sx+12+i*12,sy+10,7,12);crtBand(sx,sy,sw,sh,p,2,0.1)},{marq:'#6a2b2b',marqGlow:'255,160,80',marqA:0.25*ml,coinLight:0.3});
  // soda cans on the ledge
  for(let i=0;i<4;i++){const x=640+i*44,y=430-(i%2)*6;ctx.fillStyle='#b8362c';rr(ctx,x,y,30,56,5);ctx.fill();ctx.fillStyle='#e5e0d8';ctx.fillRect(x+6,y+18,18,20);ctx.fillStyle='#d4d0c8';ctx.beginPath();ctx.ellipse(x+15,y+2,15,5,0,0,TAU);ctx.fill()}
  ctx.fillStyle='#3b3240';ctx.fillRect(620,486,220,12);
  // wall clock, hands spinning
  const kx=960,ky=180;ctx.fillStyle='#e9e4d8';ctx.beginPath();ctx.arc(kx,ky,78,0,TAU);ctx.fill();ctx.strokeStyle='#3a3335';ctx.lineWidth=8;ctx.stroke();ctx.fillStyle='#3a3335';for(let i=0;i<12;i++){const t=TAU*i/12;ctx.fillRect(kx+62*Math.cos(t)-2,ky+62*Math.sin(t)-2,4,4)}
  const mh=TAU*8*p-Math.PI/2,hh=TAU*1*p-Math.PI/2;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(kx,ky);ctx.lineTo(kx+38*Math.cos(hh),ky+38*Math.sin(hh));ctx.stroke();ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(kx,ky);ctx.lineTo(kx+58*Math.cos(mh),ky+58*Math.sin(mh));ctx.stroke();ctx.fillStyle='#c33';ctx.beginPath();ctx.arc(kx,ky,5,0,TAU);ctx.fill();
  // digital timer climbing (segment bars, no readable digits needed but draw 7-seg)
  const T=27*3600+f*7.5;const seg=(x,y,v)=>{const m=[[1,1,1,1,1,1,0],[0,1,1,0,0,0,0],[1,1,0,1,1,0,1],[1,1,1,1,0,0,1],[0,1,1,0,0,1,1],[1,0,1,1,0,1,1],[1,0,1,1,1,1,1],[1,1,1,0,0,0,0],[1,1,1,1,1,1,1],[1,1,1,1,0,1,1]][v];
    const L2=[[0,0,22,3],[22,0,3,22],[22,22,3,22],[0,44,22,3],[0,22,3,22],[0,0,3,22],[0,22,22,3]];L2.forEach((s,i)=>{ctx.fillStyle=m[i]?'#ff5a3c':'rgba(255,90,60,.12)';ctx.fillRect(x+s[0],y+s[1],s[2],s[3])})};
  ctx.fillStyle='#120a0c';rr(ctx,880,300,240,70,8);ctx.fill();const hhh=Math.floor(T/3600),mm=Math.floor(T/60)%60;[Math.floor(hhh/10),hhh%10,10,Math.floor(mm/10),mm%10].forEach((v,i)=>{if(v==10){ctx.fillStyle=(f%30<15)?'#ff5a3c':'rgba(255,90,60,.2)';ctx.fillRect(968,318,5,5);ctx.fillRect(968,338,5,5)}else seg(900+i*36+(i>2?10:0),312,v)});glow(ctx,1000,335,150,'255,90,60',0.25);
  // light
  glow(ctx,640,60,500,'255,170,110',0.12*ml);dust(ctx,p,30,43,'255,220,180');grain(ctx,f,0.3);vignette(ctx,0.72)};

// ---------- ch3b: the night search: flashlights, camera flash, tape ----------
S.ch3b=(p,f)=>{ctx.fillStyle='#07060b';ctx.fillRect(0,0,W,H);
  let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0c0b14');g.addColorStop(.65,'#16141f');g.addColorStop(1,'#0a0910');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const flash=(f%120)<2;
  // row of cabinets receding to the right
  for(let i=5;i>=0;i--){const s=1-i*0.11;const x=120+i*150,y=150+i*18;const w=190*s;ctx.save();ctx.globalAlpha=1;
    cabinet(x,y,w,'#1a1922',(sx,sy,sw,sh)=>{ctx.fillStyle='#04060c';ctx.fillRect(sx,sy,sw,sh);const on=i==1?(flick(f,71+i,0.2)>0.5):(flick(f,71+i,0)>0.9);
      if(on){ctx.fillStyle='rgba(230,240,255,.85)';for(let r=0;r<6;r++){ctx.fillRect(sx+sw*0.15,sy+sh*0.15+r*sh*0.12,sw*0.1,sh*0.06);ctx.fillRect(sx+sw*0.35,sy+sh*0.15+r*sh*0.12,sw*0.45-(r%3)*10,sh*0.06)}glow(ctx,sx+sw/2,sy+sh/2,sw,'180,210,255',0.3)}},{marq:'#14131b'});ctx.restore()}
  // yellow tape across, fluttering ends
  ctx.save();ctx.strokeStyle='#e4c33a';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(0,420);ctx.quadraticCurveTo(640,440+10*cyc(p,3),W,400);ctx.stroke();ctx.strokeStyle='#161410';ctx.lineWidth=14;ctx.setLineDash([26,30]);ctx.lineDashOffset=0;ctx.globalAlpha=.6;ctx.beginPath();ctx.moveTo(0,420);ctx.quadraticCurveTo(640,440+10*cyc(p,3),W,400);ctx.stroke();ctx.restore();
  for(const [x,y,ph] of [[300,430,0],[900,418,.4]]){ctx.strokeStyle='#e4c33a';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+20+18*cyc(p,4,ph),y+50,x+8+30*cyc(p,5,ph),y+110);ctx.stroke()}
  // evidence tags on the floor
  for(let i=0;i<4;i++){const x=200+i*230,y=560+(i%2)*30;ctx.fillStyle='#f0e68c';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+40,y);ctx.lineTo(x+20,y-36);ctx.fill();ctx.fillStyle='#2a2a1a';ctx.fillRect(x+16,y-20,8,10)}
  // two flashlight beams from the right/left edges
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const [ox,oy,a0,k,ph] of [[1300,640,-2.6,1,0],[-40,660,-0.4,2,.3]]){const a=a0+0.45*cyc(p,k,ph);ctx.save();ctx.translate(ox,oy);ctx.rotate(a);g=ctx.createLinearGradient(0,0,900,0);g.addColorStop(0,'rgba(255,245,220,.5)');g.addColorStop(1,'rgba(255,245,220,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(950,-120);ctx.lineTo(950,120);ctx.lineTo(0,8);ctx.fill();ctx.restore()}
  ctx.restore();
  if(flash){ctx.fillStyle='rgba(255,255,255,.6)';ctx.fillRect(0,0,W,H)}
  dust(ctx,p,40,53,'220,225,240');grain(ctx,f,0.3);vignette(ctx,0.8)};

// ---------- ch4: the stone tablet with the 5x5 square ----------
const GR='ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ·'.split('');
S.ch4=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#15110f');g.addColorStop(1,'#2a2018');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const z=1+0.06*ease(p);ctx.save();ctx.translate(640,330);ctx.scale(z,z);ctx.translate(-640,-330);
  const fl=0.7+0.3*flick(f,91,0.5);
  // tablet
  ctx.fillStyle='#4a4038';rr(ctx,360,70,560,500,18);ctx.fill();ctx.fillStyle='#5a4f45';rr(ctx,376,86,528,468,14);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=3;for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(420+i*88,130);ctx.lineTo(420+i*88,530);ctx.stroke();ctx.beginPath();ctx.moveTo(420,130+i*80);ctx.lineTo(860,130+i*80);ctx.stroke()}
  const seq=Math.floor(((p*2)%1)*25);   // 25 cells lit over 8 s, twice per loop
  ctx.font='bold 46px serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<25;i++){const r=Math.floor(i/5),c=i%5;const x=464+c*88,y=170+r*80;const lit=i<=seq?1:0;const rec=i==seq?1:0;
    if(lit){ctx.fillStyle=`rgba(255,170,70,${0.12+0.25*rec})`;ctx.fillRect(x-42,y-38,84,76);glow(ctx,x,y,70+40*rec,'255,160,60',0.25+0.4*rec)}
    ctx.fillStyle=lit?'#ffd9a0':'#2f2820';ctx.fillText(GR[i],x,y+2)}
  ctx.textAlign='left';
  // oil lamp (right) + scroll (left)
  ctx.fillStyle='#8a6a3a';ctx.beginPath();ctx.ellipse(1070,470,60,22,0,0,TAU);ctx.fill();ctx.fillStyle='#6b5230';ctx.beginPath();ctx.ellipse(1070,455,56,16,0,0,TAU);ctx.fill();
  const fh=28+10*cyc(p,6);ctx.fillStyle='#ffb347';ctx.beginPath();ctx.moveTo(1120,450);ctx.quadraticCurveTo(1135,430-fh/2,1122,415-fh);ctx.quadraticCurveTo(1110,430-fh/2,1120,450);ctx.fill();glow(ctx,1122,420,260,'255,170,80',0.45*fl);
  ctx.fillStyle='#d8c9a6';rr(ctx,120,420,200,34,17);ctx.fill();ctx.fillStyle='#e8dbbb';ctx.fillRect(150,430,140,120);ctx.fillStyle='#b9a98a';for(let j=0;j<6;j++)ctx.fillRect(165,445+j*16,110-(j%2)*30,3);
  ctx.restore();
  g=ctx.createRadialGradient(1120,420,100,1120,420,900);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.45)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  dust(ctx,p,40,63,'255,210,150');grain(ctx,f,0.3);vignette(ctx,0.7)};

// ---------- ch4b: grey hall, identical cabinets, screens dying one by one ----------
S.ch4b=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2a2c2e');g.addColorStop(.6,'#3a3b3d');g.addColorStop(1,'#1c1d1f');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // tiled wall
  ctx.strokeStyle='rgba(0,0,0,.18)';ctx.lineWidth=2;for(let y=40;y<430;y+=60){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}for(let x=0;x<W;x+=120){ctx.beginPath();ctx.moveTo(x,40);ctx.lineTo(x,430);ctx.stroke()}
  ctx.fillStyle='#2b2a28';ctx.fillRect(0,430,W,290);ctx.fillStyle='#3d3b36';ctx.fillRect(0,430,W,8);
  // swinging caged bulb
  const sw=0.22*cyc(p,2);const bx=640+180*Math.sin(sw),by=40+180*Math.cos(sw);ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(640,0);ctx.lineTo(bx,by);ctx.stroke();
  ctx.fillStyle='#1a1a1a';ctx.beginPath();ctx.arc(bx,by+6,12,0,TAU);ctx.fill();ctx.fillStyle='#fff2c8';ctx.beginPath();ctx.ellipse(bx,by+28,14,18,0,0,TAU);ctx.fill();glow(ctx,bx,by+28,520,'255,230,170',0.45);
  ctx.strokeStyle='rgba(20,20,20,.9)';ctx.lineWidth=2;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(bx+i*7,by+8);ctx.lineTo(bx+i*8,by+50);ctx.stroke()}
  // conveyor row of identical wood cabinets sliding left (2 cabinet widths per loop)
  const sp=230,o=(p*sp*2)%sp;const n=8;
  for(let i=n;i>=-1;i--){const x=-o+i*sp+60;const cw=170;const idx=Math.round((x-60)/sp)+1;   // pattern by position (periodic)
    // shadow moving with the bulb
    ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(x+cw/2-120*Math.sin(sw),560,150,20,0,0,TAU);ctx.fill();
    const dieT=((p*2)%1)*7;const on=idx>dieT;   // screens go dark one by one along the row, twice per loop
    cabinet(x,200,cw,'#6b4b2c',(sx,sy,sw2,sh)=>{ctx.fillStyle=on?'#0a1a1a':'#050606';ctx.fillRect(sx,sy,sw2,sh);if(on){ctx.fillStyle='rgba(120,255,200,.75)';for(let r=0;r<4;r++)ctx.fillRect(sx+sw2*0.12,sy+sh*0.18+r*sh*0.18,sw2*0.3+((r+idx)%3)*20,sh*0.07);glow(ctx,sx+sw2/2,sy+sh/2,sw2*0.9,'120,255,200',0.35)}
      else if(f%40<2&&idx==Math.floor(dieT)){ctx.fillStyle='rgba(200,255,230,.4)';ctx.fillRect(sx,sy,sw2,sh)}},{marq:'#7c5a36',panel:'#3a2a1b',coin:'#2a2218'});
    ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(x+8,210,cw-16,10)}
  // conveyor belt
  ctx.fillStyle='#1d1c1a';ctx.fillRect(0,556,W,34);ctx.fillStyle='#444';for(let x=-o*2%60;x<W;x+=60)ctx.fillRect(x,566,30,6);
  dust(ctx,p,30,73,'230,230,220');grain(ctx,f,0.3);vignette(ctx,0.7)};

// ---------- ch5: convention corner, home-built replica, phone flashes, faceless crowd ----------
S.ch5=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0d0a16');g.addColorStop(1,'#1a1226');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const pu=0.75+0.25*cyc(p,3),pu2=0.75+0.25*cyc(p,5,.3);
  // neon tubes (abstract shapes, no words)
  ctx.save();ctx.lineCap='round';ctx.lineWidth=8;ctx.shadowBlur=26;ctx.shadowColor='#ff4fd8';ctx.strokeStyle=`rgba(255,110,230,${0.9*pu})`;ctx.beginPath();ctx.moveTo(90,120);ctx.lineTo(330,120);ctx.lineTo(330,210);ctx.lineTo(90,210);ctx.closePath();ctx.stroke();
  ctx.shadowColor='#3ff6ff';ctx.strokeStyle=`rgba(90,240,255,${0.9*pu2})`;ctx.beginPath();ctx.arc(1040,160,70,0,TAU);ctx.stroke();ctx.beginPath();ctx.moveTo(1040,90);ctx.lineTo(1040,230);ctx.stroke();ctx.restore();
  glow(ctx,210,165,300,'255,110,230',0.3*pu);glow(ctx,1040,160,300,'90,240,255',0.3*pu2);
  // replica cabinet, center
  cabinet(500,120,280,'#07070a',(sx,sy,sw,sh)=>{ctx.fillStyle='#02030a';ctx.fillRect(sx,sy,sw,sh);tunnel(sx+sw/2,sy+sh/2,sw*0.5,p,f,5,8,-1,200)},{marq:'#111016',coinLight:0.35});
  glow(ctx,640,310,360,'80,190,255',0.2);
  // crowd of faceless silhouettes along the bottom, swaying; phone flashes
  const r=rng(500);for(let i=0;i<9;i++){const x=40+i*150+20*r();const sy2=520+r()*40;const sw2=0.04*cyc(p,1+(i%3),r());ctx.save();ctx.translate(x,sy2);ctx.rotate(sw2);ctx.fillStyle='#04040a';ctx.beginPath();ctx.ellipse(0,0,30,36,0,0,TAU);ctx.fill();ctx.beginPath();ctx.moveTo(-70,60);ctx.quadraticCurveTo(0,20,70,60);ctx.lineTo(80,260);ctx.lineTo(-80,260);ctx.fill();
    const ph=rng(600+i*7+Math.floor(f/8)%60)();if(ph<0.08){ctx.fillStyle='rgba(255,255,255,.95)';ctx.fillRect(28,-70,30,54);glow(ctx,43,-43,160,'255,255,255',0.8)}else{ctx.fillStyle='#1b1b24';ctx.fillRect(28,-70,30,54);ctx.fillStyle='rgba(120,180,255,.6)';ctx.fillRect(32,-64,22,42)}ctx.restore()}
  dust(ctx,p,30,83,'255,160,240');scanlines(0,0,W,H,0.06);grain(ctx,f,0.3);vignette(ctx,0.72)};

// ---------- ch5b: Portland arcade bar, rain window, an empty gap where a cabinet should be ----------
S.ch5b=(p,f)=>{let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0e0b14');g.addColorStop(1,'#1c1522');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const pan=-30+60*ease(p);ctx.save();ctx.translate(pan,0);
  // window with rain (right)
  const wx=830,wy=60,ww=400,wh=400;g=ctx.createLinearGradient(wx,wy,wx,wy+wh);g.addColorStop(0,'#1c2742');g.addColorStop(1,'#3a3350');ctx.fillStyle=g;ctx.fillRect(wx,wy,ww,wh);
  // street lights outside, bokeh, neon reflection shimmer
  for(const [x,y,c] of [[wx+80,wy+120,'255,170,90'],[wx+230,wy+90,'120,200,255'],[wx+330,wy+180,'255,90,200'],[wx+150,wy+260,'255,220,170']]){glow(ctx,x,y+6*cyc(p,2,x/900),60+8*cyc(p,3,y/700),c,0.5)}
  ctx.save();ctx.beginPath();ctx.rect(wx,wy,ww,wh);ctx.clip();const r=rng(900);for(let i=0;i<60;i++){const x0=wx+r()*ww,y0=r()*wh,v=1+Math.floor(r()*3),len=18+r()*30;const y=wy+((y0+v*p*wh*2)%wh);ctx.strokeStyle='rgba(220,235,255,.35)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0+2,y+len);ctx.stroke()}ctx.restore();
  ctx.strokeStyle='#120f18';ctx.lineWidth=12;ctx.strokeRect(wx,wy,ww,wh);ctx.beginPath();ctx.moveTo(wx+ww/2,wy);ctx.lineTo(wx+ww/2,wy+wh);ctx.stroke();
  // neon sign shape above the row (abstract joystick icon)
  const nu=0.8+0.2*flick(f,101,0.2);ctx.save();ctx.lineCap='round';ctx.lineWidth=7;ctx.shadowBlur=22;ctx.shadowColor='#ff6a3c';ctx.strokeStyle=`rgba(255,140,90,${nu})`;ctx.beginPath();ctx.moveTo(140,70);ctx.lineTo(140,150);ctx.moveTo(100,160);ctx.lineTo(180,160);ctx.stroke();ctx.beginPath();ctx.arc(140,52,18,0,TAU);ctx.stroke();ctx.restore();glow(ctx,140,110,240,'255,140,90',0.35*nu);
  // floor
  g=ctx.createLinearGradient(0,470,0,H);g.addColorStop(0,'#241c2a');g.addColorStop(1,'#0f0b12');ctx.fillStyle=g;ctx.fillRect(-100,470,W+200,250);
  // row of cabinets (left to right), last slot empty with only coins glinting
  for(let i=0;i<4;i++){const x=40+i*185,hue=[190,320,40,130][i];const fl=flick(f,111+i,0.5);
    cabinet(x,150,165,'#2a2736',(sx,sy,sw,sh)=>{ctx.fillStyle=`hsla(${hue},70%,${26*fl}%,1)`;ctx.fillRect(sx,sy,sw,sh);ctx.strokeStyle=`hsla(${hue},100%,70%,${0.8*fl})`;ctx.lineWidth=2;for(let j=0;j<3;j++)ctx.strokeRect(sx+sw*0.15+j*8+3*cyc(p,2,j*.3),sy+sh*0.2+j*7,sw*0.7-j*16,sh*0.6-j*14);crtBand(sx,sy,sw,sh,p,1,0.1)},{marqGlow:'255,200,120',marqA:0.15*fl,coinLight:0.2})}
  // the empty gap: dusty rectangle on the floor + glinting coins
  const gx=790;ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(gx-10,480,185,40);ctx.strokeStyle='rgba(255,255,255,.14)';ctx.lineWidth=2;ctx.strokeRect(gx,150,165,346);
  for(let i=0;i<5;i++){const cxx=gx+30+i*26,cyy=505+(i%2)*8;const gl=Math.max(0,cyc(p,4,i*.2));ctx.fillStyle='#bdb59f';ctx.beginPath();ctx.ellipse(cxx,cyy,10,4,0,0,TAU);ctx.fill();if(gl>0.9)glow(ctx,cxx,cyy,40,'255,240,200',0.6)}
  ctx.restore();
  dust(ctx,p,30,93,'255,200,170');grain(ctx,f,0.3);vignette(ctx,0.72)};
