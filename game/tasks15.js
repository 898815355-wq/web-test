"use strict";
window.Tasks=(()=>{
 const slot='qqsg.mobile.quest.steps.v1';
 const place={1:'新兵入口',2:'骠骑营',3:'巴郡',8:'古驿道中段',9:'古驿道末段',23:'成都·子城',24:'成都·罗城',25:'成都南郊',26:'成都东郊',80:'骠骑营',801:'蜀国新兵校场'};
 const locationName=m=>place[m]||('地图 '+m);
 let quests=[],byId=new Map(),messages={},players=new Set(),progress={},tracked=0,dialog,head,body,foot,lastStorageFailure=false;
 const sg=()=>window.SG;
 const mapId=()=>Number(sg()?.map?.());
 const notify=text=>sg()?.notify?.(text);
 const matches=(target,map,name)=>target&&target.map===Number(map)&&target.name===name;
 const running=q=>progress[q.id]&&progress[q.id].step<q.steps.length;
 const done=q=>!!progress[q.id]&&!running(q);
 const target=q=>progress[q.id]?q.steps[progress[q.id].step]:q.start;
 const available=q=>!progress[q.id]&&(!byId.has(q.descPrerequisite)||done(byId.get(q.descPrerequisite)));
 const ordered=(qs,map=mapId())=>qs.slice().sort((a,b)=>
    +(b.id===tracked)- +(a.id===tracked)||+(target(b)?.map===map)- +(target(a)?.map===map)||a.id-b.id);
 function save(){
  try{localStorage.setItem(slot,JSON.stringify({progress,tracked}));lastStorageFailure=false}
  catch{if(!lastStorageFailure)notify('此设备暂时无法保存任务进度。');lastStorageFailure=true}
 }
 function start(data){
  if(dialog?.open)dialog.close();
  quests=data.quests;byId=new Map(quests.map(q=>[q.id,q]));
  messages=data.talk;players=new Set(data.playerLines||[]);
  progress={};tracked=0;
  let prev;
  try{prev=JSON.parse(localStorage.getItem(slot))}catch{}
  for(const q of quests){
   const old=prev?.progress?.[q.id];
   if(!old||!Number.isInteger(old.step)||old.step<0||old.step>q.steps.length)continue;
   const kills={};
   for(const t of q.steps[old.step]?.kills||[]){
    const value=old.kills?.[t.id];
    if(Number.isInteger(value))kills[t.id]=Math.max(0,Math.min(t.count,value));
   }
   progress[q.id]={step:old.step,kills}
  }
  if(byId.has(prev?.tracked)&&!done(byId.get(prev.tracked)))tracked=prev.tracked
 }
 function goals(q){
  const s=target(q),p=progress[q.id];if(!s||!p)return [];
  const all=[];
  for(const a of s.kills||[])all.push({...a,type:'kill',now:p.kills[a.id]||0});
  for(const a of s.items||[])all.push({...a,type:'item',map:s.map,now:Math.max(0,Number(sg()?.count?.(a.id))||0)});
  return all
 }
 const missing=q=>goals(q).find(t=>t.now<t.count);
 function route(q){
  const s=target(q),goal=missing(q);
  const {npc,name}=s;
  let text,monster=null,map=s.map;
  if(goal){
   map=goal.id===301&&goal.type==='item'?801:goal.map;
   if(goal.type==='kill')monster=goal.id;
   if(goal.type==='item'&&goal.id===301)monster=615;
   text=(goal.type==='kill'?'击败':'收集')+goal.name+' '+goal.now+'/'+goal.count
  }else text=(progress[q.id]?'找':'接取 · ')+name+(progress[q.id]&&s.step===q.steps.length?'交付':'');
  return {title:q.name,text:text.slice(0,20),map,npc,name,monster}
 }
 function pin(){
  const selected=byId.get(tracked);
  if(selected&&(running(selected)||available(selected)))return route(selected);
  const q=ordered(quests.filter(running))[0]||quests.find(q=>available(q)&&q.start.map===mapId());
  return q?route(q):null
 }
 function mark(map,name){
  let hasOffer=false,waiting=false;
  for(const q of quests){
   if(!matches(target(q),map,name))continue;
   if(running(q)){
    if(!missing(q))return '?';
    waiting=true
   }else if(available(q))hasOffer=true
  }
  return hasOffer?'!':waiting?'…':''
 }
 function kill(monId,map){
  let updated=false,ready;
  for(const q of quests){
   if(!running(q))continue;
   const a=target(q).kills?.find(a=>a.id===Number(monId)&&a.map===Number(map));
   if(!a)continue;
   const counts=progress[q.id].kills,count=counts[a.id]||0;
   if(count>=a.count)continue;
   counts[a.id]=count+1;updated=true;
   if(!missing(q)&&(!ready||q.id===tracked))ready=q
  }
  if(updated)save();
  if(ready)notify(ready.name+'　找'+target(ready).name+'交付');
  return updated
 }
 function close(){if(dialog?.open)dialog.close()}
 function go(q){
  if(!running(q)&&!available(q))return;
  const r=route(q);
  tracked=q.id;save();close();sg().go(r.map,r.name,r.monster)
 }
 function el(tag,cls,text){
  const e=document.createElement(tag);
  if(cls)e.className='sgq-'+cls;
  if(text!=null)e.textContent=text;
  return e
 }
 function label(node,text){
  const parts=String(text??'').split(/(\/C48.*?\/C45)/g);
  for(const part of parts)if(part)node.append(part.startsWith('/C48')?el('strong','accent',part.slice(4,-4)):document.createTextNode(part));
  return node
 }
 function button(title,fn,cls='btn'){
  const b=el('button',cls,title);b.type='button';
  b.onclick=event=>{event.stopPropagation();if(b.isConnected&&dialog.open)fn()};
  return b
 }
 function action(title,fn,primary=false){
  const b=button(title,fn);
  if(primary)b.classList.add('sgq-main');
  foot.append(b);return b
 }
 function mount(){
  if(dialog)return;
  const css=el('style');
  css.textContent=styles;
  document.head.append(css);
  dialog=el('dialog','dialog');dialog.id='sg-tasks';
  dialog.setAttribute('aria-labelledby','sgq-heading');
  const top=el('div','top');head=el('h2','heading');head.id='sgq-heading';
  body=el('div','body');foot=el('div','foot');
  const x=button('',close,'close');x.setAttribute('aria-label','关闭任务');
  top.append(head,x);dialog.append(top,body,foot);
  dialog.addEventListener('click',e=>{
   e.stopPropagation();
   if(e.target!==dialog)return;
   const b=dialog.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()
  });
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(dialog)
 }
 function view(title,kind){
  mount();head.textContent=title;dialog.dataset.mode=kind;
  body.replaceChildren();foot.replaceChildren();body.scrollTop=0;
  if(!dialog.open)dialog.showModal()
 }
 function line(text,cls='note'){const row=el('div',cls);body.append(row);return label(row,text)}
 function status(q){
  if(done(q))return '已交付';
  if(!running(q))return '可接';
  return target(q).step+' / '+q.steps.length
 }
 function taskRow(q,fn,npc=false){
  const b=button('',fn,'row'),column=el('span','rowinfo');
  column.append(el('strong','title',q.name));
  const dest=done(q)?null:route(q);
  if(dest)column.append(el('span','subtitle',locationName(dest.map)+'　'+dest.text));
  const badge=done(q)?'已交付':npc?running(q)?missing(q)?'进行中':target(q).step===q.steps.length?'交付':'交谈':'接取':status(q);
  b.append(column,el('span','badge',badge),el('span','arrow','›'));
  if(tracked===q.id)b.classList.add('sgq-active');
  body.append(b)
 }
 function open(tab){
  const groups=[quests.filter(running),quests.filter(available),quests.filter(done)];
  const keys=['进行中','可接任务','已交付'];
  if(!Number.isInteger(tab)||tab<0||tab>2)tab=groups[0].length?0:groups[1].length?1:2;
  view('任务','list');
  const tabs=el('div','tabs');
  groups.forEach((group,n)=>{
   const b=button(keys[n]+' '+group.length,()=>open(n),'tab');
   b.setAttribute('aria-pressed',String(n===tab));tabs.append(b)
  });
  body.append(tabs);
  const list=ordered(groups[tab]);
  for(const q of list)taskRow(q,()=>details(q,tab));
  if(!list.length)line(['暂无进行中的任务','暂无可接任务','暂未交付任务'][tab],'empty')
 }
 function requirements(q){
  for(const g of goals(q)){
   const row=el('div','goal');
   row.append(el('span','goalname',locationName(g.map)+' · '+g.name),el('b','amount',Math.min(g.now,g.count)+' / '+g.count));
   const meter=el('progress','meter');meter.max=g.count;meter.value=Math.min(g.now,g.count);meter.setAttribute('aria-label',g.name);
   row.append(meter);body.append(row)
  }
 }
 function details(q,tab){
  view(q.name,'detail');
  if(done(q)){
   line('已交付','eyebrow');
   for(const s of q.steps){
    line(s.step+'　'+locationName(s.map)+' · '+s.name,'speaker');
    line(messages[s.guide])
   }
   action('返回',()=>open(tab));return
  }
  const s=target(q),pending=running(q),r=route(q);
  line((pending?'第 '+s.step+' / '+q.steps.length+' 步':'可接任务')+'　'+locationName(s.map)+' · '+s.name,'eyebrow');
  line(messages[pending?s.guide:s.lines[0]]);
  if(pending)requirements(q);
  line(locationName(r.map)+'　'+r.text,'direction');
  action('返回',()=>open(tab));
  if(pending&&q.id!==tracked)action('追踪',()=>{tracked=q.id;save();close()});
  action(pending?'寻路':'前往接取',()=>go(q),true)
 }
 function talk(map,name){
  if(Number(map)!==mapId())return false;
  const choices=ordered(quests.filter(q=>(running(q)||available(q))&&matches(target(q),map,name)));
  if(!choices.length)return false;
  if(choices.length===1)conversation(choices[0]);
  else{
   view(name,'list');
   for(const q of choices)taskRow(q,()=>conversation(q),true)
  }
  return true
 }
 function conversation(q){
  const s=target(q);
  if(!s||s.map!==mapId())return close();
  if(missing(q))return details(q,0);
  const seq=s.lines;
  let page=0;
  function display(){
   const id=seq[page],last=page===seq.length-1,player=players.has(id),first=s===q.start,final=s.step===q.steps.length;
   view(q.name,'speech');
   const speaker=el('div','who');
   speaker.append(el('strong','speaker',player?'白白的花生':s.name),el('span','meta',seq.length>1?(page+1)+' / '+seq.length:locationName(s.map)));
   body.append(speaker);
   line(messages[id],'speech');
   if(last&&s.items)requirements(q);
   if(page)action('上一句',()=>{page--;display()});
   else action('离开',close);
   action(last?(first?'接受任务':final?'交付任务':s.items?'交付物品':'继续'):'下一句',()=>{
    if(last)commit(q,s);else{page++;display()}
   },true).focus({preventScroll:true})
  }
  display()
 }
 function commit(q,s){
  if(!dialog.open||s!==target(q)||s.map!==mapId()){close();return}
  if(s===q.start){
   if(!available(q))return close();
   progress[q.id]={step:0,kills:{}}
  }else{
   if(!running(q)||missing(q))return details(q,0);
   for(const item of s.items||[]){
    if(sg().take(item.id,item.count)===false){notify(item.name+'不足');return details(q,0)}
   }
   progress[q.id]={step:s.step,kills:{}}
  }
  tracked=done(q)?0:q.id;save();
  if(done(q)){
   close();notify(q.name+'　已交付');return
  }
  const next=target(q);
  view(q.name,'detail');
  line('第 '+next.step+' / '+q.steps.length+' 步　'+locationName(next.map)+' · '+next.name,'eyebrow');
  line(messages[next.guide]);requirements(q);
  action('关闭',close);
  if(matches(next,s.map,s.name)&&!missing(q))action('继续交谈',()=>conversation(q),true);
  else action('寻路',()=>go(q),true)
 }
 const styles=`
#sg-tasks{color:#ffecca;font:15px/1.6 "Microsoft YaHei",system-ui,sans-serif;background:linear-gradient(135deg,#244957,#0d2533 80%);border:2px solid #d2ad63;border-radius:9px;box-shadow:inset 0 0 0 3px #10222e,0 10px 60px #06121e99;position:fixed;margin:auto;padding:10px 15px 14px;width:min(94vw,522px);max-width:calc(100vw - 20px);max-height:90vh;max-height:min(650px,90dvh);overflow:hidden;touch-action:manipulation}
#sg-tasks[open]{display:flex;flex-direction:column}
#sg-tasks::backdrop{background:rgba(3,13,21,.43)}
#sg-tasks[data-mode=speech]{width:min(94vw,620px);margin:auto auto max(5vh,env(safe-area-inset-bottom));background:linear-gradient(160deg,#183f4afa,#0a1f2bfc)}
#sg-tasks button{color:inherit;font:inherit;cursor:pointer;touch-action:manipulation;text-shadow:0 1px #122731}
#sg-tasks :focus-visible{outline:2px solid #fff1bf;outline-offset:-2px}
#sg-tasks .sgq-top,#sg-tasks .sgq-who,#sg-tasks .sgq-row,#sg-tasks .sgq-foot,#sg-tasks .sgq-tabs{display:flex;gap:8px;align-items:center;justify-content:space-between}
#sg-tasks .sgq-top{border-bottom:1px solid #a68e5e99;margin-bottom:5px;padding-bottom:6px;flex:none}
#sg-tasks .sgq-heading{font-size:18px;letter-spacing:1px;color:#ffdf9a;margin:0;font-weight:bold}
#sg-tasks .sgq-close{background:url(hud4/Close_Btn.png) center /20px no-repeat;min-width:35px;min-height:34px;margin-right:-5px}
#sg-tasks .sgq-body{min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#b8914c #153244}
#sg-tasks .sgq-tabs{gap:0;position:sticky;top:0;z-index:1;background:#1a3948;box-shadow:0 3px 8px #02162577}
#sg-tasks .sgq-tab{border:0;flex:1;color:#cddee6;font-size:14px;border-bottom:2px solid #47616c;min-height:39px}
#sg-tasks .sgq-tab[aria-pressed=true]{background:#2c4e58;color:#ffdc8c;border-color:#ffd88b}
#sg-tasks .sgq-row{width:100%;text-align:left;border:0;border-bottom:1px solid #a9bcbc40;padding:10px 6px;min-height:48px}
#sg-tasks .sgq-row:active,#sg-tasks .sgq-row:hover,#sg-tasks .sgq-active{background:#cfa8561c}
#sg-tasks .sgq-rowinfo{display:flex;flex:1;flex-direction:column}
#sg-tasks .sgq-title{font-size:15px;color:#fff1ce}
#sg-tasks .sgq-subtitle,#sg-tasks .sgq-meta,#sg-tasks .sgq-eyebrow{color:#bad4db;font-size:13px}
#sg-tasks .sgq-badge{color:#ffdd92;font-size:13px}#sg-tasks .sgq-arrow{font-size:24px;color:#b9d3da}
#sg-tasks .sgq-foot{justify-content:flex-end;flex:none;margin-top:12px;gap:8px}
#sg-tasks .sgq-foot:empty{display:none}
#sg-tasks .sgq-btn{background:linear-gradient(#3b6175,#183545);border:1px solid #a28b5b;border-radius:5px;padding:5px 12px;min-height:39px;min-width:65px}
#sg-tasks .sgq-main{background:linear-gradient(#a8662b,#733514);border-color:#edc06b;color:#fff1c3;text-shadow:0 1px #552809}
#sg-tasks .sgq-who{padding:5px 3px 0}
#sg-tasks .sgq-speaker{font-size:16px;color:#ffd17a;font-weight:bold}
#sg-tasks .sgq-eyebrow{margin-top:5px}
#sg-tasks .sgq-speech,#sg-tasks .sgq-note{padding:5px 3px;line-height:1.82;letter-spacing:.3px;color:#fff4db;overflow-wrap:anywhere}
#sg-tasks .sgq-accent{font-weight:500;color:#ffce62}
#sg-tasks .sgq-empty{padding:26px 8px;text-align:center;color:#bfd0d8}
#sg-tasks .sgq-direction{color:#90e4dc;margin-top:9px}
#sg-tasks .sgq-goal{display:grid;grid-template-columns:1fr auto;font-size:14px;gap:4px;padding:6px 2px}
#sg-tasks .sgq-amount{color:#ffe194}
#sg-tasks .sgq-meter{height:5px;width:100%;grid-column:1/-1;accent-color:#78d7c3}
@media(max-width:360px){#sg-tasks{padding:8px 11px 12px}#sg-tasks .sgq-btn{padding:5px 9px;min-width:54px}#sg-tasks .sgq-tab{font-size:13px}#sg-tasks .sgq-row{padding:8px 3px;gap:4px}}
@media(max-height:440px){#sg-tasks{font-size:14px;padding:6px 12px 10px;max-height:94dvh}#sg-tasks[data-mode=speech]{margin-bottom:max(2vh,env(safe-area-inset-bottom))}#sg-tasks .sgq-top{padding-bottom:2px;margin-bottom:2px}#sg-tasks .sgq-foot{margin-top:6px}#sg-tasks .sgq-speech{line-height:1.65}#sg-tasks .sgq-btn{min-height:35px}#sg-tasks .sgq-row{padding:6px}}
`;
 return {start,open,talk,mark,kill,pin,close,needsItem:id=>quests.some(q=>running(q)&&goals(q).some(g=>g.type==='item'&&g.id===id&&g.now<g.count))}
})();
