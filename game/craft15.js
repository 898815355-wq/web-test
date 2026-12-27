"use strict";
window.Craft=(()=>{
 const KEY='sg.materials.local.v1',TABS={bag:'背包',equip:'装备打造',wash:'属性洗炼',mod:'装备改造',mix:'副职加工',sets:'套装'},slotNames=['','武器','头部','上装','护手','下装','鞋','首饰','材料','面具','打造卷'],jobs={1:'剑侍',2:'豪杰',3:'阴阳士',4:'仙术士',20:'游侠',21:'唤灵'},trades={1:'庖丁',2:'工匠',3:'镶工'};
 const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const key=id=>{const s=String(id).replace(/^5:/,'');if(['ring150','chain150','drillStone','boostStone','gearSoul'].includes(s))return s;return /^(8:)?[1-9]\d{0,10}$/.test(s)?s:''};
 const num=n=>Number.isSafeInteger(n)&&n>0;
 const blank=()=>({bag:{},dress:{},labels:{}});
 let memory=blank(),volatile=false,data=null,loading,tab='bag',box,query='',filter='',pos=0,pick='',edit='',draft=null,cat='stock',note='',sub=[];
 const read=()=>{if(volatile)return JSON.parse(JSON.stringify(memory));try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.bag&&s.dress&&s.labels)return s}catch{}return JSON.parse(JSON.stringify(memory))};
 // Bag totals remain available to recipes. Each piece keeps its serial across slot swaps.
 function identify(s){
  if(!data)return false;
  const pieces=[],seen=new Set();
  let changed=false,serial=num(s.serial41)?s.serial41:0;
  for(const [k,n] of Object.entries(s.bag)){
   if(!num(n)||!data.items.get(k)?.slot)continue;
   const list=(s.instances??={})[k]??=[];
   // Keep oversized legacy imports intact without allocating millions of objects.
   while(list.length<Math.min(n,9999)){list.push({mods:[],attrs:[]});changed=true}
   for(const u of list)pieces.push(u)
  }
  for(const z of Object.values(s.dress)){
   if(!z.unit){z.unit={mods:[],attrs:[]};changed=true}
   pieces.push(z.unit)
  }
  for(const u of pieces)if(num(u.uid41))serial=Math.max(serial,u.uid41);
  for(const u of pieces){
   if(!num(u.uid41)||seen.has(u.uid41)){u.uid41=++serial;changed=true}
   seen.add(u.uid41)
  }
  if(serial&&serial!==s.serial41){s.serial41=serial;changed=true}
  return changed
 }
 const write=s=>{identify(s);window.Gear32?.invalidate(s.dress);memory=JSON.parse(JSON.stringify(s));try{localStorage.setItem(KEY,JSON.stringify(s));volatile=false}catch{volatile=true;window.SG?.notify?.('浏览器未能保存背包，本次更改只在当前页面有效')}};
 const qty=(s,k)=>num(s.bag[k])?s.bag[k]:0;
 function adjust(s,k,n){
  const v=qty(s,k)+n;if(!key(k)||!Number.isSafeInteger(v)||v<0||v<Forge16.stock(s,k).length)return false;
  if(v)s.bag[k]=v;else delete s.bag[k];return true
 }
 function move(id,name,n,dir){
  const k=key(id),s=read();if(!k||!num(n)||!adjust(s,k,n*dir))return false;
  if(dir>0&&name)s.labels[k]=String(name).slice(0,100);
  write(s);if(box?.open)paint();return true
 }
 const count=id=>qty(read(),key(id)),take=(id,n=1)=>move(id,'',n,-1),give=(id,name,n=1)=>move(id,name,n,1);
 const equipped=()=>Object.values(read().dress).filter(z=>!z.role||!window.Talent||Talent.job()===z.role).map(z=>z.name).filter(Boolean);
 const tostring=(name,id)=>name+' #'+String(id).replace(/^8:/,'');
 function build(t,r,f){
  const items=new Map(),byOut=new Map(),list=[],sets=[],materials=new Map(),books=new Map();
  function add(k,name,group='材料'){
   if(!k||items.has(k))return;
   items.set(k,{id:k,name,group})
  }
  for(const b of r.mixbook)for(const ref of b.slice(3,13))if(+ref){
   if(!books.has(ref))books.set(ref,new Set());books.get(ref).add(b[1])
  }
  for(const a of t.equip){
   if(!+a[21])continue;
   const gear=a[20]==='8',k=(gear?'8:':'')+a[21];
   add(k,a[5],slotNames[+a[2]]);const item=items.get(k);
   if(gear){
    item.slot=a[2]==='7'?(a[3]==='5'?'项链':'指环'):slotNames[+a[2]];
    item.role=+a[2]<7?a[3]:'';
    item.level=+a[4];
   }
  }
  add('gearSoul','装备魂');add('drillStone','装备打孔石');add('boostStone','装备强化石');
  for(const [id,name,slot] of [['ring150','沙海朔金指环','指环'],['chain150','沙海朔金项链','项链']]){
   items.set(id,{id,name,slot,level:150,group:'首饰',jewel:true})
  }
  for(const a of r.mixdata){
   const pairs=[...a[2].matchAll(/([^、，,:：*]+)\*(\d+)/g)];
   const filled=[4,5,6].filter(i=>+a[i]);
   if(filled.length===pairs.length&&filled.every((i,j)=>+a[i+3]===+pairs[j][2])){
    filled.forEach((i,j)=>{
     const n=pairs[j][1].trim();
     if(!materials.has(a[i]))materials.set(a[i],new Set());
     materials.get(a[i]).add(n)
    })
   }
   add(a[11],a[1],'副职产物')
  }
  for(const [k,names]of materials)if(names.size===1)add(k,[...names][0]);
  function recipe(a,isMix){
   const gear=!isMix&&a[20]==='8',id=isMix?a[11]:(gear?'8:':'')+a[21],item=items.get(id);
   const needs={};
   function req(k,v){if(+k&&+v){needs[k]=(needs[k]||0)+Number(v);add(k,'材料 #'+k)}}
   if(isMix){for(const i of [4,5,6])req(a[i],a[i+3])}
   else{
    for(const i of [10,12,14,16])req(a[i],a[i+1]);
    if(gear&&+a[23])req(a[23],1)
   }
   const q={raw:a,ref:(isMix?'m':'e')+a[0],id,item,name:isMix?a[1]:a[5],amount:isMix?+a[12]:1,needs,gear,isMix,
    src:a[0],extra:isMix?[...(books.get(a[0])||[])].join('、'):'',
    desc:isMix?a[2]:'',group:isMix?a[20]:a[2]};
   if(gear&&(+a[4]===150||a[5]==='萤珠飞流面')){q.simplified=true;item.level=150;q.needs={15875:1}}
   if(!byOut.has(id))byOut.set(id,[]);
   byOut.get(id).push(q);list.push(q)
  }
  for(const a of t.equip)if(+a[21])recipe(a,false);
  for(const a of r.mixdata)recipe(a,true);
  const byName=new Map();
  for(const x of items.values())if(x.slot){if(!byName.has(x.name))byName.set(x.name,[]);byName.get(x.name).push(x)}
  for(const a of r.dhsystipsbaseequipdata){
   const names=a.slice(3).filter(x=>x&&x!=='0');
   sets.push({ref:'s'+a[0],name:names[0],job:({5:'20',6:'21'})[a[2]]||a[2],names,pieces:names.map(name=>byName.get(name)||[]),source:a[0]})
  }
  Forge16.init({items,byOut,esc,qty,btn,balance,adjust,read,write},t,f);
  return {items,list,sets,byOut}
 }
 function init(){
  if(!loading)loading=Promise.all(['tables','records','forge16'].map(n=>window.SG.data(n))).then(([t,r,f])=>{data=build(t,r,f);const state=read();if(identify(state))write(state);return data}).catch(e=>{loading=null;throw e});
  return loading
 }
 function craft(s,q){
  if(!q.isMix)return Forge16.make(s,q);
  const rows=Object.entries(q.needs);
  if(!rows.length||rows.some(([k,n])=>!num(n)||qty(s,k)<n)||!num(q.amount))return false;
  for(const [k,n]of rows)if(!adjust(s,k,-n))return false;
  if(!adjust(s,q.id,q.amount))return false;
  s.labels[q.id]=q.item.name;write(s);return true
 }
 function wear(s,x){
  if(x?.level===150&&x.role&&window.Talent&&x.role!==Talent.job())return false;
  if(!x?.slot||!qty(s,x.id)||!Forge16.current(s,x.id)||!Forge16.canWear(s,x))return false;
  const unit=Forge16.extract(s,x.id);
  if(!adjust(s,x.id,-1))return false;
  const old=s.dress[x.slot];
  if(old&&!adjust(s,old.id,1))return false;
  if(old?.unit)Forge16.put(s,old.id,old.unit);
  s.dress[x.slot]={id:x.id,name:x.name,unit,...(x.level===150?{level:150,role:x.role||''}:{})};write(s);return true
 }
 function remove(s,slot){
  const x=s.dress[slot];if(!x||!adjust(s,x.id,1))return false;
  Forge16.put(s,x.id,x.unit);delete s.dress[slot];write(s);return true
 }
 const name=(s,k)=>data.items.get(k)?.name||s.labels[k]||'物品 #'+k;
 const btn=(v,text,attrs='')=>'<button type="button" data-cr="'+esc(v)+'" '+attrs+'>'+esc(text)+'</button>';
 const dd=(k,label,active)=>'<option value="'+esc(k)+'" '+(k===active?'selected':'')+'>'+esc(label)+'</option>';
 const el=k=>box.querySelector('[data-id="'+k+'"]');
 const meta=x=>[x.slot||x.group,x.role?(jobs[x.role]||'职业 '+x.role):'',x.level?x.level+' 级':''].filter(Boolean).join(' · ');
 const balance=(have,n)=>'<span class="'+(have<n?'cr-low':'cr-ok')+'">'+have+' / '+n+'</span>';
 function detail(q,s){
  if(!q.isMix)return Forge16.build(s,q,meta(q.item),sub.length);
  const m=q.item,k=q.id,needs=Object.entries(q.needs),ok=needs.length&&needs.every(([id,n])=>qty(s,id)>=n);
  const group=q.isMix?trades[q.group]||'副职组 '+q.group:meta(m);
  return '<div class="cr-head"><b>'+esc(q.name)+'</b><small>'+esc(group)+' · #'+esc(q.src)+'</small></div>'+
   (q.extra?'<p>'+esc(q.extra)+'</p>':'')+
   '<div class="cr-line">常规产出　'+esc(m.name)+' × '+q.amount+'<small>持有 '+qty(s,k)+'</small></div>'+
   (needs.length?'<p>材料　<span>已持有 / 所需</span></p>'+needs.map(([id,n])=>
    '<div class="cr-line"><div>'+esc(name(s,id))+'<small>　#'+id+'</small></div>'+balance(qty(s,id),n)+
    (data.byOut.get(id)?.some(v=>Object.keys(v.needs).length)?btn('make:'+id,'配方'):'')+btn('edit:'+id,'录入')+'</div>').join(''):'<p>原表没有列出材料，无法加工。</p>')+
   '<div class="cr-actions">'+btn('craft',q.gear?'打造':q.isMix?'加工':'合成','class="cr-gold" '+(ok?'':'disabled'))+
   (q.gear?btn('preview:'+k,'试穿')+btn('wear:'+k,'穿上',qty(s,k)?'':'disabled'):'')+
   (sub.length?btn('return','返回配方'):'')+'</div>'+
   '<p class="cr-note">'+(ok?'':'材料不足或配方为空。')+'只按表内材料和常规产出结算。未核实的费用、概率、等级及加成不计算。</p>'+
   (q.desc?'<details><summary>原配方说明</summary>'+esc(q.desc)+'</details>':'')
 }
 function entries(s){
  let rows=[];
  if(tab==='mod'||tab==='wash'){
   rows=data.list.filter(q=>q.gear&&(!filter||q.group===filter)&&(tab==='mod'?Forge16.canRecast(q.id):Forge16.canWash(q.id))).sort((a,b)=>Number(!!qty(s,b.id))-Number(!!qty(s,a.id)))
  }else if(tab==='bag'){
   const all=cat==='all';
   const ids=new Set(all?data.items.keys():[]);
   for(const k of Object.keys(s.bag))ids.add(k);
   rows=Array.from(ids,k=>data.items.get(k)||{id:k,name:name(s,k),group:'物品'}).filter(x=>!filter||(filter==='gear'?!!x.slot:!x.slot)).map(x=>({ref:x.id,id:x.id,name:x.name,subtitle:meta(x)+' · '+qty(s,x.id)}))
  }else if(tab==='sets'){
   rows=data.sets.filter(x=>!filter||x.job===filter)
  }else{
   rows=data.list.filter(q=>q.isMix===(tab==='mix')&&(!filter||q.group===filter))
  }
  if(['bag','wash','mod'].includes(tab))rows=rows.flatMap(row=>{
   const x=data.items.get(row.id),units=Forge16.stock(s,row.id);
   if(!x?.slot||!units.length)return [row];
   return units.map(u=>({...row,ref:row.ref+'@'+u.uid41,uid:u.uid41,subtitle:meta(x)+' · #'+u.uid41}))
  });
  const needle=query.trim().toLowerCase();
  return !needle?rows:rows.filter(x=>[x.name,x.id,x.src,x.extra,x.names?.join(' '),x.desc].join(' ').toLowerCase().includes(needle))
 }
 function editor(s,k){
  if(k==='wallet')return Forge16.wallet(s);
  if(!k||!data.items.has(k)&&!s.labels[k])return '';
  return '<form data-id="entry"><label>'+esc(name(s,k))+'　#'+esc(k.replace(/^8:/,''))+'<input data-id="qty" aria-label="背包数量" type="number" inputmode="numeric" min="0" step="1" required value="'+qty(s,k)+'"></label><div class="cr-actions">'+
   '<button class="cr-gold" type="submit">保存数量</button>'+btn('cancel','取消')+'</div><p>手动录入本机背包的实际数量，不含已穿戴的装备。</p></form>'
 }
 function bagInfo(s,v){
  const k=v?.id,x=data.items.get(k),worn=Object.entries(s.dress);
  return '<div class="cr-actions">'+btn('wallet','三国币 · 活力')+btn('stock','已持有',cat==='stock'?'class="cr-gold"':'')+btn('all','按原表录入',cat==='all'?'class="cr-gold"':'')+'</div>'+
   (v?'<div class="cr-head"><b>'+esc(v.name)+'</b><small>#'+esc(k.replace(/^8:/,''))+(v.uid?' · 编号 #'+v.uid:' · '+qty(s,k)+' 件')+'</small></div><p>'+esc(meta(x||{}))+'</p><div class="cr-actions">'+
   btn('edit:'+k,'录入数量')+(data.byOut.has(k)?btn('make:'+k,'查看配方'):'')+(x?.slot?btn('preview:'+k,'试穿'):'')+'</div>'+(x?.slot&&qty(s,k)?Forge16.optionsFor(s,v):Forge16.refineInfo(s,k)):'<p>背包中没有匹配的物品。可选择“按原表录入”填写个人库存。</p>')+
   '<h4>已穿戴</h4>'+(worn.map(([slot,z])=>'<div class="cr-line"><small>'+esc(slot)+'</small><div>'+esc(z.name)+Forge16.describe(z.id,z.unit,Object.fromEntries(worn.filter(([,a])=>!a.role||!window.Talent||a.role===Talent.job())))+'</div>'+btn('remove:'+slot,'脱下')+'</div>').join('')||'<p>暂无装备</p>')
 }
 function setInfo(s,v){
  const names=Object.values(s.dress).map(x=>x.name);
  return '<div class="cr-head"><b>'+esc(jobs[v.job]||'职业 '+v.job)+'</b><small>已穿戴 '+v.names.filter(n=>names.includes(n)).length+' / '+v.names.length+'</small></div>'+
  v.names.map((n,i)=>{
   const candidates=v.pieces[i],x=candidates.find(it=>qty(s,it.id))||candidates[0];
   return '<div class="cr-line"><div>'+esc(n)+'</div>'+(names.includes(n)?'<span class="cr-ok">已穿戴</span>':x&&qty(s,x.id)?btn('wear:'+x.id,'穿上'):'')+(x?.jewel?btn('edit:'+x.id,'录入首饰'):x?btn('make:'+x.id,'打造'):'<small>暂无配方</small>')+'</div>'
  }).join('')+'<p>按客户端搭配表列出原装备名称，未计算额外属性。</p>'
 }
 let shown=[];
 const perPage=8;
 function paint(chrome=false){
  if(!box?.open||!data)return;
  const s=read();
  box.dataset.view=tab;
  box.querySelector('.title16').textContent=({bag:'背包',mod:'装备提升',wash:'装备提升',equip:'装备打造',mix:'副职加工',sets:'套装'})[tab];
  if(chrome){
   const opts=tab==='bag'?[['gear','装备'],['items','物品']]:tab==='sets'?['1','2','3','4','20','21'].map(k=>[k,jobs[k]||'职业 '+k]):tab==='mix'?[...new Set(data.list.filter(q=>q.isMix).map(q=>q.group))].map(k=>[k,trades[k]||'副职组 '+k]):slotNames.map((v,i)=>[String(i),v]).slice(1,['wash','mod'].includes(tab)?7:undefined);
   el('tabs').innerHTML=Object.entries(TABS).map(([k,v])=>btn('tab:'+k,v,k===tab?'class="cr-gold" aria-pressed="true"':'')).join('');
   el('search').value=query;el('filters').innerHTML=dd('','全部',filter)+opts.map(([k,v])=>dd(k,v,filter)).join('')
  }
  shown=entries(s);
  const last=Math.max(0,Math.ceil(shown.length/perPage)-1);pos=Math.max(0,Math.min(pos,last));
  const page=shown.slice(pos*perPage,(pos+1)*perPage);
  const v=page.find(x=>x.ref===pick)||page[0];pick=v?.ref||'';
  if(v?.uid)Forge16.focusUnit(s,v.id,v.uid);
  el('rows').innerHTML=page.map(x=>'<button class="cr-choice" data-cr="choose:'+esc(x.ref)+'" aria-pressed="'+String(x===v)+'">'+
   '<span>'+esc(x.name)+'</span><small>'+esc(x.subtitle??(tab==='sets'?(jobs[x.job]||'职业 '+x.job)+' · #'+x.source:x.gear?meta(x.item)+(qty(s,x.id)?' · 持有 '+qty(s,x.id):''):'配方 #'+x.src))+'</small></button>').join('')||'<p>没有匹配的记录</p>';
  el('pages').innerHTML=btn('prev','上页',pos?'':'disabled')+'<small>'+(pos+1)+' / '+(last+1)+'</small>'+btn('next','下页',pos===last?'disabled':'');
  const info=el('info');
  info.innerHTML=(note?'<p role="status" class="cr-ok">'+esc(note)+'</p>':'')+editor(s,edit)+(draft?'<div class="cr-fit"><strong>试穿预览</strong><p>'+esc(Object.values({...s.dress,[draft.slot]:draft}).map(z=>z.name).join('、'))+'</p><small>仅预览搭配，不增加物品或属性。</small>'+btn('dismiss','结束试穿')+'</div>':'')+
   (tab==='bag'?bagInfo(s,v):!v?'':tab==='sets'?setInfo(s,v):['mod','wash'].includes(tab)?Forge16.enhance(s,v.id,tab):detail(v,s));
  info.scrollTop=0;
  if(!edit&&['mod','wash'].includes(tab))Forge16.showWash(s,v?.id,msg=>{note=msg;paint()});
  if(chrome)el('rows').scrollTop=0;
  if(chrome&&pick){const selected=el('rows').querySelector('[aria-pressed=true]');if(selected?.scrollIntoView)selected.scrollIntoView({block:'nearest'})}
  if(edit){const e=el('qty');if(e){e.focus({preventScroll:true});e.select?.()}}
 }
 function go(name){
  Forge16.reset();tab=Object.hasOwn(TABS,name)?name:'bag';query=filter=pick=edit=note='';draft=null;pos=0;sub=[];cat='stock';paint(true)
 }
 function clear(){note='';draft=null;edit=''}
 function click(event){
  const b=event.target.closest('[data-cr]');if(!b||b.disabled)return;
  const [cmd,...parts]=b.dataset.cr.split(':'),val=parts.join(':');
  if(cmd==='close'){box.close();return}
  if(cmd==='items'){box.close();open('items');return}
  if(!data)return;
  const s=read(),v=shown.find(row=>row.ref===pick);
  clear();
  if(cmd==='tab'){go(val);return}
  if(cmd==='choose'){pick=val;Forge16.reset()}
  if(cmd==='refine16')note=Forge16.refine(s,+val);
  if(cmd==='clear39'&&tab==='mod'&&v)return Forge16.confirmClear(s,v.id,msg=>{note=msg;paint()});
  if(cmd==='wallet')edit='wallet';
  if(['accept16','discard16','recast16','wash16','quality'].includes(cmd)&&v)note=Forge16.finish(s,v.id,cmd,val);
  if(cmd==='prev'||cmd==='next'){pos+=cmd==='prev'?-1:1;pick=''}
  if(cmd==='all'||cmd==='stock'){cat=cmd;pos=0;query=filter=pick='';paint(true);return}
  if(cmd==='edit')edit=val;
  if(cmd==='make'||cmd==='enhance'||cmd==='polish'){
   const q=data.byOut.get(val)?.[0];if(!q)return;
   sub.push({tab,query,filter,pos,pick,cat});
   tab=cmd==='enhance'?'mod':cmd==='polish'?'wash':q.isMix?'mix':'equip';query=filter='';pick=q.ref;
   if(cmd!=='make'){const u=Forge16.current(s,val);if(u?.uid41)pick+='@'+u.uid41}
   pos=Math.floor(entries(s).findIndex(x=>x.ref===pick)/perPage);paint(true);return
  }
  if(cmd==='return'&&sub.length){({tab,query,filter,pos,pick,cat}=sub.pop());paint(true);return}
  if(cmd==='craft'&&v?.needs){
   note=craft(s,v)?'已放入背包　'+v.item.name+' × '+v.amount:'材料不足，未扣除物品'
  }
  if(cmd==='preview')draft=data.items.get(val);
  if(cmd==='wear')note=wear(s,data.items.get(val))?'已穿上 '+name(s,val):'请检查职业、装备数量和未确认的洗炼结果';
  if(cmd==='remove')note=remove(s,val)?'已脱下并放入背包':'操作未完成';
  paint();
  if(cmd==='craft'&&note.startsWith('已放入')&&v?.gear)el('info').scrollTop=el('info').scrollHeight
 }
 function submit(e){
  e.preventDefault();
  if(edit==='wallet'){
   note=Forge16.storeWallet(read(),e.target)?'已保存':'请填写有效的非负整数';edit='';paint();return
  }
  const v=el('qty')?.value;
  if(!edit||!key(edit)||!/^\d+$/.test(v)||!Number.isSafeInteger(+v)){note='请填写有效的非负整数';paint();return}
  const s=read();
  if(data.items.get(edit)?.slot&&+v>9999){note='每种装备最多手动录入 9999 件';paint();return}
  if(+v<Forge16.stock(s,edit).length){note='数量不能少于已记录独立属性的装备件数';edit='';paint();return}
  if(+v)s.bag[edit]=+v;else delete s.bag[edit];
  s.labels[edit]=name(s,edit);note='已录入 '+s.labels[edit]+(data.items.get(edit)?.slot?'，共 '+Number(v)+' 件':' × '+Number(v));write(s);edit='';paint()
 }
 function mount(){
  box=document.createElement('dialog');box.id='cr15';box.setAttribute('aria-label','背包和打造');
  box.innerHTML='<div class="cr-bar"><div class="title16"></div>'+btn('items','物品','class="back32"')+'<nav data-id="tabs"></nav>'+btn('close','×','aria-label="关闭"')+'</div><div class="cr-body"><section class="cr-left"><div class="cr-search"><input type="search" data-id="search" placeholder="名称或编号" aria-label="搜索"><select data-id="filters" aria-label="分类"></select></div><div data-id="rows"></div><div data-id="pages"></div></section><section data-id="info"></section></div>';
  document.body.append(box);
  box.addEventListener('click',e=>{
   if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){box.close();return}}
   click(e)
  });
  box.addEventListener('change',e=>{
   if(!e.target.dataset.forge)return;
   const top=el('info').scrollTop;
   Forge16.change(e.target.dataset.forge,+e.target.value);
   if(e.target.dataset.forge==='copy'&&pick.includes('@')){
    const row=shown.find(x=>x.ref===pick),u=Forge16.current(read(),row.id);
    if(u)pick=pick.split('@')[0]+'@'+u.uid41
   }
   clear();paint();el('info').scrollTop=top
  });
  box.addEventListener('submit',submit);box.addEventListener('keydown',e=>e.stopPropagation());
  el('search').oninput=()=>{query=el('search').value;pos=0;pick='';clear();paint()};
  el('filters').onchange=()=>{filter=el('filters').value;pos=0;pick='';clear();paint()};
  window.addEventListener('storage',e=>{if(e.key===KEY&&box.open)paint()});
  const style=document.createElement('style');
  style.textContent=`
  #cr15{width:min(94vw,740px);height:min(92dvh,558px);max-height:96dvh;max-width:98vw;margin:auto;background:linear-gradient(150deg,#1d4255,#102636);color:#f9edcf;border:2px solid #d0ae68;border-radius:10px;padding:10px;box-shadow:inset 0 0 0 3px #172328,0 10px 34px #0008;line-height:1.4;font-size:14px}
  #cr15[open]{display:flex;flex-direction:column;gap:9px}#cr15::backdrop{background:#05152099}
  #cr15 *{box-sizing:border-box}#cr15 button,#cr15 select,#cr15 input{font:inherit;line-height:1.25;color:#ffedc4;border:1px solid #927d51;padding:7px 9px;border-radius:5px;background:#20445a;min-width:0}
  #cr15 input,#cr15 select{background:#0d2737;color:#fff}#cr15 button:disabled{opacity:.52}
  #cr15 .cr-bar,#cr15 nav,#cr15 .cr-search,#cr15 [data-id=pages],#cr15 .cr-line,#cr15 .cr-head,#cr15 .cr-actions{display:flex;align-items:center;gap:6px}
  #cr15 .cr-line,#cr15 .cr-head,#cr15 .cr-bar,#cr15 [data-id=pages]{justify-content:space-between}
  #cr15 .cr-bar{border-bottom:1px solid #dda75666;padding-bottom:7px}
  #cr15 [data-cr=close]{font-size:22px;line-height:1;padding:3px 8px}
  #cr15 .cr-gold,#cr15 [aria-pressed=true]{color:#fff3c1;background:linear-gradient(#815730,#57341c);border-color:#fadd8f}
  #cr15 .cr-body{display:grid;grid-template-columns:34% minmax(0,1fr);flex:1;min-height:0;gap:10px}
  #cr15 .cr-left{display:flex;flex-direction:column;min-height:0;gap:7px}
  #cr15 .cr-search input{flex:1;width:10px}#cr15 .cr-search select{max-width:45%}
  #cr15 [data-id=rows],#cr15 [data-id=info]{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#698598 transparent}
  #cr15 [data-id=rows]{flex:1}
  #cr15 .cr-choice{display:block;width:100%;text-align:left;margin-bottom:4px;background:#163547;border-color:#4c6978}
  #cr15 .cr-choice small{display:block;font-size:11px;margin-top:2px}
  #cr15 [data-id=info]{padding:11px;background:#0a1d2c85;border:1px solid #697978;border-radius:6px;overflow-wrap:anywhere}
  #cr15 .cr-head{flex-wrap:wrap;margin:6px 0}#cr15 b{font-size:17px;color:#ffdb86}
  #cr15 .cr-line{padding:6px 0;border-bottom:1px solid #637c8659;flex-wrap:wrap}
  #cr15 .cr-line div{flex:1;min-width:78px}
  #cr15 p,#cr15 small,#cr15 details{color:#bdd5df;font-size:12px}#cr15 p{margin:8px 0}#cr15 .cr-ok{color:#a8e7ac}#cr15 .cr-low{color:#ffb7a1}
  #cr15 .cr-actions{flex-wrap:wrap;margin:8px 0}#cr15 h4{margin:18px 0 2px;color:#ffdf96}
  #cr15 .cr-fit,#cr15 form{padding:9px;background:#254756;border:1px solid #bc9c61;border-radius:6px;margin:5px 0 12px}
  #cr15 form input{width:100%;margin-top:5px}#cr15 .cr-fit button{margin-left:5px}
  @media(max-width:560px) and (orientation:portrait){
   #cr15{height:93dvh;width:96vw;padding:8px}#cr15 nav{gap:3px}#cr15 nav button{font-size:13px;padding:7px 5px}
   #cr15 .cr-body{grid-template-columns:1fr;grid-template-rows:35% minmax(0,1fr);gap:5px}
   #cr15 [data-id=rows]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}
   #cr15 .cr-choice{font-size:13px;padding:4px;margin:0}
   #cr15 .cr-left{gap:4px}#cr15 [data-id=pages] button{padding:4px 8px}
  }
  @media(max-height:480px){
   #cr15{width:96vw;height:95dvh;padding:7px;font-size:13px}
   #cr15 button,#cr15 select,#cr15 input{padding:5px 6px}#cr15 .cr-bar{padding-bottom:4px}
   #cr15 [data-id=info]{padding:6px 9px}#cr15 .cr-line{padding:3px 0}#cr15 .cr-head,#cr15 p{margin:5px 0}
  }`;
  document.head.append(style)
 }
 async function open(view='bag',command=''){
  if((view==='items'||view==='workshop')&&window.Gear32){
   try{await init();return Gear32.open(view,{data,read,write,wear,remove,qty,adjust,esc,name,jobs,open})}
   catch(e){console.error(e);window.SG?.notify?.('物品页加载失败，请重试');return}
  }
  if(!box)mount();
  if(!box.open)box.showModal();
  if(!data)el('info').textContent='载入物品…';
  try{await init();go(view);if(command)click({target:{closest:()=>({dataset:{cr:command}})}})}
  catch(e){el('info').textContent='无法载入物品，请关闭后重试。';console.error(e)}
 }
 return {open,count,take,give,equipped}
})();
