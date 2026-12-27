"use strict";
window.Spirits=(()=>{
 const key='sg.companions.v15', state={ghost:'',slots:{}};
 // Species IDs still drive formation bonuses. Keep the actual hatched pet in the same save.
 function setFormation(slots,keys){
  state.slots={};delete state.slotKeys;
  for(const [slot,id] of Object.entries(slots||{})){
   if(!/^60[1-8]$/.test(slot)||!/^\d+$/.test(id))continue;
   state.slots[slot]=String(id);
   const k=keys?.[slot];
   if(typeof k==='string'&&/^\d+-[1-9]\d*$/.test(k)&&k.startsWith(id+'-'))(state.slotKeys??={})[slot]=k
  }
 }
 function saveBeastSlots(slots,keys=state.slotKeys){
  const old=state.slots,before=state.slotKeys;
  setFormation(slots,keys);
  if(save())return true;
  setFormation(old,before);return false
 }
 try{
  const old=JSON.parse(localStorage.getItem(key));
  if(typeof old?.ghost==='string'&&/^\d{1,5}$/.test(old.ghost))state.ghost=old.ghost;
  setFormation(old?.slots,old?.slotKeys);
 }catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));return true}catch{window.SG?.notify?.('当前浏览器未能保存选择');return false}};
 window.addEventListener?.('storage',ev=>{
  if(ev.key!==key)return;
  try{
   const s=JSON.parse(localStorage.getItem(key));
   if(s?.slots&&typeof s.slots==='object')setFormation(s.slots,s.slotKeys)
  }catch{}
 });
 let modal,seq=0,thumbSeq=0,raf,chosen,preview,companion,trail,ghostIds,ready,books,animals,array,started=false,loadSeq=0;
 const find=s=>modal.querySelector(s);
 const notify=s=>window.SG?.notify?.(s);
 const style=String.raw`
#sgspir{box-sizing:border-box;max-width:96vw;width:710px;height:min(500px,95vh);height:min(500px,95dvh);max-height:none;padding:0;border:2px solid #ddb36d;border-radius:9px;background:linear-gradient(145deg,#284c5e,#112637 85%);box-shadow:inset 0 0 0 3px #112536,0 8px 40px #0008;color:#fdf0d4;font:14px/1.4 "Microsoft YaHei",sans-serif;overflow:auto;overscroll-behavior:contain}
#sgspir *{box-sizing:border-box}
#sgspir[open]{display:flex;flex-direction:column}
#sgspir::backdrop{background:#041622aa}
#sgspir .ss-head,#sgspir .ss-row,#sgspir .ss-nav{display:flex;align-items:center;gap:6px;justify-content:space-between}
#sgspir .ss-head{margin:0 12px;border-bottom:1px solid #ba995b88;min-height:43px;flex-shrink:0}
#sgspir .ss-head b{font-size:17px;letter-spacing:2px;color:#ffde95}
#sgspir button,#sgspir input,#sgspir select{font:inherit;border:1px solid #789293;border-radius:5px;color:#eff6f5;min-width:0;min-height:33px;padding:4px 8px;background:linear-gradient(#355768,#1b3547);cursor:pointer;line-height:1.2}
#sgspir input,#sgspir select{background:#132c3f}
#sgspir input{flex:1;width:100%;cursor:text}
#sgspir input::placeholder{color:#bccad1}
#sgspir button:disabled{opacity:.46;cursor:default}
#sgspir button:focus-visible{outline:2px solid #fff0b8}
#sgspir button:not(:disabled):active{filter:brightness(1.3)}
#sgspir button.ss-close{background:url(hud4/Close_Btn.png) center/21px no-repeat;border:0;width:34px}
#sgspir button[aria-pressed=true],#sgspir .ss-use{background:linear-gradient(#815333,#4c3528);border-color:#ffdc83;color:#ffe495}
#sgspir .ss-use{min-height:38px;width:100%;font-weight:bold;letter-spacing:2px}
#sgspir .ss-page{flex:1;display:grid;grid-template-columns:41% minmax(0,1fr);gap:12px;padding:10px 14px 14px;min-height:287px}
#sgspir .ss-left,#sgspir .ss-right{min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px}
#sgspir .ss-left{padding:9px;background:#0a202c9c;border:1px solid #b1965f80;border-radius:6px}
#sgspir .ss-pose{flex:1;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 65%,#54858580,transparent 71%)}
#sgspir .ss-pose canvas{width:100%;height:100%;position:absolute;inset:0}
#sgspir .ss-identity,#sgspir .ss-message{color:#ffdf99;min-height:20px;text-align:center}
#sgspir .ss-message{font-size:13px;letter-spacing:0;flex:1}
#sgspir .ss-grid,#sgspir .ss-wheel{display:grid;flex:1;min-height:0;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}
#sgspir .ss-wheel{aspect-ratio:1;max-height:calc(100% - 32px);width:100%;margin:auto;gap:4px}
#sgspir .ss-wheel button,#sgspir .ss-grid button,#sgspir .ss-center{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:3px;min-height:0;overflow:hidden}
#sgspir .ss-wheel button{border-radius:14%}
#sgspir .ss-wheel .ss-center{color:#efcf8a}
#sgspir .ss-wheel img,#sgspir .ss-grid img{width:auto;max-width:84%;height:auto;max-height:calc(100% - 17px);object-fit:contain;image-rendering:pixelated}
#sgspir .ss-wheel img{width:70%;height:68%;max-width:48px;object-fit:contain}
#sgspir .ss-grid canvas{height:calc(100% - 18px);width:100%;display:block}
#sgspir .ss-grid span,#sgspir .ss-wheel span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%;line-height:16px;font-size:13px}
#sgspir .ss-grid button[data-active=true]::after,#sgspir .ss-wheel button[data-active=true]::after{content:attr(data-mark);position:absolute;top:1px;right:1px;background:#183520eb;color:#a9efac;font-size:12px;padding:1px 3px;border-radius:3px}
#sgspir .ss-beast .ss-grid{grid-template-rows:repeat(2,minmax(0,1fr))}
#sgspir .ss-detail{display:flex;flex-direction:column;gap:3px}
#sgspir .ss-detail b{color:#ffde95}
#sgspir .ss-detail p{font-size:13px;color:#d5e4e5;margin:0;max-height:4.25em;overflow:auto}
#sgspir .ss-nav{font-size:13px}
#sgspir .ss-none{grid-column:1/-1;text-align:center;align-self:center}
@media(max-width:560px) and (orientation:portrait){
 #sgspir{height:min(94dvh,765px)}
 #sgspir .ss-page{grid-template-columns:1fr;grid-template-rows:37% minmax(0,1fr);min-height:550px;gap:7px;padding:7px 11px 10px}
 #sgspir .ss-beast{grid-template-rows:42% minmax(0,1fr);min-height:595px}
 #sgspir .ss-wheel{width:min(100%,282px)}
 #sgspir .ss-beast .ss-left{gap:3px;padding:5px}
 #sgspir .ss-right{gap:5px}
 #sgspir .ss-left{gap:5px}
 #sgspir .ss-beast .ss-grid{gap:4px}
 #sgspir .ss-detail p{max-height:2.9em}
}
@media(max-height:448px) and (orientation:landscape){
 #sgspir{height:97dvh}
 #sgspir .ss-head{min-height:33px}
 #sgspir .ss-page{padding:5px 10px 9px;gap:8px;min-height:262px}
 #sgspir .ss-beast{grid-template-columns:37% minmax(0,1fr)}
 #sgspir .ss-detail p{max-height:2.75em}
 #sgspir .ss-left,#sgspir .ss-right,#sgspir .ss-grid,#sgspir .ss-detail{gap:3px}
 #sgspir .ss-left{padding:5px}
 #sgspir .ss-use,#sgspir button,#sgspir input,#sgspir select{min-height:28px}
}
`;
 function mount(){
  if(modal)return;
  const css=document.createElement('style');css.textContent=style;document.head.append(css);
  modal=document.createElement('dialog');modal.id='sgspir';modal.setAttribute('aria-labelledby','sgspir-title');
  modal.addEventListener('close',()=>{if(!modal.open){seq++;thumbSeq++;cancelAnimationFrame(raf);preview=null}});
  modal.addEventListener('click',e=>{
   if(e.target!==modal)return;
   const b=modal.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
  });
  modal.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(modal)
 }
 function initRoster(){
  if(!ready)ready=window.SG.data('ui').then(ui=>{
   ghostIds=[...new Set([...Object.keys(ClientSouls),...Object.keys(ui.ghosts)])].filter(k=>/^\d+$/.test(k)).sort((a,b)=>a-b);
   return ghostIds
  }).catch(e=>{ready=null;throw e});
  return ready
 }
 async function equip(id,persist=true){
  const tag=++loadSeq;
  if(!id){companion=null;trail=null;state.ghost='';save();return true}
  if(!Object.hasOwn(ClientSouls,id)&&!(await initRoster()).includes(id))return false;
  const rec=await PkgActor.load('ghost_'+id,0).ready;
  if(tag!==loadSeq||!rec?.images?.length||!rec.frames?.length)return false;
  companion=rec;trail=null;state.ghost=id;started=true;
  if(persist)save();
  return true
 }
 function draw(ctx,p,ms){
  if(!started&&state.ghost&&window.SG){
   started=true;equip(state.ghost,false).catch(()=>{})
  }
  if(!companion||!p)return;
  const rec=companion,[left,top,w,h]=rec.box,dir=p.dir<0?-1:1;
  const unit=Math.min(1,132/Math.max(w,h));
  const offset=Math.max(63,w*unit*.5+38);
  const bounds=ctx.getTransform?.(),width=bounds?.a?ctx.canvas.width/bounds.a:Infinity;
  let dx=p.x-dir*offset;
  if(dx<w*unit/2||dx>width-w*unit/2)dx=p.x+dir*offset;
  dx=Math.max(w*unit/2,Math.min(width-w*unit/2,dx));
  if(!trail||ms<trail.t||ms-trail.t>500||Math.abs(p.x-trail.x)>320||Math.abs(p.y-trail.y)>260)trail={x:dx,y:p.y,t:ms};
  const dt=Math.max(0,ms-trail.t);trail.t=ms;
  trail.x+=(dx-trail.x)*(1-Math.exp(-dt/92));
  trail.y+=(p.y-trail.y)*(1-Math.exp(-dt/68));
  const facing=p.x>=trail.x?1:-1;
  PkgActor.show(ctx,rec,PkgActor.frameAt(rec,ms),trail.x-(left+w/2)*unit*facing,trail.y-(top+h)*unit,unit,facing)
 }
 function fit(c,rec,t){
  const ratio=Math.min(2,window.devicePixelRatio||1);
  const w=Math.round(c.clientWidth*ratio),h=Math.round(c.clientHeight*ratio);
  if(!w||!h)return;
  if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
  const g=c.getContext('2d');g.clearRect(0,0,w,h);
  const [x,y,bw,bh]=rec.box,scale=Math.min((w-4)/bw,(h-4)/bh,2*ratio);
  if(scale>0)PkgActor.show(g,rec,PkgActor.frameAt(rec,t),w/2-(x+bw/2)*scale,h/2-(y+bh/2)*scale,scale,1)
 }
 function status(msg){find('.ss-message').textContent=msg}
 function renderShell(type){
  modal.innerHTML='<div class="ss-head"><b id="sgspir-title">'+(type==='ghost'?'元神':'灵兽 · 八阵图')+'</b><span class="ss-message" role="status"></span><button class="ss-close" aria-label="关闭"></button></div><div class="ss-page ss-'+type+'"><div class="ss-left"></div><div class="ss-right"><div class="ss-row"><input type="search" aria-label="查找" autocomplete="off" placeholder="'+(type==='ghost'?'输入元神编号':'全部灵兽名称或编号')+'"></div><div class="ss-grid"></div><div class="ss-nav"><button class="ss-prev">上一页</button><span></span><button class="ss-next">下一页</button></div></div></div>';
  find('.ss-close').onclick=()=>modal.close()
 }
 function button(parent,text,select){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=select;parent.append(b);return b
 }
 function paginate(rows,size,n){
  const total=Math.max(1,Math.ceil(rows.length/size));
  const page=Math.max(0,Math.min(n,total-1));
  find('.ss-prev').disabled=page===0;find('.ss-next').disabled=page===total-1;
  find('.ss-nav span').textContent=rows.length+'　·　'+(page+1)+' / '+total;
  const grid=find('.ss-grid');grid.replaceChildren();
  if(!rows.length)grid.innerHTML='<span class="ss-none">未找到</span>';
  return {grid,page,rows:rows.slice(page*size,page*size+size)}
 }
 function ghosts(tag){
  const query=find('input');
  const left=find('.ss-left');
  left.innerHTML='<div class="ss-pose"><canvas aria-label="元神预览"></canvas></div><div class="ss-identity"></div><button class="ss-use" disabled>随行</button>';
  const canvas=find('.ss-pose canvas'),use=find('.ss-use');
  let page=0,loading=0;
  const labels=()=>status(state.ghost?'随行中　#'+state.ghost:'');
  labels();
  function paint(t){
   if(tag!==seq||!modal.open)return;
   if(preview)fit(canvas,preview,t);
   raf=requestAnimationFrame(paint)
  }
  raf=requestAnimationFrame(paint);
  function select(id){
   chosen=id;const idTag=++loading;
   for(const b of modal.querySelectorAll('.ss-grid button'))b.setAttribute('aria-pressed',String(b.dataset.id===id));
   find('.ss-identity').textContent=id?'元神　#'+id:'';
   use.disabled=true;use.textContent=id&&state.ghost===id?'收回':'随行';preview=null;
   canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
   labels();if(!id)return;
   PkgActor.load('ghost_'+id,0).ready.then(rec=>{
    if(tag!==seq||idTag!==loading)return;
    if(!rec?.images){status('元神载入失败');return}
    preview=rec;use.disabled=false
   })
  }
  function list(n,focus){
   const q=query.value.trim().replace(/^#/,'');
   const filtered=ghostIds.filter(id=>id.includes(q));
   const chunk=paginate(filtered,9,n);page=chunk.page;
   const jobs=[],token=++thumbSeq;
   for(const id of chunk.rows){
    const b=button(chunk.grid,'',()=>select(id));
    b.dataset.id=id;b.dataset.active=String(id===state.ghost);b.dataset.mark='随行';
    b.innerHTML='<canvas aria-hidden="true"></canvas><span>#'+id+'</span>';
    jobs.push([id,b.firstChild])
   }
   select(chunk.rows.includes(focus)?focus:chunk.rows[0]);
   async function fill(){
    while(jobs.length&&token===thumbSeq&&tag===seq){
     const [id,c]=jobs.shift();
     const rec=await PkgActor.load('ghost_'+id,0).ready;
     if(rec?.images&&c.isConnected&&token===thumbSeq)fit(c,rec,0)
    }
   }
   for(let i=0;i<3;i++)fill()
  }
  query.oninput=()=>list(0,query.value.trim().replace(/^#/,''));
  find('.ss-prev').onclick=()=>list(page-1);find('.ss-next').onclick=()=>list(page+1);
  use.onclick=async()=>{
   if(!chosen||use.disabled)return;
   const target=chosen===state.ghost?'':chosen;
   use.disabled=true;
   const success=await equip(target).catch(()=>false);
   if(tag!==seq)return;
   use.disabled=false;
   if(!success){status('暂时无法读取元神');return}
   modal.close();notify(target?'元神 #'+target+' 已随行':'元神已收回')
  };
  list(Math.floor(ghostIds.indexOf(state.ghost)/9),state.ghost)
 }
 function icon(parent,key,id,title=''){
  const img=document.createElement('img');img.src='./pkg/portraits/'+key+'-'+id+'.png';img.alt=title;parent.append(img)
 }
 function caption(parent,text){const s=document.createElement('span');s.textContent=text;s.title=text;parent.append(s)}
 function beasts(r){
  animals=r.beastdata;books=r.beastbookdata;array=r.beastsouldata[0];
  const slots=books.map(book=>{
   const stock=animals.filter(a=>a[8]===book[0]);
   const key=stock[0][10];
   if(!stock.some(a=>a[0]===state.slots[key]))delete state.slots[key];
   return {key,label:book[1],stock}
  });
  const getEquipped=slot=>slot.stock.find(a=>a[0]===state.slots[slot.key]);
  let slot=slots[0],pick=null,page=0;
  find('.ss-left').innerHTML='<div class="ss-wheel"></div><div class="ss-identity"></div>';
  const wheel=find('.ss-wheel'),query=find('input'),detail=document.createElement('div');
  detail.className='ss-detail';detail.innerHTML='<b></b><p></p><button class="ss-use"></button>';find('.ss-right').append(detail);
  const use=find('.ss-use');
  function circle(){
   status('上阵　'+slots.filter(getEquipped).length+' / '+slots.length);
   wheel.replaceChildren();
   // Layout follows the original slot identifiers, arranged clockwise around the array.
   for(const index of [0,1,2,7,-1,3,6,5,4]){
    if(index<0){
     const center=document.createElement('div');center.className='ss-center';
     icon(center,'array',array[3]);caption(center,array[1]);wheel.append(center);continue
    }
    const s=slots[index],entry=getEquipped(s);
    const b=button(wheel,'',()=>{
     slot=s;query.value='';
     const equipped=getEquipped(s);
     list(equipped?Math.floor(s.stock.indexOf(equipped)/6):0,equipped)
    });
    b.setAttribute('aria-pressed',String(s===slot));
    b.setAttribute('aria-label',s.label+(entry?' '+entry[1]:''));
    if(entry)icon(b,'beast',entry[3],entry[1]);
    caption(b,s.label)
   }
   const here=getEquipped(slot);
   find('.ss-identity').textContent=slot.label+'　'+(here?here[1]:'未上阵')
  }
  function select(r){
   pick=r;if(r)slot=slots.find(s=>s.key===r[10]);
   circle();
   for(const b of modal.querySelectorAll('.ss-grid button')){
    b.setAttribute('aria-pressed',String(!!r&&b.dataset.id===r[0]));
    b.dataset.active=String(state.slots[b.dataset.slot]===b.dataset.id)
   }
   find('.ss-detail b').textContent=r?r[1]+'　'+r[9]+' · 第 '+r[11]+' 档':'';
   find('.ss-detail p').textContent=r?r[2]:'';
   const prev=getEquipped(slot);
   use.textContent=!r?'上阵':prev===r?'撤下':prev?'替换 '+prev[1]:'上阵';
   use.disabled=!r
  }
  function list(n,focus){
   const q=query.value.trim().replace(/^#/,'');
   const filtered=q?animals.filter(a=>a[1].includes(q)||a[0]===q||a[9].includes(q)):slot.stock;
   const chunk=paginate(filtered,6,n);page=chunk.page;
   for(const entry of chunk.rows){
    const b=button(chunk.grid,'',()=>select(entry));
    b.dataset.id=entry[0];b.dataset.slot=entry[10];b.dataset.mark='上阵';
    icon(b,'beast',entry[3]);caption(b,entry[1])
   }
   select(chunk.rows.includes(focus)?focus:chunk.rows[0])
  }
  query.oninput=()=>list(0);
  find('.ss-prev').onclick=()=>list(page-1);find('.ss-next').onclick=()=>list(page+1);
  use.onclick=()=>{
   if(!pick)return;
   const next={...state.slots};
   if(next[slot.key]===pick[0])delete next[slot.key];else next[slot.key]=pick[0];
   if(saveBeastSlots(next))select(pick)
  };
  const equipped=getEquipped(slot);list(equipped?Math.floor(slot.stock.indexOf(equipped)/6):0,equipped)
 }
 async function open(type){
  if(type!=='ghost'&&type!=='beast')return;
  mount();const tag=++seq;thumbSeq++;cancelAnimationFrame(raf);preview=null;
  renderShell(type);
  if(!modal.open)modal.showModal();
  status('正在载入…');
  try{
   if(type==='ghost'){
    await initRoster();if(seq!==tag||!modal.open)return;
    ghosts(tag)
   }else{
    const records=await window.SG.data('records');if(seq!==tag||!modal.open)return;
    beasts(records)
   }
  }catch{
   if(seq!==tag)return;
   status('未能载入');find('.ss-page').replaceChildren();
   button(find('.ss-page'),'重试',()=>open(type))
  }
 }
 return {open,draw,active:()=>!!state.ghost,
   beastSlots:()=>({...state.slots}),beastSlotKeys:()=>({...state.slotKeys}),saveBeastSlots}
})();
