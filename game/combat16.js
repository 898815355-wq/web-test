"use strict";
const Quick=(()=>{
 const get=id=>document.getElementById(id),key='sg.quick.v1',keys='ASDFQWER',basic={id:'hit',name:'普通攻击'};
 let state={},slot=0,send,show,ready=[],job;const cool=new Map();
 try{state=JSON.parse(localStorage.getItem(key))||{}}catch{}
 if(!state||typeof state!=='object'||Array.isArray(state))state={};
 if(![0,1,2].includes(state.page))state.page=0;
 if(!state.pages||typeof state.pages!=='object'||Array.isArray(state.pages))state.pages={};
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
 const moves=()=>CombatMoves[job]||[],list=()=>[basic,...moves()],find=id=>list().find(m=>m.id===id);
 const icon=m=>!m?'':m===basic?'<i class="sword16"></i>':'<img src="ui16/'+m.id+'.png" alt="">';
 const idx=n=>state.page*8+n, entry=n=>find(state[job][idx(n)]);
 function sync(){
  const next=Talent.job(),switched=job&&job!==next;
  if(switched){
   state.pages[job]=state.page;
   state.page=[0,1,2].includes(state.pages[next])?state.pages[next]:0;
  }
  job=next;
  if(!Array.isArray(state[job]))state[job]=list().map(m=>m.id);
  if(switched)save();
  draw()
 }
 function draw(){
  get('rowNo').textContent=String(state.page+1);
  ready.forEach((b,n)=>{
   const m=entry(n),label=keys[n]+' · '+(m?.name||'设置快捷键');
   b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-keyshortcuts',keys[n]);
   b.innerHTML=icon(m)+'<b>'+keys[n]+'</b>';b.dataset.move=m?.id||''
  });update()
 }
 function update(){
  ready.forEach(b=>{
   const left=Math.ceil(((cool.get(b.dataset.move)||0)-Date.now())/1000);
   if(left>0){b.classList.add('cool');b.dataset.seconds=String(left)}
   else b.classList.remove('cool')
  })
 }
 function use(n){
  const m=entry(n);slot=n;
  if(!m)return show('skills');
  if((cool.get(m.id)||0)>Date.now())return;
  if(!send(m===basic?null:m))return;
  const b=ready[n];b.classList.add('used');setTimeout(()=>b.classList.remove('used'),260);
  if(m.cooldown){
   cool.set(m.id,Date.now()+m.cooldown);update();
   const step=()=>{update();if((cool.get(m.id)||0)>Date.now())setTimeout(step,250)};setTimeout(step,250)
  }
 }
 function change(delta){state.page=(state.page+delta+3)%3;draw();save();if(get('skillPanel').open)picker()}
 function picker(){
  const box=get('skillPicker');
  const roles=Object.entries(Talent.jobs).map(([id,label])=>'<button class="border" data-q="job'+id+'" aria-pressed="'+(job===id)+'">'+label+'</button>').join('');
  box.innerHTML='<div class="row16"><strong>第 '+(state.page+1)+' 排</strong>'+roles+'</div>'+
  (moves().length?'':'<p class="muted">'+Talent.jobs[job]+'的职业招式尚未收录，目前仅可使用普通攻击。</p>')+
  '<div class="slots16">'+[...keys].map((k,n)=>'<button data-q="slot'+n+'" aria-label="'+k+' '+(entry(n)?.name||'空')+'" aria-pressed="'+(slot===n)+'">'+icon(entry(n))+'<b>'+k+'</b></button>').join('')+'</div>'+
  '<div class="row16"><button data-q="prev" class="border">上一排</button><button data-q="next" class="border">下一排</button><button data-q="erase" class="border">清空 '+keys[slot]+'</button></div>'+
  '<p class="muted" role="status">'+keys[slot]+'　'+(entry(slot)?.name||'空')+'　·　点选下方招式放入此格</p>'+
  '<div class="abilities16">'+list().map(m=>'<button draggable="true" data-q="set'+m.id+'" aria-pressed="'+(entry(slot)===m)+'">'+icon(m)+'<span>'+m.name+(m.reach?'<small>攻击距离 '+m.reach+(m.area?' · 群攻':'')+'</small>':'')+'</span></button>').join('')+'</div>'
 }
 function assign(id){
  if(id&&!find(id))return;state[job][idx(slot)]=id;save();draw();picker()
 }
 function mount(cb,open){
  send=cb;show=open;
  for(let n=0;n<8;n++){
   const b=document.createElement('button');b.onclick=()=>use(n);
   ready.push(b);get('quickSlots').append(b)
  }
  get('pageUp').onclick=()=>change(-1);get('pageDown').onclick=()=>change(1);
  const box=get('skillPicker');
  box.onclick=e=>{
   const k=e.target.closest('[data-q]')?.dataset.q;if(!k)return;
   if(k.startsWith('slot')){slot=+k.slice(4);picker()}
   if(k.startsWith('job')){Talent.selectJob(k.slice(3));sync();picker()}
   if(k==='next'||k==='prev')change(k==='next'?1:-1);
   if(k==='erase')assign('');
   if(k.startsWith('set'))assign(k.slice(3))
  };
  box.ondragstart=e=>{const k=e.target.closest('[data-q^=set]')?.dataset.q;if(k)e.dataTransfer.setData('text/plain',k.slice(3))};
  box.ondragover=e=>{if(e.target.closest('[data-q^=slot]'))e.preventDefault()};
  box.ondrop=e=>{
   const k=e.target.closest('[data-q^=slot]')?.dataset.q,id=e.dataTransfer.getData('text/plain');
   if(k&&find(id)){e.preventDefault();slot=+k.slice(4);assign(id)}
  };
  get('keymode').value=state.mode==='move'?'move':'client';
  get('keymode').onchange=()=>{state.mode=get('keymode').value;save();help()};
  get('fold').onclick=()=>{state.fold=!state.fold;fold();save()};
  window.addEventListener('sg-talent-change',sync);
  if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(fit);
   for(const id of ['area','overlay','actions'])observer.observe(get(id))
  }
  get('mini').addEventListener('load',fit);fold();help();sync()
 }
 function help(){
  get('controls').textContent=(state.mode==='move'?'WASD 移动，Q 任务，E 对话，J 攻击。':'方向键移动，空格跳跃，A S D F Q W E R 施放，Z / X 换排，Tab 选敌。')+'\nF1 状态　F2 物品　F3 技能　F5 任务\nF7 系统　F10 元神　B 灵兽　K 合成'
 }
 function fold(){get('rail').hidden=!!state.fold;const b=get('fold');b.setAttribute('aria-expanded',String(!state.fold));b.setAttribute('aria-label',state.fold?'展开功能栏':'收起功能栏');fit()}
 function geometry(top,bottom,width){
  const room=Math.max(1,bottom-top-20),rows=room>=9*(width<375?26:32)?9:room>=5*29?5:room>=3*28?3:2;
  const h=Math.min(width<420?(rows<9?31:39):43,Math.floor(room/rows)),w=Math.max(40,Math.round(h*1.5));
  return {top:Math.floor(top+8+Math.min(48,(room-h*rows)/2)),rows,h,w}
 }
 function fit(){
  const nav=get('tools');
  if(!get('area').getBoundingClientRect||get('overlay').hidden)return;
  const top=get('area').getBoundingClientRect().bottom,bottom=Math.min(get('jump').getBoundingClientRect().top,get('attack').getBoundingClientRect().top);
  if(bottom<=top)return;
  const g=geometry(top,bottom,window.innerWidth);
  for(const [key,val] of Object.entries({'rail-top':g.top+'px','rail-n':g.rows,'cell-h':g.h+'px','cell-w':g.w+'px'}))nav.style.setProperty('--'+key,val)
 }
 return {mount,picker,use,change,fit,geometry,client:()=>state.mode!=='move',keys}
})();
