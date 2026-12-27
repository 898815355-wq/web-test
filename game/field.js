"use strict";
// Map IDs and named actors from the quest steps. Some spawns only have a grid or shop reference.
const Field=(()=>{
 const people={
  2:[['诸葛亮',6,255,990],['廖化',87,735,990]],
  80:[['廖化',87,5050,1000]],
  3:[['法正',83,2965,920],['千货商',102,2600,920],['古书商人',99,1350,570],['装备商人',110,754,1170],['廖化',87,4320,630],['周仓',146,3380,920],['张松',85,2860,480],['简雍',94,2100,860],['神秘老者',1,2260,1080],['沈百万',178,1810,860],['裁缝大妈',93,2130,1320],['寄管小妖',106,3430,1320]],
  23:[['诸葛亮',6,2050,1090],['刘备',140,2030,460],['杨仪',85,750,940],['李严',97,2528,1620],['四方巡查史',86,1710,1620],['黄月英',101,2330,1230],['驿站马夫',124,3100,910],['护军将军',103,2660,590],['许劭',147,1500,590]],
  24:[['千货商',102,4350,820],['千货商行执事',107,4050,900],['诰令司书丞',85,2435,900],['驿站马夫',124,1810,900]],
  26:[['蜀兵甲',124,240,410],['蜀兵乙',125,825,410]]
 };
 let habitat,campaign,sheets,ready,here,cast=[],mobs=[],cache=new Map(),view=null,buddy,focus,partner,clock=0;
 const actor=(kind,num)=>kind+'_'+String(num).padStart(4,'0');
 const npcs=id=>people[id]||[];
 function rec(id,n){
  const k=id+'-'+n;
  if(!cache.has(k))cache.set(k,PkgActor.load(id,n));
  return cache.get(k)
 }
 async function init(){
  const [q,h,info]=await Promise.all(['campaign','habitats','encounters'].map(k=>fetch(k+'.json').then(r=>r.json())));
  PkgActor.register(info.sets);sheets=new Map(info.sets.map(r=>[r.id,r.actions]));
  campaign=q;habitat=h;
  Tasks.start(q);
  buddy='mon_7395';
  await rec(buddy,0).ready;
  if(!rec(buddy,0).images)throw Error('随行角色未能载入');
  ready=true
 }
 function create(m){
  const scene=[];
  for(const area of habitat.maps[m.id]||[]){
   const ways=area.roads.map(n=>m.lines.find(l=>l[5]===n)).filter(l=>l&&l[4]!==8);
   const units=[];
   for(const [key,count]of area.entries){
    const spec=habitat.mobs[key];if(!spec?.model)continue;
    for(let j=0;j<count;j++)units.push(spec)
   }
   if(!ways.length)continue;
   const lengths=ways.map(l=>Math.abs(l[2]-l[0])),span=lengths.reduce((x,y)=>x+y,0);
   units.forEach((spec,i)=>{
    let at=(i+.5)*span/units.length,k=0;
    while(at>lengths[k]&&k<ways.length-1)at-=lengths[k++];
    const line=ways[k],x=Math.min(line[0],line[2])+at;
    const y=line[1]+(line[3]-line[1])*(x-line[0])/(line[2]-line[0]),model=actor('mon',spec.model);
    if(!sheets.has(model))return;
    const room=Math.min(at,lengths[k]-at,span/units.length*.35);
    scene.push({model,spec,x,y,base:x,line,room,dir:i%2?1:-1,offset:scene.length*293})
   })
  }
  return scene
 }
 async function set(m){
  here=m;focus=null;partner=null;clock=0;view=null;
  cache=new Map();mobs=create(m);
  cast=npcs(m.id).map(([name,id,x,h])=>{
   const land=Terrain.near(m,x,h);return {name,x,y:land?.[0]??h,model:actor('npc',id)}
  });
  const models=new Set([...mobs,...cast].map(u=>u.model));
  const base=Array.from(models).map(k=>rec(k,0).ready);
  base.push(rec(buddy,0).ready);
  await Promise.all(base);
  for(const k of [...models,buddy])if(sheets.has(k))for(const n of sheets.get(k))if(n)rec(k,n)
 }
 function text(c,str,x,y,col,px=14){
  c.font='bold '+px+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.lineJoin='round';c.lineWidth=3;
  c.strokeStyle='#101e2b';c.fillStyle=col;c.strokeText(str,x,y);c.fillText(str,x,y)
 }
 function show(ctx,id,n,t,x,y,dir,once=false){
  const clip=rec(id,n),r=clip.images?clip:rec(id,0);
  if(!r.images)return;
  PkgActor.show(ctx,r,PkgActor.frameAt(r,once?Math.min(t,r.total-1):t),x,y,1,dir);
  return r
 }
 function tick(t,p,attack){
  const diff=Math.min(60,t-clock);clock=t;
  for(const u of mobs){
   if(u.dead)continue;
   if(u.hit!=null){
    if(t-u.hit>u.span)u.dead=true;
    continue
   }
   if(t<u.stone23){u.swing=null;continue}const dx=p.x-u.x,dy=Math.abs(p.y-u.y);
   if(u.swing&&u.swing.until<=t)u.swing=null;
   const walk=rec(u.model,2);
   const nearby=Math.abs(dx)<65&&dy<55;
   if(!nearby&&!u.swing){
    const osc=(t+u.offset)/Math.max(500,walk.total||900);
    u.x=u.base+Math.sin(osc)*u.room;
    const l=u.line;
    u.y=l[1]+(u.x-l[0])*(l[3]-l[1])/(l[2]-l[0]);
    u.dir=Math.cos(osc)>=0?1:-1
   }else{
    u.dir=dx<0?-1:1;
    const anim=sheets.get(u.model).find(v=>v>=20);
    if(!u.swing&&anim&&rec(u.model,anim).images)u.swing={n:anim,start:t,until:t+rec(u.model,anim).total};
    // Existing map actors have no attack table or player HP pool. Resolve a
    // single melee contact as relative mitigation, without assuming damage.
    if(nearby&&u.swing&&!u.swing.resolved&&t>=(u.swing.start+u.swing.until)/2){
     u.swing.resolved=true;
     const r=window.Gear32?.receive?.({type:'physical',amount:100},t);
     if(r?.reduction){
      p.guard35={until:t+760,text:r.dodged?'闪避 · 灵动':'物理减伤 '+r.reduction+'%'+(r.events.length?' · '+r.events.join(' '):'')}
     }
    }
   }
  }
  if(attack&&!attack.hit&&t>=attack.impact){
   attack.hit=true;
   const list=mobs.filter(u=>!u.dead&&u.hit==null&&Math.abs(p.y-u.y)<=65&&
    (u.x-p.x)*p.dir>=-23&&(u.x-p.x)*p.dir<=attack.reach).sort((a,b)=>Math.abs(p.x-a.x)-Math.abs(p.x-b.x));
   for(const target of (attack.area?list:(list.includes(focus)?[focus]:list.slice(0,1)))){
    if(window.Beast19?.fight&&!Beast19.fight(target,t))continue;
    target.hit=t;target.swing=null;
    target.span=[7,8,9].reduce((total,n)=>total+(rec(target.model,n).total||0),0);
    focus=null;
    if(target.spec.id!=null)Tasks.kill(target.spec.id,here.id);
    if(target.spec.questItem&&here.id===801&&Tasks.needsItem(301)&&!SG.count(301)){
     SG.give(301,'黄巾腰牌',1);SG.notify('黄巾腰牌 × 1')
    }
   }
  }
  if(!partner)partner={x:p.x+50*p.dir,y:p.y};
  const targetX=p.x+50*p.dir;
  if(Math.abs(partner.x-p.x)>275||Math.abs(p.y-partner.y)>270){partner.x=targetX;partner.y=p.y}
  const k=1-Math.exp(-diff/86);
  partner.x+=(targetX-partner.x)*k;partner.y+=(p.y-partner.y)*k;
  partner.dir=p.dir
 }
 function draw(ctx,x,y,w,h,t,p){
  const tags=[];
  view={x,y,w,h};ctx.save();
  if(p.guard35?.until>t)text(ctx,p.guard35.text,Math.round(p.x-x),Math.round(p.y-y)-146,'#95faff',14);
  for(const u of mobs){
   const sx=Math.round(u.x-x),sy=Math.round(u.y-y);
   if(u.dead||sx<-110||sx>w+110||sy<-45||sy>h+135)continue;
   let a=u.swing?u.swing.n:2,elapsed=u.swing?t-u.swing.start:t+u.offset;
   if(u.hit!=null){
    elapsed=t-u.hit;
    for(const hit of [7,8,9]){
     a=hit;const duration=rec(u.model,a).total||0;
     if(elapsed<duration)break;
     elapsed-=duration
    }
   }
   if(u.hit==null)Scene58.shade(ctx,sx,sy,28);
   const r=show(ctx,u.model,a,elapsed,sx,sy,u.dir,u.hit!=null);
   if(r&&u.hit==null)tags.push({name:u.spec.name,sx,sy:sy+Math.min(r.box[1],-45)-6,focus:focus===u});
   window.Beast19?.drawFight?.(ctx,u,sx,sy,t)
  }
  for(const u of cast){
   const sx=Math.round(u.x-x),sy=Math.round(u.y-y);
   if(sx<-120||sx>w+120||sy<0||sy>h+160)continue;
   Scene58.shade(ctx,sx,sy,34);
   const r=show(ctx,u.model,0,t,sx,sy,p.x>u.x?1:-1);
   const top=sy+(r?.box[1]||-96),mark=Tasks.mark(here.id,u.name);
   tags.push({name:u.name,sx,sy:top-8,mark,npc:true})
  }
  ctx.restore();return tags
 }
 function companion(ctx,p,n,t,elapsed,x,y){
  const a=sheets.get(buddy).includes(n)?n:0;
  if(!partner)partner={x:p.x+p.dir*50,y:p.y,dir:p.dir};
  if(!window.Beast19?.active?.()&&window.Beast19?.defaultBuddy?.()!==false)show(ctx,buddy,a,a===0?t+599:elapsed,partner.x-x,partner.y-y,p.dir);
  Spirits.draw(ctx,{x:p.x-x,y:p.y-y,dir:p.dir},t);
  window.Beast19?.draw?.(ctx,{x:p.x-x,y:p.y-y,dir:p.dir},t)
 }
 function interact(u){
  if(!u)return;
  if(Tasks.talk(here.id,u.name))return;
  if(u.name==='装备商人')return Craft.open('equip');
  if(u.name==='千货商'||u.name==='千货商行执事')return Craft.open('mix');
  if(u.name==='古书商人')return Talent.open('arts');
  if(u.name==='寄管小妖')return Craft.open('bag');
  Tasks.open()
 }
 function find(m,name,monster,p){
  if(monster){
   const active=mobs.filter(u=>(u.spec.id===monster||monster===615&&u.spec.questItem===301)&&!u.dead&&u.hit==null);
   const best=active.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
   if(best)return best;
   const group=create(m).filter(u=>(u.spec.id===monster||monster===615&&u.spec.questItem===301));
   if(group.length){mobs=mobs.filter(u=>!(u.spec.id===monster||monster===615&&u.spec.questItem===301)).concat(group);return group[0]}
  }
  return cast.find(u=>u.name===name)
 }
 function pick(x,y){
  if(!view)return;
  const wx=view.x+view.w*x,wy=view.y+view.h*y;
  const set=[...cast,...mobs].filter(u=>!u.dead&&u.hit==null&&Math.abs(u.x-wx)<46&&wy<u.y+16&&wy>u.y+(rec(u.model,0).box?.[1]||-80)-56);
  return set.sort((a,b)=>Math.hypot(a.x-wx,a.y-wy-42)-Math.hypot(b.x-wx,b.y-wy-42))[0]
 }
 function nearest(p){
  return cast.filter(u=>Math.abs(u.x-p.x)<136&&Math.abs(u.y-p.y)<62)
   .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]
 }
 function lock(p){
  const alive=mobs.filter(u=>!u.dead&&u.hit==null&&(!view||u.x>=view.x&&u.x<view.x+view.w&&u.y>=view.y&&u.y<=view.y+view.h))
   .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
  focus=alive[(alive.indexOf(focus)+1)%alive.length];
  if(focus)p.dir=focus.x>p.x?1:-1
 }
 function aim(p,look,distance=115){
  const list=mobs.filter(u=>!u.dead&&u.hit==null&&Math.abs(p.y-u.y)<65&&Math.abs(u.x-p.x)<=distance);
  focus=list.includes(look)?look:list.includes(focus)?focus:list.sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
  if(focus)p.dir=focus.x>p.x?1:-1
 }
 return {init,set,create,tick,draw,companion,find,interact,nearest,aim,lock,pick,npcs,
 get enemies(){return mobs},get actors(){return cast},get ready(){return ready}}
})();
