'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),fmt=n=>n.toLocaleString('en-US'), colors={1:'#b4cef8',3:'#78afff',4:'#66efd0',5:'#ffc577',6:'#b59afb',7:'#f399b3',8:'#71d8fc'},zs=Object.keys(colors).map(Number),visible=new Set(zs);
const icons={orbit:'M21 12a9 9 0 1 1-9-9m1 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0m8-7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6 18 18 6',atoms:'M8 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m14 1a3 3 0 1 1-6 0 3 3 0 0 1 6 0M14 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6 10l4 5m3 1 4-6M8 7l8 1',plot:'M3 4v16h18M6 14l4-5 4 3 6-8',info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.6',list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',left:'M15 5 8 12l7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19 19 5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',locate:'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M12 2v5m0 10v5M2 12h5m10 0h5',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',play:'M6 4l14 8-14 8z',pause:'M8 5v14m8-14v14'};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>';
all('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const canvas=$('#space'),ctx=canvas.getContext('2d'),mini=$('#mini'),mc=mini.getContext('2d'),small=()=>innerWidth<=760,immersive=()=>document.body.classList.contains('immersive'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let feed,db={},b='A',data,tab='sky',unit=0,single=null,folded=false,zoom=24,cx=0,cy=0,W=0,H=0,ratio=1,base=1,viewX,viewY,frame,raf,timer,msgTimer,checking=false,lastOK=0,filter=0,limit=24,hover=null;
const clip=(v,a,b)=>Math.max(a,Math.min(b,v)),mod=(a,L)=>(a%L+L)%L,wrap=(d,L)=>d-L*Math.round(d/L),local=stamp=>new Date(stamp).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hour12:false});
const isRing=u=>u[4].length>=u[3].length,branched=u=>u[3].some((_,i)=>u[4].filter(e=>e.includes(i)).length>=3);
function nameOf(u){
 const z=u[3].map(a=>'Z'+a[0]),n=z.length;
 if(n===1)return z[0]+' 原子';
 if(isRing(u)&&n===3&&new Set(z).size===1)return z[0]+' 三角环';
 if(branched(u)||isRing(u))return n+' 原子'+(isRing(u)?'环':'分支');
 const adj=z.map(()=>[]);for(let [a,b] of u[4]){adj[a].push(b);adj[b].push(a)}
 let p=[adj.findIndex(x=>x.length===1)];while(p.length<n)p.push(adj[p.at(-1)].find(j=>!p.includes(j)));
 const names=p.map(j=>z[j]);return [names.join('–'),names.reverse().join('–')].sort()[0];
}
function sketch(u){
 const pts=u[3],X=pts.map(p=>p[1]),Y=pts.map(p=>p[2]),span=a=>Math.max(...a)-Math.min(...a),mid=a=>Math.min(...a)+span(a)/2,s=Math.min(141/(span(X)||.01),79/(span(Y)||.01)),P=pts.map(([z,x,y])=>[100+s*(x-mid(X)),65-s*(y-mid(Y)),z]);
 let r=pts.length===1?24:17;for(let i=0;i<P.length;i++)for(let j=0;j<i;j++)r=Math.min(r,Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])*.44);
 return '<svg class="molecule" viewBox="0 0 200 130" role="img" aria-label="'+nameOf(u)+'">'+u[4].map(([a,b])=>'<path d="M'+P[a][0]+' '+P[a][1]+' L'+P[b][0]+' '+P[b][1]+'" stroke="#96adca" stroke-width="2.5"/>').join('')+P.map(([x,y,z])=>'<g transform="translate('+x+','+y+')"><circle r="'+(r+5)+'" fill="'+colors[z]+'" opacity=".1"/><circle r="'+r+'" fill="'+colors[z]+'"/><text fill="#051824" font-size="'+(.72*r)+'" font-weight="700" text-anchor="middle" dy=".35em">Z'+z+'</text></g>').join('')+'</svg>'
}
function status(text,ms=2500){clearTimeout(msgTimer);$('#notice').hidden=!text;$('#notice').textContent=text;if(ms)msgTimer=setTimeout(()=>$('#notice').hidden=true,ms)}
const current=()=>single||data.units[unit];
const line=(a,b,cls='',passing=false)=>'<div class="row line '+cls+'"><span>'+a+'</span><b class="'+(passing?'pass':'')+'">'+b+'</b></div>';
function details(){
 const u=current(),n=u[3].length,ring=isRing(u),l=u[7],k=u[6],q=u[8];
 let desc=single?'仅点选单颗原子':n===2?'双原子候选':(ring?'闭环':branched(u)?'分支':'开链')+' · '+n+' 个原子';
 const el=$('#detail');
 el.innerHTML=sketch(u)+'<h2>'+nameOf(u)+'</h2><p>'+desc+'　'+(single?'':u[4].length+' 条连接')+'</p>'+line('坐标',u[1].toFixed(1)+' , '+u[2].toFixed(1),'optional')+(single?line('核电荷',u[3][0][0])+line('候选归属','未入选'):line('原环境跨度',fmt(u[5])+' 步')+line('隔离测试',l===1?'通过 100 万步':l===0?'未过 100 万步':k===1?'通过 2 万步':k===0?'未过 2 万步':'未测','',k===1&&l!==0)+line('能量抽查',q===1?'支持':q===0?'未通过':'未确认','optional',q===1));
 $('#page').textContent=single?'查看候选':fmt(unit+1)+' / '+fmt(data.units.length);
}
function fold(v){folded=v;$('#inspector').hidden=v;$('#restore').hidden=!v;document.body.classList.toggle('folded',v);resize()}
function origin(){
 const pad=folded||immersive()?0:small()?0:$('#inspector').offsetWidth+24;
 viewX=(W-pad)/2+(small()||immersive()?0:36);viewY=small()&&!folded&&!immersive()?H/2-29:H/2;
 base=Math.min((W-pad-12)/data.box,(H-(small()&&!folded?215:30))/data.box);base=Math.max(.025,base);
}
function resize(){
 if(!data)return;let old=base;
 W=canvas.clientWidth;H=canvas.clientHeight;ratio=Math.min(2,window.devicePixelRatio||1);
 canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
 origin();zoom=clip(zoom*(base/old),base,75);invalidate();if(tab==='trends')charts()
}
function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
const dots={};
function sprite(z){
 if(dots[z])return dots[z];const c=document.createElement('canvas');c.width=c.height=96;let t=c.getContext('2d'),g=t.createRadialGradient(48,48,0,48,48,48);
 for(let [a,alpha] of [[0,'ff'],[.13,'ff'],[.16,'b0'],[.24,'54'],[.44,'1c'],[.7,'08'],[1,'00']])g.addColorStop(a,colors[z]+alpha);
 t.fillStyle=g;t.fillRect(0,0,96,96);t.fillStyle='#edffffb0';t.beginPath();t.arc(47,47,3.6,0,7);t.fill();return dots[z]=c
}
function grid(px,py){
 let step=Math.pow(2,Math.round(Math.log2(114/zoom)))*zoom;
 ctx.beginPath();ctx.lineWidth=.65;ctx.strokeStyle='rgba(138,191,240,.086)';
 for(let x=mod(px,step);x<W;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,H)}
 for(let y=mod(py,step);y<H;y+=step){ctx.moveTo(0,y);ctx.lineTo(W,y)}
 ctx.stroke();ctx.fillStyle='#8bc2db38';
 for(let x=mod(px,step);x<W;x+=step)for(let y=mod(py,step);y<H;y+=step){ctx.fillRect(x-2,y,5,.8);ctx.fillRect(x,y-2,.8,5)}
}
function focus(u,px,py){
 let P=u[3].map(([z,x,y])=>[px+zoom*x,py-zoom*y,z]),r=clip(zoom*.32,3.5,15);
 let rad=Math.max(...P.map(([x,y])=>Math.hypot(x-px,y-py)))+r+16;
 if(px+rad<0||py+rad<0||px-rad>W||py-rad>H)return;
 if(zoom>3){
 ctx.lineWidth=2;ctx.strokeStyle='#b9f5f9c9';ctx.shadowBlur=10;ctx.shadowColor='#5ff6ea';
 for(const [a,b] of u[4]){ctx.beginPath();ctx.moveTo(P[a][0],P[a][1]);ctx.lineTo(P[b][0],P[b][1]);ctx.stroke()}ctx.shadowBlur=0;
 for(let [x,y,z] of P){
 ctx.drawImage(sprite(z),x-r*6,y-r*6,12*r,12*r);ctx.fillStyle=colors[z];ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
 if(r>=9){ctx.fillStyle='#081b26';ctx.font='600 '+Math.min(12,r*.87)+'px Arial';ctx.textAlign='center';ctx.fillText('Z'+z,x,y+r*.3)}}}
 ctx.save();ctx.translate(px,py);ctx.strokeStyle='#9cecf7aa';ctx.lineWidth=1.2;
 if(zoom<2)rad=10;
 for(let j=0;j<4;j++){ctx.beginPath();ctx.arc(0,0,rad,j*Math.PI*.5-.21,j*Math.PI*.5+.21);ctx.stroke()}
 ctx.lineWidth=.6;ctx.setLineDash([2,5]);ctx.strokeStyle='#c2f5ff61';ctx.beginPath();ctx.arc(0,0,rad,0,7);ctx.stroke();ctx.restore();
 if(zoom>3&&rad<Math.min(W,H)*.4){let x=px+.75*rad,y=py-.67*rad,tag=nameOf(u),t=small()?20:35;
 ctx.font='500 12px -apple-system, sans-serif';ctx.textAlign='left';let w=ctx.measureText(tag).width;
 if(x+w+t+23>W||y<t+22){x=px-w/2-t-9;y=py-rad+2}else{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+t,y-t);ctx.lineTo(x+t+7,y-t);ctx.strokeStyle='#aeebf980';ctx.lineWidth=1;ctx.stroke()}
 ctx.fillStyle='#081a29df';ctx.fillRect(x+t+6,y-t-11,w+12,22);ctx.fillStyle='#adf4f8';ctx.fillText(tag,x+t+12,y-t+4)}
}
function draw(){
 frame=0;if(!data||tab!=='sky')return;const L=data.box,A=data.arr,u=current(),sz=L*zoom,full=zoom<=base*1.012;
 ctx.clearRect(0,0,W,H);let dx=viewX-cx*zoom,dy=viewY-(L-cy)*zoom;grid(dx,dy);
 if(full){ctx.strokeStyle='#779fb396';ctx.strokeRect(dx,dy,sz,sz)}
 const X=x=>viewX+(full?x-cx:wrap(x-cx,L))*zoom,Y=y=>viewY-(full?y-cy:wrap(y-cy,L))*zoom;
 let drawDots=zoom>3.6,dim=clip(zoom*.105,1.3,5),radius=dim*6.5;
 if(zoom>3){
 ctx.lineWidth=1.5;ctx.strokeStyle='#b9dbfbae';ctx.beginPath();
 for(let s of data.units){let x=X(s[1]),y=Y(s[2]);if(x< -200||y< -200||x>W+200||y>H+200)continue;
 for(let [i,j] of s[4]){let a=s[3][i],c=s[3][j];if(!visible.has(a[0])||!visible.has(c[0]))continue;ctx.moveTo(x+a[1]*zoom,y-a[2]*zoom);ctx.lineTo(x+c[1]*zoom,y-c[2]*zoom)}}ctx.stroke()}
 if(!drawDots)ctx.globalAlpha=clip(zoom*.16,.37,.88);
 for(let z of visible){
   const S=sprite(z);ctx.fillStyle=colors[z];const a=A[z],size=clip(zoom*.45,.71,1.8);
   for(let i=0;i<a.length;i+=2){let x=X(a[i]);if(x< -radius||x>W+radius)continue;let y=Y(a[i+1]);if(y< -radius||y>H+radius)continue;
    if(drawDots){ctx.drawImage(S,x-radius,y-radius,2*radius,2*radius)}else ctx.fillRect(x,y,size,size)
   }
 }
 ctx.globalAlpha=1;if(u[3].every(p=>visible.has(p[0])))focus(u,X(u[1]),Y(u[2]));
 $('#coords').textContent='X '+mod(cx,L).toFixed(1)+'    Y '+mod(cy,L).toFixed(1);
 $('#scale').textContent=(zoom/base).toFixed(1)+'×';mc.clearRect(0,0,264,188);mc.drawImage(data.overview,0,0);mc.strokeStyle='#a6ffef';mc.fillStyle='#75f3da25';mc.lineWidth=2;
 let w=clip((W/zoom)/L*264,9,262),h=clip((H/zoom)/L*188,7,186),x=mod(cx,L)*264/L-w/2,y=(1-mod(cy,L)/L)*188-h/2;
 if(full){x=1;y=1;w=262;h=186}mc.fillRect(x,y,w,h);mc.strokeRect(x,y,w,h);
}
function move(x,y,z,animate=true){
 cancelAnimationFrame(raf);const from=performance.now(),ax=cx,ay=cy,az=zoom,L=data.box,dx=wrap(x-cx,L),dy=wrap(y-cy,L);z=clip(z,base,75);
 if(!animate||reduced.matches||Math.hypot(dx,dy)*zoom>2.5*W){cx=mod(x,L);cy=mod(y,L);zoom=z;invalidate();return}
 function tick(now){let t=Math.min(1,(now-from)/320),s=t*t*(3-2*t);cx=mod(ax+s*dx,L);cy=mod(ay+s*dy,L);zoom=az*Math.pow(z/az,s);invalidate();if(t<1)raf=requestAnimationFrame(tick)}
 raf=requestAnimationFrame(tick);
}
function locate(a=true){const u=current(),R=Math.max(1.8,...u[3].map(p=>Math.hypot(p[1],p[2])));move(u[1],u[2],clip(Math.min(small()?W*.139:W*.081,H*.142)/R,7,52),a)}
function pick(j,go=true){
 unit=mod(j,data.units.length);single=null;for(let [z] of current()[3])visible.add(z);
 legend();fold(false);details();if(go)locate();else invalidate()
}
function legend(){
 $('#legend').innerHTML=zs.map(z=>'<button aria-pressed="'+visible.has(z)+'" class="'+(visible.has(z)?'':'off')+'" title="显示或隐藏 Z'+z+'" data-z="'+z+'"><b style="--atom:'+colors[z]+'"></b>Z'+z+'</button>').join('');
 all('[data-z]').forEach(btn=>btn.onclick=()=>{let z=+btn.dataset.z;if(visible.has(z)){if(visible.size===1)return status('至少保留一种原子');visible.delete(z)}else visible.add(z);legend();invalidate()})
}
function tour(run){
 clearInterval(timer);timer=null;
 if(run)timer=setInterval(()=>{if(!document.hidden&&!$('#dialog').open){let top=data.units.slice(0,Math.min(100,data.units.length));pick(mod(unit+1,top.length))}},5300);
 $('#tour').innerHTML='<i>'+icon(run?'pause':'play')+'</i><span>'+(run?'停止巡览':'自动巡览')+'</span>';$('#tour').classList.toggle('on',run);$('#tour').setAttribute('aria-label',run?'停止巡览':'自动巡览')
}
function zoomBy(f,x=viewX,y=viewY,animate=false){
 let k=clip(zoom*f,base,75);if(k<=base*1.012)return move(data.box/2,data.box/2,base,false);
 move(cx+(x-viewX)*(1/zoom-1/k),cy-(y-viewY)*(1/zoom-1/k),k,animate)
}
function selectAt(x,y){
 const L=data.box,X=mod(cx+(x-viewX)/zoom,L),Y=mod(cy-(y-viewY)/zoom,L);
 if(zoom<2)return move(X,Y,zoom*5);
 let d=Math.pow(18/zoom,2),index=-1,atom;
 data.units.forEach((u,i)=>{for(let [z,a,b] of u[3])if(visible.has(z)){let v=wrap(u[1]+a-X,L)**2+wrap(u[2]+b-Y,L)**2;if(v<d){d=v;index=i}}});
 if(index>=0){pick(index,zoom<8);return}
 for(let z of visible){let a=data.arr[z];for(let i=0;i<a.length;i+=2){let v=wrap(a[i]-X,L)**2+wrap(a[i+1]-Y,L)**2;if(v<d){d=v;atom=['',a[i],a[i+1],[[z,0,0]],[]]}}}
 if(atom){single=atom;fold(false);details();invalidate()}else move(X,Y,zoom)
}
let pointers=new Map(),drag=null;
canvas.onpointerdown=e=>{if(!data||e.button!==0)return;cancelAnimationFrame(raf);tour(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.offsetX,e.offsetY]);drag={x:e.offsetX,y:e.offsetY,travel:pointers.size>1?30:0}};
const pinch=()=>{let [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;
 let old=pointers.get(e.pointerId),x=e.offsetX,y=e.offsetY,dx=x-old[0],dy=y-old[1],dist=pointers.size===2?pinch():0;pointers.set(e.pointerId,[x,y]);drag.travel+=Math.hypot(dx,dy);
 if(dist>1){let [p,q]=pointers.values();zoomBy(pinch()/dist,(p[0]+q[0])/2,(p[1]+q[1])/2)}
 else{if(zoom<=base*1.012)zoom=base*1.02;cx=mod(cx-dx/zoom,data.box);cy=mod(cy+dy/zoom,data.box);invalidate()}
};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.onpointerup=e=>{if(!pointers.delete(e.pointerId))return;if(!pointers.size&&drag?.travel<=5)selectAt(e.offsetX,e.offsetY)};
canvas.onwheel=e=>{e.preventDefault();if(data){tour(false);zoomBy(Math.exp(-clip(e.deltaY,-180,180)*.004),e.offsetX,e.offsetY)}};
mini.onclick=e=>{if(!data)return;tour(false);move(e.offsetX/mini.clientWidth*data.box,(1-e.offsetY/mini.clientHeight)*data.box,Math.max(zoom,5))};
$('#plus').onclick=()=>{if(data){tour(false);zoomBy(1.6)}};
$('#minus').onclick=()=>{if(data){tour(false);zoomBy(1/1.6)}};
$('#whole').onclick=()=>{if(data){tour(false);move(data.box/2,data.box/2,base,false)}};
$('#locate').onclick=()=>{if(data){tour(false);current()[3].forEach(([z])=>visible.add(z));legend();locate()}};
$('#hide').onclick=()=>fold(true);$('#restore').onclick=()=>fold(false);
$('#full').onclick=()=>{document.body.classList.toggle('immersive');resize()};
$('#tour').onclick=()=>{if(!data)return;tour(!timer);if(timer){pick(unit+1);status('巡览不同位置的存档样本')}};
$('#next').onclick=()=>{if(data){tour(false);pick(unit+1)}};
$('#prev').onclick=()=>{if(data){tour(false);pick(unit-1)}};
canvas.onkeydown=e=>{if(!data)return;const k=e.key;if(k==='+'||k==='=')zoomBy(1.5);else if(k==='-')zoomBy(.67);else if(k==='Enter')locate();else if(k.startsWith('Arrow')){let x=+(k==='ArrowRight')-(k==='ArrowLeft'),y=+(k==='ArrowUp')-(k==='ArrowDown');move(cx+x*76/zoom,cy+y*76/zoom,zoom,false)}else return;e.preventDefault()};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#dialog').open){if(immersive())$('#full').click();else if(tab!=='sky')show('sky');else tour(false)}});
const metrics=['','持续团簇','持续接触','最大团簇','含环团簇','分支团簇','结构候选'];
function spark(j,shade){
 let a=data.stats.slice(3).filter((v,i)=>i%8===0).map(v=>v[j]),min=Math.min(...a),max=Math.max(...a);
 let points=a.map((v,i)=>i+','+(28-24*(v-min)/Math.max(1,max-min)).toFixed(2)).join(' ');
 return '<svg viewBox="0 0 '+a.length+' 32" preserveAspectRatio="none" height="32" aria-hidden="true"><polyline points="'+points+'" stroke="'+shade+'" stroke-width="1.3" fill="none" stroke-linejoin="round"/></svg>'
}
function title(k){return (feed.branches[k].version==='15.0'?'15.0':feed.branches[k].version)+'-'+k}
function meters(){
 let info=feed.branches[b],end=data.stats.at(-1),pct=data.step/info.target*100;
 $('#run').textContent=title(b)+'  ·  快照';$('#step').textContent=fmt(data.step)+' / '+fmt(info.target)+' 步';$('#percent').textContent=pct.toFixed(pct===100?0:1)+'%';$('.track div').style.width=clip(pct,0,100)+'%';$('#phase').textContent=data.step===info.target?'计算完成':'已记录';
 $('#meters').innerHTML=[0,6,4,3].map((k,i)=>'<button class="meter" data-k="'+k+'"><div><small>'+(metrics[k]||'原子总数')+'</small><b>'+fmt(k?end[k]:data.atoms)+'</b></div>'+(k?spark(k,['','#88e5ed','#bf9ff6','#e9bd78'][i]):'')+'</button>').join('');
 all('.meter').forEach(el=>el.onclick=()=>{const n=+el.dataset.k;if(!n)$('#whole').click();else if(n==6){filter=0;$('#search').value='';show('catalog')}else{show('trends');$('#chart'+n).scrollIntoView({block:'nearest'})}})
}
const filters=['全部','百万步','闭环','分支','三原子','四核以上'];
function catalog(){
 $('#types').innerHTML=filters.map((t,i)=>'<button class="'+(i===filter?'on':'')+'" data-type="'+i+'">'+t+'</button>').join('');
 all('[data-type]').forEach(v=>v.onclick=()=>{filter=+v.dataset.type;limit=24;catalog()});
 let s=$('#search').value.trim().toLowerCase(),terms=(s.match(/z[1-8]/g)||[]).map(q=>+q[1]),ids=[];
 data.units.forEach((u,i)=>{const arr=u[3].map(p=>p[0]);if(![true,u[7]===1,isRing(u),branched(u),arr.length===3,arr.length>=4][filter])return;
 if(terms.length){for(const v of terms){let j=arr.indexOf(v);if(j<0)return;arr.splice(j,1)}}else if(s&&!u[0].includes(s))return;ids.push(i)});
 $('#counts').textContent=title(b)+'　'+fmt(ids.length)+' 个候选样本 · 按实际相对坐标绘制，点选定位到原子地图';
 $('#tiles').innerHTML=ids.slice(0,limit).map(i=>{let u=data.units[i];return '<button data-idx="'+i+'" title="'+u[0]+'">'+sketch(u)+'<b>'+nameOf(u)+'</b><span>观测 '+fmt(u[5])+' 步'+(u[7]===1?' · 隔离百万步':u[6]===1?' · 隔离两万步':'')+'</span></button>'}).join('')||'<p>没有符合条件的样本，试试其他组成或清空搜索。</p>';
 $('#moreTiles').hidden=ids.length<=limit;all('[data-idx]').forEach(v=>v.onclick=()=>{show('sky');pick(+v.dataset.idx)})
}
$('#search').oninput=()=>{limit=24;catalog()};$('#moreTiles').onclick=()=>{limit+=24;catalog()};
function charts(){
 $('#charts').innerHTML=[6,4,3,5,1,2].map(k=>'<div class="chart" id="chart'+k+'"><div class="row"><strong>'+metrics[k]+'</strong><small></small></div><canvas aria-label="'+metrics[k]+'随步数变化"></canvas><div class="row"><span></span><span></span></div></div>').join('');
 const paint=(step)=>{
 all('.chart').forEach(el=>{
 const i=+el.id.slice(5),c=el.querySelector('canvas'),t=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight;c.width=w*ratio;c.height=h*ratio;t.scale(ratio,ratio);
 const m=Math.max(...db.A.stats.map(v=>v[i]),...db.B.stats.map(v=>v[i]),1),T=Math.max(db.A.step,db.B.step),X=x=>29+(w-40)*x/T,Y=y=>h-19-(h-36)*y/m;
 t.font='10px monospace';t.textAlign='left';t.fillStyle='#9eb4c7';
 for(let j of [0,.5,1]){t.fillText(Math.round(m*j),0,Y(j*m)+3);t.fillStyle='#92b5d438';t.fillRect(33,Y(j*m),w-38,1);t.fillStyle='#9eb4c7'}
 const x=X(step);t.fillRect(x,10,1,h-25);
 for(const r of b==='A'?['B','A']:['A','B']){
 let list=db[r].stats,near=list.reduce((a,v)=>Math.abs(v[0]-step)<Math.abs(a[0]-step)?v:a);
 t.strokeStyle=t.fillStyle=r==='A'?'#88e5ed':'#f9ce7d';t.globalAlpha=r===b?.96:.5;t.lineWidth=1.1;t.beginPath();list.forEach(v=>t.lineTo(X(v[0]),Y(v[i])));t.stroke();t.globalAlpha=1;
 t.beginPath();t.arc(X(near[0]),Y(near[i]),3,0,7);t.fill();
 el.querySelectorAll('span')[r==='A'?0:1].textContent=title(r)+'　'+(step>db[r].step?'暂无':fmt(near[i]));if(r===b)el.querySelector('small').textContent='第 '+fmt(near[0])+' 步';
 }
 c.onpointermove=c.onpointerdown=e=>{const f=clip((e.offsetX-29)/(w-40),0,1);paint(Math.round(T*f))};
 })
 };paint(data.step)
}
function show(next){
 if(!data)return;tour(false);tab=next;$('#more').hidden=next==='sky';$('#more').scrollTop=0;$('#catalog').hidden=next!=='catalog';$('#trends').hidden=next!=='trends';
 all('[data-tab]').forEach(x=>x.classList.toggle('on',x.dataset.tab===tab));$('.heading h1').textContent=tab==='catalog'?'结构图谱':'演化曲线';
 if(tab==='sky')invalidate();if(tab==='catalog'){limit=24;catalog()}if(tab==='trends')charts()
}
all('[data-tab]').forEach(el=>el.onclick=()=>show(el.dataset.tab));$('#selectUnit').onclick=()=>{filter=0;$('#search').value='';show('catalog')};
function branch(next){
 b=next;data=db[b];all('[data-b]').forEach(btn=>{btn.classList.toggle('on',btn.dataset.b===b);btn.textContent=title(btn.dataset.b)+(btn.dataset.b==='A'?'　封闭':'　非平衡')});
 resize();pick(0,false);locate(false);meters();show(tab)
}
all('[data-b]').forEach(el=>el.onclick=()=>{if(db[el.dataset.b])branch(el.dataset.b)});
const dialog=$('#dialog');
function popup(title,content){$('#dialog h2').textContent=title;$('#dialogContent').innerHTML=content;if(!dialog.open)dialog.showModal()}
$('#help').onclick=()=>popup('怎样观测这个宇宙','<p>拖动查看周围，滚轮或双指缩放。点击某颗原子查看归属。左侧的 Z 编号用来筛选核种。方格键切换到全景，准星键回到选中位置。自动巡览逐个跳转到真实样本。</p><p>15-A 为封闭对照，15-B 加入局域排热与随机脉冲。15.0 的两个模拟都从相同的 262,144 颗原子出发。当前平面边长 '+fmt(data?.box||2048)+'，边缘首尾相接。不同版本的密度和采样间隔可能不同。</p><p>连接代表连续采样中出现的接触。候选还须保持相同成员和连接，且孤立内能为负。隔离测试在副本中进行。能量抽查只与已计算的拆分构型比较。这些证据尚不能认定化学键类型。</p><p>地图使用存档坐标，光晕和颜色仅帮助识别原子。图谱按各结构大小单独缩放。演化曲线中的点是实际采样值。</p>');
$('#dismiss').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
const phases={fitting:'多体势拟合',validating:'独立验证中',ready:'参数已交接',running:'计算中',complete:'已完成',paused:'已暂停',stopped:'已停止',waiting:'待计算'};
function telemetry(f){
 let x=f?.telemetry;
 if(!x||!phases[x.state]||!/^\d+\.\d+$/.test(x.version))return '';
 let recent=x.state==='running'&&Date.now()-Date.parse(x.at)>1200000;
 return line('最近记录','v'+x.version+(['A','B'].includes(x.branch)?'-'+x.branch:'')+' · '+(recent?'暂未更新':phases[x.state]))+line('状态记录时间',local(x.at))+(Number.isInteger(x.step)&&Number.isInteger(x.target)?line('积分进度',fmt(x.step)+' / '+fmt(x.target)):'')+(Number.isFinite(x.gpu)?line('GPU 占用',x.gpu+'%'):'')+(Number.isFinite(x.speed)?line('记录步速',fmt(x.speed)+' 步/秒'):'')
}
function syncText(){
 const t=feed?.telemetry;
 const currentLabel=t&&/^\d+\.\d+$/.test(t.version)?'v'+t.version+(['A','B'].includes(t.branch)?'-'+t.branch:'')+' ':'';
 const progress=t?.state==='running'&&Number.isInteger(t.step)&&t.target>0?(Date.now()-Date.parse(t.at)>1200000?'进度待更新':(100*t.step/t.target).toFixed(1)+'%'):phases[t?.state];
 const label=progress?currentLabel+progress:'已同步';
 $('#sync span').textContent=!lastOK?'等待同步':!$('#sync').classList.contains('ok')?'同步中断':label+(small()?'':'　'+local(feed.published).slice(-5));
}
function syncPanel(){
 popup('数据同步',telemetry(feed)+(feed?line('地图快照','v'+title(b))+line('计算完成',local(feed.branches[b].at))+(Number.isFinite(feed.branches[b].speed)?line('全程平均速度',fmt(feed.branches[b].speed)+' 步/秒'):'')+line('观测记录',fmt(data.stats.length)+' 帧')+line('站点发布',local(feed.published)):'')+line('最近成功检查',lastOK?local(lastOK):'尚未成功')+'<p>以上时间均为北京时间。页面每分钟检查新数据。新一轮计算只更新已收到的记录，坐标在拿到新快照后切换。</p><button id="check">立即检查</button>');
 $('#check').onclick=async()=>{ $('#check').disabled=true;$('#check').textContent='检查中…';await sync(true);if(dialog.open&&$('#check'))syncPanel() }
}
$('#sync').onclick=syncPanel;
async function resource(path,binary=false){
 const r=await fetch('./data/'+path,{cache:'no-store',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('HTTP '+r.status);
 return binary?r.arrayBuffer():r.json()
}
async function load(r,meta){
 const ver='?v='+encodeURIComponent(meta.rev);
 let [d,bin]=await Promise.all([resource(r+'.json'+ver),resource(r+'.bin'+ver,true)]);
 if(d.branch!==r||d.atoms*5!==bin.byteLength||!d.units.length||d.stats.at(-1)[0]!==d.step||d.stats.at(-1)[6]!==d.units.length||!/^\d+\.\d+$/.test(meta.version))throw Error('版本不一致');
 let view=new DataView(bin),c=document.createElement('canvas');c.width=264;c.height=188;let a=c.getContext('2d');a.fillStyle='#041020';a.fillRect(0,0,264,188);d.arr={};for(const z of zs)d.arr[z]=[];
 a.fillStyle='#79b1db80';
 for(let i=0;i<bin.byteLength;i+=5){let x=view.getUint16(i,true)/32,y=view.getUint16(i+2,true)/32,z=view.getUint8(i+4);d.arr[z].push(x,y);if(i%15===0)a.fillRect(x/d.box*264,(1-y/d.box)*188,1,1)}
 for(const z of zs)d.arr[z]=new Float32Array(d.arr[z]);
 if(d.units.some(u=>!(/^[a-f0-9]{16}$/.test(u[0]))||!u[3].every(([z])=>zs.includes(z))))throw Error('数据格式异常');
 d.overview=c;return d
}
async function sync(manual=false){
 if(checking)return;checking=true;
 try{
 let f=await resource('feed.json?t='+Math.floor(Date.now()/60000)+(manual?'-'+Date.now():''));
 if(f.schema!==1||!f.branches.A||!f.branches.B)throw Error('数据格式异常');
 let fresh=['A','B'].filter(k=>!db[k]||feed?.branches[k]?.rev!==f.branches[k].rev);
 let sets=await Promise.all(fresh.map(k=>load(k,f.branches[k])));
 let previous=feed;feed=f;fresh.forEach((k,i)=>db[k]=sets[i]);if(fresh.includes(b))branch(b);else if(tab==='trends'&&fresh.length)charts();
 lastOK=Date.now();$('#sync').classList.add('ok');syncText();
 if(dialog.open&&$('#check')&&!manual)syncPanel();if(!previous)status('');else if(previous.revision!==f.revision)status('实验数据已更新');else if(manual)status('已是最新记录')
 }catch(e){console.error(e);$('#sync').classList.remove('ok');syncText();status(data?'暂时无法同步，保留上次存档':'数据未载入，点右上角重试',data?4000:0)}
 finally{checking=false}
}
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},60000);sync()
