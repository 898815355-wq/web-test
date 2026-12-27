"use strict";
(()=>{
 const by=id=>document.getElementById(id),canvas=by('scene'),ctx=canvas.getContext('2d',{alpha:false});
 const pressed=new Set(),touches=new Map(),hold=id=>pressed.has(id)||[...touches.values()].includes(id);
 const savedKey='sg.whitepeanut.field.v2',nickname='白白的花生',clamp=Terrain.clamp;
 let maps=new Map(),map,player,images=[],gateImage,hero='peanut',clips={},standing,loading=true;
 let W,H,st=0,last=0,active=-1,animTime=0,attack=null,sequence=0,gate,camY,noticeTimer;
 let looks=['peanut',...ClientRoster],page=0,listToken=0,changeId=0,frame=0;
 const current=()=>document.querySelector('dialog[open]');
 const src=(id,n)=>PkgActor.known(id)?PkgActor.load(id,n):NativeLooks.load(id,n);
 const usable=id=>PkgActor.known(id)||NativeLooks.ready(id);
 function notice(text){
  by('toast').textContent=text;by('toast').hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>by('toast').hidden=true,3000)
 }
 function save(){
  if(!map||!player||loading)return;
  try{sessionStorage.setItem(savedKey,JSON.stringify({map:map.id,hero,x:player.x,y:player.y}))}catch{}
 }
 function recall(){
  try{return JSON.parse(sessionStorage.getItem(savedKey))||{}}catch{return {}}
 }
 function clear(){
  pressed.clear();touches.clear();
  for(const b of document.querySelectorAll('.round'))b.classList.remove('pressed')
 }
 function image(url){
  return new Promise((ok,no)=>{
   const im=new Image();im.onload=()=>ok(im);im.onerror=()=>no(Error('无法读取 '+url));im.src='playmaps/'+url
  })
 }
 function portrait(){
  const c=by('face'),g=c.getContext('2d'),[x,y,w]=hero==='peanut'?[-24,-107,47]:standing.box;
  g.clearRect(0,0,c.width,c.height);
  const scale=Math.min(2.65,142/Math.min(w,56));
  PkgActor.show(g,standing,hero==='peanut'?3:0,70-(x+w/2)*scale,1-y*scale,scale,1)
 }
 async function dress(id){
  if(!usable(id))throw Error('请先读取对应的本机资源');
  const token=++changeId,actions=id==='peanut'?[0,3,5,6,7,22,23,24,25,26,58,59]:PackedActions[id]||NativeLooks.actions(id);
  const next={};for(const n of [0,3,5,6,22,23,24,25,26,58,59])if(actions.includes(n))next[n]=src(id,n);
  const base=await next[0].ready;
  if(changeId!==token)return;
  if(!base?.images)throw Error('角色图层载入失败');
  hero=id;standing=base;clips=next;portrait();active=-1;attack=null;sequence=0;
  Promise.all(Object.values(next).map(r=>r.ready)).then(rows=>{
   if(token===changeId&&rows.some(x=>!x.images))notice('部分动作载入失败，请重新选择外观')
  });
  save()
 }
 function resize(){
  const width=Math.max(1,window.innerWidth),height=Math.max(1,window.innerHeight),dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  const size=width<height?Math.max(365,Math.min(670,width*1.08)):clamp(height*1.15,445,805);
  const zoom=Math.max(width/(map?.w||4000),height/(map?.h||1800),width<height?width/size:height/size);
  W=Math.round(width/zoom);H=Math.round(height/zoom);
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);camY=undefined;Quick.fit();
  // Changing orientation clears the canvas while dialogs pause the game loop.
  if(!loading&&map&&player&&standing?.images&&current())draw(st)
 }
 function loader(message,failure=false){
  loading=true;clear();by('loader').hidden=false;by('loadingText').textContent=message;by('retry').hidden=!failure
 }
 async function enter(m,from,pos){
  loader('正在载入 '+m.name+'…');cancelAnimationFrame(frame);
  images.length=0;gate=null;by('portal').hidden=true;attack=null;
  try{
   const p=Terrain.place(m,from,pos);
   const [next]=await Promise.all([Promise.all(m.layers.map(async l=>{
    const im=await image(l.file);if(!l.patch)return im;
    const patch=await image(l.patch.file),c=document.createElement('canvas');c.width=l.w;c.height=l.h;
    const cx=c.getContext('2d');cx.drawImage(im,0,0);
    l.patch.areas.forEach(([x,y,w,h],i)=>{cx.clearRect(x,y,w,h);cx.drawImage(patch,(i%8)*128,Math.floor(i/8)*64,w,h,x,y,w,h)});
    return c
   })),Field.set(m)]);
   map=m;player=p;images=next;
   by('mapName').textContent=m.name+([79,80].includes(m.id)?' · '+m.id:'');by('mini').src='./pkg/minis/'+m.mini;
   by('mini').alt=m.name;window.MapMusic?.enter(m.id);by('overlay').hidden=false;
   resize();last=0;active=-1;st=0;sequence=0;loading=false;
   Field.tick(0,player,null);updateGate();tracking();draw(0);by('loader').hidden=true;frame=requestAnimationFrame(tick);save()
  }catch(e){
   loader('地图未能载入，请重试。',true);by('retry').onclick=()=>enter(m,from,pos);console.error(e)
  }
 }
 function travel(){
  if(!gate||loading)return;
  const dest=maps.get(gate.target);
  if(!dest)return notice('该目的地暂未接入');
  enter(dest,map.id)
 }
 function updateGate(){
  const next=Terrain.door(map,player);
  if(next!==gate){
   gate=next;by('portal').hidden=!gate;
   if(gate)by('portal').textContent=gate.label+(maps.has(gate.target)?'　↑':'（暂未接入）')
  }
  const canClimb=!!player.climb||!!Terrain.ladder(map,player,-1);
  by('climb').hidden=!canClimb&&!hold('climb');
  by('drop').hidden=!hold('drop')&&!(player.climb||Terrain.ladder(map,player,1)||player.floor&&map.lines.some(l=>l[4]===2&&l[1]>player.y+12&&player.x>=l[0]&&player.x<=l[2]))
 }
 function strike(look){
  if(!player||attack||player.climb||loading||current())return;
  const n=22+sequence%3,r=clips[n];
  if(!r?.images){
   if(!r||r.failed)return notice('该动作未载入');
   const area=map,actor=hero;
   r.ready.then(()=>{if(area===map&&actor===hero&&!attack&&!current()&&r.images)strike(look)});
   return
  }
  Field.aim(player,look);sequence++;
  const contact=r.frames.slice(0,Math.ceil(r.frames.length/2)).reduce((a,v)=>a+v[0],0);
  attack={n,until:st+r.total,impact:st+contact,reach:Math.max(94,r.box[0]+r.box[2]+36)};active=-1
 }
 function cast(move){
  if(!player||player.climb||attack||loading||current())return false;
  if(!move){strike();return true}
  const seq=move.actions.filter(v=>v[1]>0);
  const total=seq.reduce((last,v)=>Math.max(last,v[2]+v[1]),0);
  const activePart=seq.at(-1);
  const n=seq[0]?.[0];
  if(!total||!clips[n]?.images&&!clips[22]?.images){notice('动作载入中');return false}
  Field.aim(player,null,move.reach);
  attack={n:clips[n]?.images?n:22,until:st+total,impact:st+activePart[2]+activePart[1]*.5,reach:move.reach,area:move.area,move,seq,begin:st};
  active=-1;return true
 }
 function draw(t){
  const p=player,m=map;
  const x=Math.round(clamp(p.x-W*.5,0,Math.max(0,m.w-W)));
  const follow=clamp(p.y-H*.68,0,Math.max(0,m.h-H));
  camY=camY===undefined?follow:camY+(follow-camY)*.16;
  const y=Math.round(camY);
  ctx.fillStyle='#172f3a';ctx.fillRect(0,0,W,H);
  for(let j=0;j<images.length;j++){
   const l=m.layers[j],art=images[j];
   const z=l.a?1:Math.max(1,W/l.w,H/l.h),lw=Math.round(l.w*z),lh=Math.round(l.h*z);
   const xx=Math.round((lw-W)*x/Math.max(1,m.w-W)),yy=Math.round((lh-H)*y/Math.max(1,m.h-H));
   ctx.imageSmoothingEnabled=z!==1;
   ctx.drawImage(art,-xx,-yy,lw,lh);
   if(!l.a)continue;
   for(const g of m.portals||[]){
    if(g.x+128<x||g.x>x+W||g.y+g.h<y||g.y>y+H)continue;
    ctx.drawImage(gateImage,128*(Math.floor(t/g.dt)%15),g.sy,128,g.h,g.x-x,g.y-y,128,g.h)
   }
   Field.draw(ctx,x,y,W,H,t,p);
   const segment=attack?.seq?.find(a=>t-attack.begin<a[1]+a[2]&&t-attack.begin>=a[2]);
   const n=segment&&clips[segment[0]]?.images?segment[0]:attack?attack.n:p.climb?6:!p.floor?5:p.run?3:0;
   if(active!==n){active=n;animTime=t}
   const rec=clips[n]?.images?clips[n]:standing;
   let elapsed=segment?Math.max(0,(t-attack.begin-segment[2])*rec.total/segment[1]):t-animTime;
   if(n===5||n>=22)elapsed=Math.min(rec.total-1,elapsed);
   if(n===6&&!hold('climb')&&!hold('drop'))elapsed=0;
   if(n===0&&hero==='peanut')elapsed=t+599;
   PkgActor.show(ctx,rec,PkgActor.frameAt(rec,elapsed),p.x-x,p.y-y,1,p.dir);
   Field.companion(ctx,p,n,t,elapsed,x,y);
   nameplate(Math.round(p.x-x),Math.round(p.y-y));
   if(attack?.move){
    ctx.save();ctx.textAlign='center';ctx.font='bold 14px "Microsoft YaHei",sans-serif';
    ctx.strokeStyle='#102334';ctx.lineWidth=3;ctx.fillStyle='#fff29d';
    ctx.strokeText(attack.move.name,p.x-x,p.y-y-124);ctx.fillText(attack.move.name,p.x-x,p.y-y-124);ctx.restore()
   }
  }
  by('pin').style.left=100*p.x/m.w+'%';by('pin').style.top=100*p.y/m.h+'%'
 }
 function tick(now){
  if(loading)return;
  frame=requestAnimationFrame(tick);
  const dt=last?Math.min(65,now-last):0;last=now;
  if(current()||document.hidden)return;
  st+=dt;
  if(attack&&st>=attack.until){Field.tick(st,player,attack);attack=null}
  if(hold('attack'))strike();
  let dx=+hold('right')- +hold('left'),dy=+hold('drop')- +hold('climb');
  for(let r=dt;r>0;r-=8)Terrain.step(map,player,attack?0:dx,attack?0:dy,Math.min(8,r)*.001);
  Field.tick(st,player,attack);updateGate();tracking();draw(st)
 }
 function start(key){
  if(key==='jump'&&!attack)Terrain.jump(player);
  if(key==='attack')strike();
  if(key==='climb'&&gate)travel()
 }
 function wire(){
  for(const b of document.querySelectorAll('.round')){
   b.addEventListener('pointerdown',e=>{
    if(loading||current())return;
    e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.id);b.classList.add('pressed');start(b.id)
   });
   const up=e=>{touches.delete(e.pointerId);if(!hold(b.id))b.classList.remove('pressed')};
   for(const ev of ['pointercancel','lostpointercapture','pointerup'])b.addEventListener(ev,up);
   b.addEventListener('click',e=>{if(!e.detail&&!loading&&!current()&&['jump','attack'].includes(b.id))start(b.id)})
  }
  const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'climb',KeyW:'climb',ArrowDown:'drop',KeyS:'drop',Space:'jump',KeyJ:'attack'};
  canvas.addEventListener('pointerup',e=>{
   if(loading||current())return;
   const r=canvas.getBoundingClientRect(),unit=Field.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
   if(unit)approach(unit)
  });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  by('chat').onclick=()=>approach(Field.nearest(player));
  by('follow').onclick=()=>{const t=Tasks.pin();if(t)go(t.map,t.name,t.monster);else panel('quests')};
  Quick.mount(cast,panel);window.MapMusic?.mount(by('bgmSettings'));
  const views={F1:'role',F2:'inventory',F3:'skills',F5:'quests',F7:'menu',F10:'ghost',KeyM:'maps',KeyB:'beast',KeyK:'mix',Escape:'menu'};
  addEventListener('keydown',e=>{
   if(loading||current()||e.metaKey||e.ctrlKey||e.altKey)return;
   if(views[e.code]){e.preventDefault();if(!e.repeat)panel(views[e.code]);return}
   if(e.code==='Tab'){e.preventDefault();if(!e.repeat)Field.lock(player);return}
   if(e.code==='KeyZ'||e.code==='KeyX'){e.preventDefault();if(!e.repeat)Quick.change(e.code==='KeyZ'?-1:1);return}
   const n=e.code.startsWith('Key')?Quick.keys.indexOf(e.code.slice(3)):-1;
   if(n>=0&&Quick.client()){e.preventDefault();if(!e.repeat)Quick.use(n);return}
   if(e.code==='KeyQ'){panel('quests');return}
   if(e.code==='KeyE'||e.code==='Backquote'){approach(Field.nearest(player));return}
   const key=keys[e.code];
   if(key){e.preventDefault();if(!e.repeat){pressed.add(key);start(key)}}
  });
  addEventListener('keyup',e=>pressed.delete(keys[e.code]));
  addEventListener('resize',resize);addEventListener('pagehide',save);
  addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{clear();save();last=0});
  by('portal').onclick=travel;
  for(const [btn,name] of Object.entries({outfit:'wardrobe',area:'maps'}))by(btn).onclick=()=>panel(name);
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>panel(b.dataset.view);
  for(const d of [by('maps'),by('menu'),by('role'),by('skillPanel'),by('wardrobe')]){
   d.querySelector('.close').onclick=()=>d.close();
   d.addEventListener('click',e=>{
    const r=d.getBoundingClientRect();
    if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
   })
  }
  by('prev').onclick=()=>showLooks(page-1);by('next').onclick=()=>showLooks(page+1);
  for(const s of ['gender','range','find'])by(s).oninput=()=>showLooks(0);
  by('link').onclick=()=>by('packs').click();
  by('packs').onchange=async e=>{
   const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
   by('link').disabled=true;by('tip').textContent='正在核对资源包…';
   try{
    const linked=await NativeLooks.connect(files);
    by('tip').textContent='已读取 '+linked.join('、');showLooks(page)
   }catch(error){by('tip').textContent=error.message}
   finally{by('link').disabled=false}
  }
 }

 function panel(name){
  if(loading)return;
  clear();save();current()?.close();
  if(name==='quests')return Tasks.open();
  if(['inventory','equip','mix','sets'].includes(name))return Craft.open(name==='inventory'?'items':name==='equip'?'workshop':name);
  if(name==='beast')return Beast19.open();
  if(name==='ghost')return Spirits.open(name);
  if(name==='skills'){Quick.picker();by('skillPanel').showModal();return}
  if(['heart','arts'].includes(name))return Talent.open(name==='arts'?'arts':'skills');
  if(name==='peanut')return dress('peanut').then(()=>notice(nickname)).catch(e=>notice(e.message));
  if(name==='role'){
   const head=by('profileHead'),g=head.getContext('2d');g.clearRect(0,0,140,140);g.drawImage(by('face'),0,0);
   const picked=Talent.active(),gear=Craft.equipped();
   by('wearing').textContent=[nickname,picked.job,picked.style,picked.book,...gear,...Beast19.summary()].filter(Boolean).join(' · ')
  }
  by(name).showModal();
  if(name==='maps'){
   const places=by('places');places.replaceChildren();
   for(const m of maps.values()){
    const b=document.createElement('button'),img=document.createElement('img');
    img.src='./pkg/minis/'+m.mini;img.alt='';b.append(img,m.name+([80,79].includes(m.id)?' · '+m.id:''));
    b.setAttribute('aria-current',String(m.id===map.id));
    b.onclick=()=>{by('maps').close();if(m.id!==map.id)enter(m,null,spawn(m.id))};
    places.append(b)
   }
   const info=by('placeInfo');info.replaceChildren();
   const row=(tag,s)=>{const el=document.createElement(tag);el.textContent=s;info.append(el)};
   row('h3',map.name+'　'+Math.round(player.x)+' , '+Math.round(player.y));
   row('p',map.gates.map(g=>g.label+(maps.has(g.target)?'':'（暂未接入）')).join('　'));
   for(const [label]of Field.npcs(map.id)){
    const b=document.createElement('button');b.textContent=label;b.className='border';b.onclick=()=>go(map.id,label);info.append(b)
   }
  }
  if(name==='wardrobe'){
   if(!by('tip').textContent)by('tip').textContent='蓝框可预览。完整动作需在本机选择 objects2.pkg、objects3.pkg 和 objects4.pkg。';
   showLooks(page)
  }
 }
 function showLooks(target){
  const token=++listToken,query=by('find').value.trim().toLowerCase(),sex=by('gender').value;
  const ids=looks.filter(id=>(!sex||id.startsWith(sex+'_')||sex==='female'&&id==='peanut')&&(!query||id.includes(query)||id==='peanut'&&nickname.includes(query))&&(by('range').value!=='ready'||usable(id)));
  const max=Math.max(1,Math.ceil(ids.length/12));
  page=clamp(target,0,max-1);
  by('prev').disabled=!page;by('next').disabled=page===max-1;
  by('count').textContent=ids.length+' 套　'+(page+1)+' / '+max;
  const parent=by('options');parent.replaceChildren();
  if(!ids.length)parent.textContent='没有匹配的编号';
  const jobs=[];
  for(const id of ids.slice(page*12,page*12+12)){
   const b=document.createElement('button'),c=document.createElement('canvas');
   b.dataset.local=String(!usable(id));b.setAttribute('aria-current',String(id===hero));
   b.append(c,id==='peanut'?nickname:(id.startsWith('male')?'男 ':'女 ')+id.split('_')[1]);parent.append(b);
   b.onclick=async()=>{
    if(!usable(id)){
     by('tip').textContent='此套动作需选择 objects2.pkg、objects3.pkg 和 objects4.pkg，仅在本机读取。';
     by('link').focus();return
    }
    try{await dress(id);by('wardrobe').close()}catch(error){by('tip').textContent=error.message}
   };
   jobs.push(async()=>{
    const rec=await src(id,0).ready;
    if(!rec.images||token!==listToken||!c.isConnected)return;
    const w=c.width=c.clientWidth*2,h=c.height=c.clientHeight*2,[x,y,width,height]=rec.box;
    const scale=Math.min(w/width,h/height)*.97;
    PkgActor.show(c.getContext('2d'),rec,0,w/2-scale*(x+width/2),h/2-scale*(y+height/2),scale,1)
   })
  }
  async function fill(){while(token===listToken&&jobs.length)await jobs.shift()()}
  for(let i=0;i<3;i++)fill()
 }
 async function boot(){
  loader('正在载入地图…');
  try{
   const [data,portal]=await Promise.all([fetch('playmap.json?v=15').then(r=>r.json()),image('portal.webp'),Field.init()]);
   maps=new Map(data.map(m=>[m.id,m]));gateImage=portal;
   const saved=recall(),requested=location.hash.match(/^#wardrobe\/((?:male|female)_\d+)$/)?.[1];
   const pick=requested||saved.hero;
   if(requested)history.replaceState(null,'',location.pathname+location.search);
   const chosen=PkgActor.known(pick)?pick:'peanut';
   await dress(chosen);
   const pos=maps.has(saved.map)&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)?[saved.x,saved.y]:null;
   const origin=maps.get(saved.map)||maps.get(3);await enter(origin,null,pos||spawn(origin.id));
   const openBeastLink=()=>{
    if(loading||location.hash!=='#beast')return;
    history.replaceState(null,'',location.pathname+location.search);
    panel('beast')
   };
   openBeastLink();addEventListener('hashchange',openBeastLink);
   NativeLooks.init().then(ids=>{
    looks=['peanut',...ClientRoster,...ids];
    if(by('wardrobe').open)showLooks(page);
    if(ids.includes(pick))notice('已返回地图。使用上一套外观需重新选择本机资源。')
   }).catch(()=>{by('tip').textContent='本机资源索引暂时无法读取。'})
  }catch(error){loader('资源载入失败，请重试。',true);by('retry').onclick=boot;console.error(error)}
 }
 const tables=new Map();
 function data(k){
  if(!tables.has(k)){
   const job=k==='ui'?fetch('pkg/ui.json').then(r=>r.json()):fetch('pkg/'+k+'.bin').then(readSG);
   tables.set(k,job);job.catch(()=>tables.delete(k))
  }
  return tables.get(k)
 }
 function nameplate(mx,my){
  ctx.save();
  ctx.textAlign='center';ctx.lineWidth=2.7;ctx.lineJoin='round';ctx.strokeStyle='#122323';
  const label=(name,x,y)=>{ctx.strokeText(name,x,y);ctx.fillText(name,x,y)};
  ctx.font='bold 13px "Microsoft YaHei",sans-serif';
  if(hero==='peanut'){
   ctx.fillStyle='#ffedb6d4';ctx.fillRect(mx-37,my-144,74,19);
   ctx.strokeStyle='#98561a';ctx.lineWidth=1;
   ctx.setLineDash?.([2,2]);ctx.strokeRect(mx-37.5,my-144.5,75,19);ctx.setLineDash?.([]);
   ctx.lineWidth=3;ctx.strokeStyle='#242123';ctx.fillStyle='#fff';label('盖世无双',mx,my-130)
  }
  ctx.fillStyle='#a2dfcd9e';ctx.fillRect(mx-59,my+14,118,19);
  ctx.fillStyle='#1b3542';ctx.fillRect(mx-59,my+14,21,19);ctx.strokeStyle='#163944';ctx.lineWidth=1;
  ctx.strokeRect(mx-59.5,my+14.5,118,19);
  ctx.lineWidth=2.5;ctx.fillStyle='#ffdd73';label('蜀',mx-49,my+28);
  ctx.fillStyle='#fff';ctx.strokeStyle='#0d1718';label(nickname,mx+7,my+28);
  ctx.restore()
 }
 function spawn(id){
  return ({3:[2841,912],23:[1925,1090],24:[1950,900],2:[381,990],80:[4940,1000],1:[375,980],79:[375,980],8:[235,300],9:[237,350],25:[1247,1110],26:[699,410]})[id]
 }
 function tracking(){
  const dest=Tasks.pin(),who=Field.nearest(player),follow=by('follow');
  const title=dest?.title||'任务',sub=dest?.text||'查看任务';
  if(follow.firstElementChild.textContent!==title)follow.firstElementChild.textContent=title;
  if(follow.lastElementChild.textContent!==sub)follow.lastElementChild.textContent=sub;
  const talk=by('chat');talk.hidden=!who;
  if(who&&talk.textContent!=='对话 · '+who.name)talk.textContent='对话 · '+who.name
 }
 function approach(target){
  if(!target||loading||current())return;
  const fighter=!!target.spec;
  const dx=target.x-player.x;
  if(Math.abs(dx)>(fighter?85:135)||Math.abs(target.y-player.y)>50){
   const side=dx>=0?1:-1;
   for(const off of (fighter?[59,-59,30,0]:[118,-118,82,-82,0])){
    const x=clamp(target.x-side*off,5,map.w-10),ground=Terrain.near(map,x,target.y);
    if(ground&&Math.abs(ground[0]-target.y)<40){
     player=Terrain.place(map,null,[x,ground[0]]);camY=undefined;break
    }
   }
  }
  player.dir=target.x>player.x?1:-1;
  if(fighter){strike(target);return}
  clear();attack=null;save();Field.tick(st,player,null);updateGate();tracking();draw(st);
  Field.interact(target)
 }
 async function go(mapId,npc,monster){
  if(loading)return;
  current()?.close();clear();
  const dest=maps.get(Number(mapId));
  if(!dest)return notice('尚未接入该地图');
  if(map!==dest)await enter(dest,null,spawn(dest.id));
  if(loading)return;
  const target=Field.find(map,npc,monster,player);
  if(!target)return notice('此目标暂时无法定位');
  approach(target)
 }
 window.SG={go,panel,drawStanding(canvas,t){
   if(!standing?.images||!standing?.box)return;
   const [x,y,w,h]=standing.box,scale=Math.min(canvas.width/w,canvas.height/h,2);
   const g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);
   PkgActor.show(g,standing,PkgActor.frameAt(standing,t),canvas.width/2-(x+w/2)*scale,canvas.height-(y+h)*scale,scale,1)
  },data,notify:notice,map:()=>map?.id,count:id=>Craft.count(id),take:(id,n)=>Craft.take(id,n),give:(id,name,n)=>Craft.give(id,name,n)};

 wire();boot()
})();
