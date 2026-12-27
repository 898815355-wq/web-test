"use strict";
// The client inventory and forging panels share the existing inventory, instances and wallet.
window.Gear32=(()=>{
 const weapons={1:'sword',2:'axe',3:'staff',4:'fan',20:'bow',21:'bell'};
 const art={'头部':'helm','上装':'chest','下装':'legs','护手':'gloves','鞋':'boots','面具':'mask','指环':'ring','项链':'necklace'};
 const mats={gearSoul:'soul',1649:'gem2',drillStone:'drill',boostStone:'boost',2786:'potion',15875:'mold',18930:'gem1',18931:'gem2',18932:'gem3'},gems=[18930,18931,18932],grades=['白','黄','橙','红'];
 const slots=['头部','项链','指环','面具','上装','护手','下装','鞋','武器'];
 const layout=[0,1,4,5,6,7,8,9,10];
 const job=()=>String(window.Talent?.job?.()||'1');
 let section='props',term='',listTop=0;
 let dialog,api,screen='bag',kind='',role='1',gem=1,pick='',view='',filter='',notice='',frame=0,form=false;
 const F=Forge16;
 const esc=s=>api.esc(s),item=k=>api.data.items.get(String(k)),qty=(s,k)=>api.qty(s,String(k));
 const name=(s,k)=>api.name(s,String(k)),stock=(s,k)=>F.stock(s,String(k));
 const button=(op,txt,attrs='')=>'<button type="button" data-g="'+esc(op)+'" '+attrs+'>'+txt+'</button>';
 const img=(id,alt='')=>'<img draggable="false" src="gear32/'+id+'.svg" alt="'+esc(alt)+'">';
 const on=v=>' aria-pressed="'+!!v+'"';
 const blocked=v=>v?' disabled':'';
 function icon(s,k){
  const x=item(k),file=mats[k]||(x?.slot==='武器'?weapons[x.role]:art[x?.slot]);
  if(file)return img(file);
  if((+k>=801&&+k<=820)||(+k>=1810&&+k<=1814))return '<img src="ui16/i'+k+'.png" alt="">';
  return '<span class="seal32">'+esc(name(s,k).replace(/^材料 #/,'').slice(0,2))+'</span>'
 }
 const R=Recast35;
 const valid=z=>{const role=R.meta[z?.id]?.role||z?.role;return !role||role===job()};
 function loadout(s){
  const dress=Object.fromEntries(Object.entries(s?.dress||{}).filter(([slot,z])=>{
   if(!z||!valid(z))return false;
   const meta=R.meta[z.id];return meta?slot===meta.slot:z.level===150&&!z.role
  }));
  const base={},charge={},rolled=new Map(),modified=new Map(),all={},specials=[];
  const add=(out,r)=>{for(const [p,v] of Object.entries(r||{}))out[p]=(out[p]||0)+v};
  let missing=0,unknownBoost=0,proc=0;
  for(const [slot,z] of Object.entries(dress)){
   const u=z.unit,w=F.white(z.id),up=F.charged(z.id,u?.plus);
   if(w)add(base,w);else if(z.role||R.meta[z.id])missing++;
   if(u?.plus&&!Object.keys(up).length)unknownBoost++;
   add(charge,up);
   for(const [p,v,n] of u?.attrs||[]){
    if(!Number.isFinite(v))continue;
    const sub=p===39||p===40,key=p+'_'+(sub?v:0);
    const row=rolled.get(key)||[p,sub?v:0,0];
    row[sub?2:1]+=sub?n:v;rolled.set(key,row);
    if(p<39)add(all,{[p]:p===12?v/100:p===14?-v/100:F.points(p,v)})
   }
   const mods=F.modsOf(u);
   for(const [key,v] of mods)if(F.mainStat(key))modified.set(key,(modified.get(key)||0)+v);
   if([...mods.keys()].some(n=>!F.mainStat(n)))specials.push([slot,z]);
   if(['8:266','8:66'].includes(z.id))proc=1550
  }
  add(all,base);add(all,charge);
  const applied=R.combine(dress,F),passive=R.passive(applied);
  add(all,{8:passive.hit,12:passive.critical,14:-passive.cast});
  return {dress,base,charge,rolled,modified,all,specials,missing,unknownBoost,applied,passive,proc}
 }
 const totals=s=>loadout(s).all;
 const KEY='sg.materials.local.v1';
 let cached=null,equipped35=null,cachedJob='',boostUntil=0,controlledUntil=0;
 function equipped(){
  if(!cached)try{cached=JSON.parse(localStorage.getItem(KEY)||'{}').dress||{}}catch{cached={}}
  if(!equipped35||cachedJob!==job()){
   cachedJob=job();equipped35=loadout({dress:cached});boostUntil=controlledUntil=0
  }
  return equipped35
 }
 function combat(target,t=0){
  const a=equipped(),magic=['3','4','21'].includes(job()),out=R.offense(a.applied,target,t);
  out.active=Object.values(a.dress).some(z=>R.meta[z.id]);
  out.flat=a.all[magic?3:1]||0;
  if(t<boostUntil){out.rate+=8;out.events.push('灵动 +8%')}
  if(a.proc&&Math.random()<.25){out.bonus=a.proc;out.events.push('额外伤害 +1550')}
  return out
 }
 function receive(hit,t){
  const a=equipped(),r=R.defend(a.applied,{...hit,controlled:hit.controlled||t<controlledUntil});
  if(r.boost)boostUntil=t+5000;
  if(r.guardStarted)controlledUntil=t+5000;
  return r
 }
 const invalidate=dress=>{
  const next=dress||null;
  if(next&&cached&&JSON.stringify(next)===JSON.stringify(cached))return;
  cached=next?JSON.parse(JSON.stringify(next)):null;equipped35=null
 };
 function open(target,context){
  api=context;
  if(!dialog)mount();
  section='props';term='';listTop=0;filter='';role=job();gem=1;pick=view=notice='';form=false;
  screen='bag';kind='';F.reset();
  if(target==='workshop')section='gear';
  paint();
  if(!dialog.open)dialog.showModal();
  fit();animate()
 }
 const modes={mod:'装备改造',wash:'装备洗炼',drill:'装备打孔',boost:'装备强化'};
 let mode='mod',chosen='',inputKeys=[];
 const eligible=k=>item(k)?.level===150&&!!item(k)?.role&&F.canRecast(k);
 function upgrade(s,target,ref=''){
  if(!modes[target])return;
  const same=screen==='up'&&chosen===ref;
  screen='up';mode=target;view='';form=false;term='';
  const requested=eligible(ref)&&qty(s,ref);
  const pending=target==='wash'&&!requested&&Object.keys(s.bag).find(k=>eligible(k)&&qty(s,k)&&stock(s,k).some(u=>u.pending));
  chosen=requested?ref:pending||Object.keys(s.bag).find(k=>qty(s,k)&&eligible(k))||'';
  if(!same&&chosen!==ref)F.reset(chosen);
  if(pending)F.change('copy',stock(s,pending).findIndex(u=>u.pending));
  paint()
 }
 function pieceButton(s,k,u,up){
  const n=name(s,k),tag='#'+u.uid41,active=up&&k===chosen&&F.current(s,k)===u;
  return button((up?'select:':'item:')+k,icon(s,k)+'<span>'+esc(n)+'</span><small>'+tag+'</small>',
   ' data-uid="'+u.uid41+'" title="'+esc(n)+' '+tag+'" aria-label="'+esc(n)+' '+tag+'" class="g'+(u.grade??0)+'"'+(up?on(active):''))
 }
 function enhanceUI(s){
  const list=Object.keys(s.bag).filter(k=>qty(s,k)&&eligible(k));
  if(!list.includes(chosen)){chosen=list[0]||'';F.reset(chosen)}
  const stages=Object.entries(modes).map(([id,label])=>button('mode:'+id,label,on(mode===id))).join('');
  const stash=list.map(k=>stock(s,k).map(u=>pieceButton(s,k,u,true)).join('')).join('')+
   Object.entries(s.dress).filter(([,z])=>eligible(z.id)).map(([slot,z])=>button('take:'+slot,icon(s,z.id)+'<span>'+esc(z.name)+' #'+z.unit?.uid41+'</span><small>脱下</small>')).join('');
  const bag='<div class="gearList32">'+(stash||'<p>暂无可提升的装备</p>')+'</div>';
  const coins='<span class="fund32">'+(s.wallet?.coin||0).toLocaleString()+'</span><span class="energy32">'+(s.wallet?.energy||0).toLocaleString()+'</span>';
  const top='<div class="upTop32">'+button('back','‹ 装备')+button('upstock','录入材料')+button('old:'+((mode==='wash')?'wash':'mod'),'其他等级')+'</div>';
  const content=chosen?work(s,chosen):'<div class="blank32"><b>'+modes[mode]+'</b><p>选择背包里的 150 级武器或防具。已经穿戴的装备，请先点击「脱下」。</p>'+button('back','返回装备页')+'</div>';
  return top+'<div class="nav32 upgradeNav32">'+stages+'</div><b class="bagHead32">150级装备　'+list.reduce((n,k)=>n+qty(s,k),0)+' 件</b>'+bag+coins+'<section class="right32">'+content+'</section>'
 }
 function work(s,k){
  const u=F.current(s,k),meta=item(k);
  if(mode==='mod'||mode==='wash')return F.enhance(s,k,mode);
  const p=F.step32(k,u,mode),total=qty(s,p.stone),next=Math.min(p.now+1,p.limit);
  const locked=!!u?.pending||!total||p.now>=p.limit||!Number.isInteger(p.rate);
  const header='<div class="workHead32">'+icon(s,k)+'<div><b>'+esc(meta.name)+'</b><div>150级 · '+meta.slot+' · '+api.jobs[meta.role]+'</div></div></div>'+F.copies(s,k);
  const marks=Array.from({length:p.limit},(_,i)=>'<i class="'+(i<p.now?'filled32':'')+'">'+(p.drill?'◉':'◆')+'</i>').join('');
  return header+'<div class="step32"><b>'+(p.drill?'已开启镶嵌位　'+p.now+' / '+p.limit:'强化等级　+'+p.now+' / +20')+'</b>'+
   '<div class="marks32 '+(p.drill?'sockets32':'')+'">'+marks+'</div>'+
   (p.now>=p.limit?'<strong>已达上限</strong>':p.drill?'下一级　镶嵌位 '+p.now+' → '+next:'下一级　强化 +'+p.now+' → +'+next)+'</div>'+
   '<h4>必要材料</h4><div class="req32"><div>'+icon(s,p.stone)+'<span>'+esc(name(s,p.stone))+'</span><strong class="'+(total?'yes32':'no32')+'">'+total+' / 1</strong></div></div>'+
   F.basePanel(k,u)+F.upgradeInfo(k,p)+
   (u?.pending?'<p class="no32">请先处理待确认的洗炼属性。</p>':'')+
   '<div class="nav32">'+button('upstock','补充材料')+button('develop',p.drill?'进行打孔':'进行强化','class="go32"'+blocked(locked))+'</div>'
 }
 function upMaterials(s){
  const keys={mod:['gearSoul','1649','2786'],wash:['2786'],drill:['drillStone'],boost:['boostStone']}[mode];
  inputKeys=keys.map(String);
  const field=(id,label,n)=>'<label>'+esc(label)+'<input type="number" min="0" max="9999999999" required step="1" inputmode="numeric" name="'+id+'" value="'+n+'"></label>';
  return popup('录入提升材料','<form><p>录入后会更新本机背包中的持有量。</p>'+keys.map(k=>field(k,name(s,k),qty(s,k))).join('')+
   '<div class="nav32"><button type="submit" class="go32">保存数量</button></div></form>')
 }
 function fromForge(e,b){
  if(screen!=='up'||form||!chosen||!dialog.contains(b)||b.disabled)return;
  const [cmd,...arg]=b.dataset.cr.split(':'),s=api.read();
  notice='';
  if(cmd==='clear39'&&mode==='mod')return F.confirmClear(s,chosen,msg=>{notice=msg;paint()});
  if(cmd==='polish'||cmd==='enhance')return upgrade(s,cmd==='polish'?'wash':'mod',chosen);
  if(cmd==='make')return legacy('equip','make:'+arg.join(':'));
  if(cmd==='edit'||cmd==='wallet')form=true;
  if(['quality','recast16','wash16','accept16','discard16'].includes(cmd))notice=F.finish(s,chosen,cmd,arg[0]);
  paint()
 }

 function mount(){
  dialog=document.createElement('dialog');dialog.id='gear32';
  dialog.onclick=click;dialog.onsubmit=submit;
  dialog.oninput=e=>{
   if(e.target.type!=='search')return;
   term=e.target.value;listTop=0;dialog.querySelector('.storage32').innerHTML=list(api.read())
  };
  dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='F2'){e.preventDefault();dialog.close()}};
  dialog.oncancel=e=>{if(form||view||screen!=='bag'){e.preventDefault();back()}};
  dialog.onclose=()=>cancelAnimationFrame(frame);
  dialog.onchange=e=>{
   const a=e.target.dataset;
   if(a.soul35){
    const val=+e.target.value;
    if([1,5,25,125,625,3125].includes(val)){soul35=val;refreshBook()}
    return
   }
   if(a.grole){role=e.target.value;enterForge(kind)}
   if(a.forge){const top=dialog.querySelector('.right32')?.scrollTop||0;F.change(a.forge,+e.target.value);paint();if(top)dialog.querySelector('.right32').scrollTop=top}
  };
  document.body.append(dialog);
  addEventListener('resize',fit);
  addEventListener('storage',e=>{if(e.key===KEY&&dialog.open){form=false;notice='已刷新背包';paint()}})
 }
 function fit(){
  if(!dialog)return;
  const bag=screen==='bag',portrait=innerWidth<540&&innerHeight>innerWidth&&(bag||screen==='up');
  dialog.dataset.phone=portrait?'1':'0';
  const up=screen==='up',w=portrait?394:up?600:bag?576:483,h=portrait?680:up?497:bag?514:507;
  dialog.style.zoom=String(Math.min(1,(innerWidth-4)/w,(innerHeight-4)/h))
 }
 function animate(){
  cancelAnimationFrame(frame);
  const step=t=>{
   if(!dialog.open)return;
   const c=dialog.querySelector('canvas');
   if(c)window.SG?.drawStanding?.(c,t);
   frame=requestAnimationFrame(step)
  };
  frame=requestAnimationFrame(step)
 }
 function paint(){
  const s=api.read(),bag=screen==='bag';
  dialog.dataset.screen=screen;dialog.setAttribute('aria-label',screen==='up'?'装备提升':bag?'物品':kind==='weapon'?'武器打造':'防具打造');
  dialog.innerHTML='<div class="skin32"></div>'+button('close','<img src="hud4/Close_Btn.png" alt="">','class="exit32" aria-label="关闭物品"')+
   (screen==='up'?enhanceUI(s):bag?inventory(s):forge(s))+
   (form?(screen==='up'?upMaterials(s):materials(s)):view?details(s):'')+
   (notice?'<div class="msg32" role="status">'+esc(notice)+'</div>':'');
  fit();
  if(screen==='up'&&!form&&['mod','wash'].includes(mode)){
   F.showWash(s,chosen,msg=>{notice=msg;paint()})
  }
  if(screen==='up')dialog.querySelector('.gearList32 [aria-pressed=true]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  const rail=dialog.querySelector('.scrollArea32');
  if(rail){rail.scrollTop=listTop;rail.onscroll=()=>{listTop=rail.scrollTop}}
 }
 function inventory(s){
  const numbers=totals(s);
  const profile='<div class="char32"><b>白白的花生</b><span>'+api.jobs[job()]+'　Lv.<span id="gearLv59">'+(typeof Scene58!=='undefined'?Scene58.level():150)+'</span></span><canvas width="196" height="223" aria-label="当前角色"></canvas>'+
   '<div class="values32" title="150级装备已核实攻防合计">'+[1,2,3,4].map((id,i)=>'<div><em>'+['物攻','物防','术攻','术防'][i]+'</em>+'+(numbers[id]||0)+'</div>').join('')+'</div></div>';
  const worn=slots.map((a,i)=>{
   const pos=layout[i],z=s.dress[a],label=a+' · '+(z?z.name:'未穿戴');
   return button('slot:'+a,z?icon(s,z.id):'<span>'+a+'</span>','class="slot32 '+(z?'held32 g'+(z.unit?.grade||0):'')+(!valid(z)?' muted32':'')+'" title="'+esc(label)+'" aria-label="'+esc(label)+'" style="--left:'+(pos<6?53:237)+'px;--top:'+(113+42*(pos%6))+'px;--ord:'+i+'"')
  }).join('');

  const tabs=[['props','道具','gear32/mold.svg'],['gear','装备','gear32/sword.svg'],['wardrobe','炫装','gear32/chest.svg'],['mix','商城','gear32/gem1.svg'],['arts','奥义','gear32/fan.svg'],['ghost','元神','gear32/gem3.svg'],['beast','宠物','gear32/bell.svg']];
  const cols=section==='gear'?[['','全部'],['武器','武器'],['防具','防具'],['首饰','饰品'],['面具','面具'],['worn','身上']]:[['','全部'],['mats','材料'],['cons','恢复'],['quest','任务'],['scroll','打造卷'],['other','其他']];
  return profile+'<div class="dressing32">'+worn+'</div>'+
   '<div class="money32">'+['三国币','钱庄存款','五铢','行脚账单','军团点券'].map((x,i)=>'<div><span>'+x+'</span>'+(i===0?(s.wallet?.coin||0).toLocaleString('zh-CN'):'—')+'</div>').join('')+'</div>'+
   '<div class="wallet32">'+button('wallet','<img src="hud4/Money_Icon.png" alt="">钱庄')+button('old:bag','<img src="gear32/mold.svg" alt="">理财','title="管理背包"')+'</div>'+
   '<section class="bank32"><div class="menu32">'+tabs.map(([k,title,art])=>button('switch:'+k,'<img src="'+art+'" alt="">'+title,on(section===k))).join('')+'</div>'+
   '<div class="filters32">'+cols.map(([k,title])=>button('filter:'+k,title,on(filter===k))).join('')+'</div>'+
   '<div class="storage32">'+list(s)+'</div>'+
   '<div class="bar32"><span>容量 '+Object.keys(s.bag).reduce((n,k)=>n+(item(k)?.slot?qty(s,k):Number(qty(s,k)>0)),0)+'/99</span><input type="search" value="'+esc(term)+'" aria-label="搜索物品" placeholder="请输入道具名">'+button('search','⌕','aria-label="查找"')+button('supply','录入','title="材料录入"')+'</div></section>'+
   '<div class="aux32">'+button('guide','职业','class="book33" title="查看六职业装备"')+button('mode:mod','改造')+button('mode:wash','洗炼')+button('mode:drill','打孔')+button('mode:boost','强化')+'</div>'
 }
 function list(s){
  const gear=section==='gear',tag=term.trim().toLowerCase();
  const matches=n=>!tag||n.toLowerCase().includes(tag);
  let rows='';
  if(gear&&(!filter||filter==='武器'||filter==='防具'))for(const k of ['weapon','armor']){
   const text=(k==='weapon'?'武器':'装备')+'打造卷';
   if(matches(text)&&(!filter||filter===(k==='weapon'?'武器':'防具')))rows+=button('scroll:'+k,img(k+'scroll')+'<span>'+text+'</span><small>150级</small>','class="scroll32" aria-label="'+text+'"')
  }
  const keys=Object.keys(s.bag).filter(k=>qty(s,k)>0&&!!item(k)?.slot===gear);
  for(const k of keys.sort((a,b)=>Number(!!mats[b])-Number(!!mats[a])||a.localeCompare(b,'zh',{numeric:true}))){
   const x=item(k),n=name(s,k),u=stock(s,k)[0];
   const group=gear?(['指环','项链'].includes(x.slot)?'首饰':['武器','面具'].includes(x.slot)?x.slot:'防具'):
    (mats[k]||x?.group==='材料'?'mats':/卷$/.test(n)?'scroll':/药|丸|汤|酒|饼|糕|粮|肉|包子/.test(n)?'cons':/任务|腰牌|令牌/.test(n)?'quest':'other');
   if(filter&&group!==filter||!gear&&!matches(n+' '+k))continue;
   if(gear){rows+=stock(s,k).filter(unit=>matches(n+' '+k+' #'+unit.uid41)).map(unit=>pieceButton(s,k,unit,false)).join('');continue}
   rows+=button('item:'+k,icon(s,k)+'<span>'+esc(n)+'</span><small>×'+qty(s,k)+'</small>','title="'+esc(n)+'" aria-label="'+esc(n)+' ×'+qty(s,k)+'" class="g'+(u?.grade??0)+'"')
  }
  if(gear&&(!filter||filter==='worn'))for(const [slot,z] of Object.entries(s.dress)){
   if(matches(z.name+' #'+z.unit?.uid41))rows+=button('slot:'+slot,icon(s,z.id)+'<span>'+esc(z.name)+'</span><small>#'+z.unit?.uid41+'</small><i>使用中</i>','class="g'+(z.unit?.grade||0)+'"')
  }
  return '<div class="scrollArea32">'+(rows||'<div class="empty32">没有符合条件的物品</div>')+'</div>'
 }
 function enterForge(next,ref=''){
  screen='forge';kind=next;view='';form=false;
  const q=choices().find(q=>q.id===ref)||choices()[0];pick=q.id;F.reset(pick);paint()
 }
 function choices(){
  return api.data.list.filter(q=>q.simplified&&(q.item.role===role||q.item.slot==='面具')&&(kind==='weapon'?(q.item.slot==='武器'):(q.item.slot!=='武器')))
 }

 function forge(s){
  const list=choices(),q=list.find(t=>t.id===pick)||list[0];
  const x=q.item,mask=x.slot==='面具',have=qty(s,x.id);
  F.change('gem',gem);
  const crystal=gems[gem-1],ok=qty(s,15875)>0&&qty(s,crystal)>0;
  const left=list.map(t=>button('choose:'+t.id,icon(s,t.id)+'<span>'+esc(t.item.name)+(t.item.slot==='面具'?' · '+t.raw[21]:'')+'</span>',on(t.id===pick))).join('');
  const gradeSelect=gems.map((k,i)=>button('gem:'+(i+1),icon(s,k)+grades[i+1]+'玉 ×'+qty(s,k),on(gem===i+1)+' aria-label="'+esc(name(s,k))+'"')).join('');
  const req=k=>'<div>'+icon(s,k)+'<span>'+esc(name(s,k))+'</span><strong class="'+(qty(s,k)?'yes32':'no32')+'">'+qty(s,k)+' / 1</strong></div>';
  
  return '<div class="forgeTop32">'+button('back','‹ 装备')+button('old:equip','全部配方')+'</div>'+
   '<div class="exp32">'+(s.wallet?.exp||0).toLocaleString('zh-CN')+'</div>'+
   '<div class="forgeName32"><b>'+esc(x.name)+'</b><span>150　'+(mask?'通用':api.jobs[role])+' · '+esc(x.slot)+'</span><select data-grole="1" aria-label="打造职业">'+Object.entries(api.jobs).map(([v,n])=>'<option value="'+v+'" '+(v===role?'selected':'')+'>'+n+'</option>').join('')+'</select></div>'+
   '<section class="recipes32"><div class="nav32">'+button('scroll:weapon','武器',on(kind==='weapon'))+button('scroll:armor','防具',on(kind==='armor'))+'</div><div class="links32">'+left+'</div><div class="hint32">'+(role===job()?'当前职业　'+api.jobs[role]:'当前为'+api.jobs[job()]+'，可跨职业打造')+'</div></section>'+
   '<section class="bench32"><div class="name32">'+icon(s,pick)+'<b>'+esc(x.name)+'</b><small>持有 '+have+'</small></div>'+
   '<div class="req32">'+req(15875)+req(crystal)+'</div><div class="gem32">'+gradeSelect+'</div>'+
   '<div class="result32"><b class="color'+gem+'">'+grades[gem]+'装 · '+esc(x.name)+'</b>'+
   (mask?'<p>通用面具　编号 '+q.raw[21]+'</p>':F.basePanel(pick)+F.preview(pick,gem).replace('<details ','<details open '))+'</div></section>'+
   '<div class="forgeFoot32">'+button('supply','录入材料')+button('craft','进行打造','class="go32"'+blocked(!ok))+'</div>'
 }
 // Select a class for browsing independently of the active character.
 let guideJob='1',guideId='',guideGrade=3,guidePane='base',soul35=3125,star35=5;
 function guideRecast(k){
  const grades=['破裂','劣质','普通','精致','无暇','完美'];
  const table=F.recastTable(k,soul35);
  if(table.length!==5)return '';
  return '<div class="soul35"><span>装备魂</span><select aria-label="查看装备魂品质" data-soul35="1">'+
    [1,5,25,125,625,3125].map((v,i)=>'<option value="'+v+'"'+(v===soul35?' selected':'')+'>'+grades[i]+' · '+v+' 积分</option>').join('')+'</select></div>'+
    '<div class="cap33">选择星级 · 各星改造成功率</div><div class="stars35">'+
    table.map((row,i)=>button('star35:'+(i+1),(i+1)+' 星<b>'+row[8]/100+'%</b>',on(star35===i+1))).join('')+'</div>'+
    F.recastBook(k,soul35,star35)
 }
 function jobPieces(j){
  return api.data.list.filter(q=>q.simplified&&q.item.role===j&&q.item.level===150).sort((a,b)=>+a.raw[2]-b.raw[2])
 }
 function guide(s){
  const roleName=api.jobs[guideJob],pieces=jobPieces(guideJob);
  const tabs=Object.entries(api.jobs).map(([id,n])=>button('browse:'+id,n,on(id===guideJob))).join('');
  const selected=pieces.find(q=>q.id===guideId)||pieces[0];
  if(!selected)return popup('职业装备','未找到此职业的装备资料。');
  const {item:x,id:k}=selected;
  const tiles=pieces.map(q=>button('inspect:'+q.id,icon(s,q.id)+'<span><small>'+q.item.slot+
   (s.dress[q.item.slot]?.id===q.id?' · 身上':qty(s,q.id)?' · 背包 '+qty(s,q.id):'')+'</small><b>'+esc(q.item.name)+'</b></span>',
   on(q.id===k)+' aria-label="'+esc(q.item.name)+'"')).join('');
  const colors=gems.map((_,i)=>button('showGrade:'+(i+1),grades[i+1]+'装',on(i+1===guideGrade))).join('');
  const active=job()===guideJob;
  const tabs35='<div class="nav32 booktabs35">'+button('pane35:base','装备属性',on(guidePane==='base'))+button('pane35:recast','改造详表',on(guidePane==='recast'))+button('pane35:charge','强化预览',on(guidePane==='charge'))+'</div>';
  const actions=button('catalogCraft:'+k,'前往打造','class="go32"')+
    (active?button('sum','穿戴属性'):button('activate:'+guideJob,'切换为'+roleName));
  return popup('150级装备 · '+roleName,'<div class="guide33"><div class="roles33">'+tabs+'</div>'+
   '<div class="tiles33">'+tiles+'</div>'+tabs35+(guidePane==='base'?'<div class="nav32 colors33">'+colors+'</div>':'')+
   '<div class="catalog33"><div class="name32"><b class="color'+guideGrade+'">'+esc(x.name)+'</b><small>'+x.slot+' · 编号 '+k.slice(2)+'</small></div>'+
    (guidePane==='recast'?guideRecast(k):guidePane==='charge'?F.basePanel(k)+F.chargeList(k).replace('<details ','<details open '):
    F.basePanel(k)+F.samplePanel(k)+F.preview(k,guideGrade).replace('<details ','<details open ')+F.schedule(k))+'</div>'+
    (guidePane==='recast'?button('trial','查看穿戴减伤与四象','class="atlas35"'):'')+
    (!active?'<p>当前职业为'+api.jobs[job()]+'。切换后原职业专属装备暂不生效，可随时切回。</p>':'')+
    '<div class="nav32 act33">'+actions+'</div></div>')
 }
 let trialBack='guide',trialSource='worn',trialLog=[],trialUntil=0;
 const trialHits={physical:['物理攻击',{type:'physical'}],magic:['法术攻击',{type:'magic'}],
  crit:['物理暴击',{type:'physical',crit:true}],combo:['法术连击',{type:'magic',combo:true}],
  stun:['眩晕攻击',{type:'physical',control:'眩晕'}],frozen:['冰冻攻击',{type:'magic',control:'冰冻'}],
  faint:['气绝',{type:'physical',control:'眩晕',source:'气绝'}],glove:['护手击晕',{type:'physical',control:'眩晕',source:'豪杰护手击晕'}],
  yx:['游侠晕阵',{type:'physical',control:'眩晕',source:'游侠晕阵'}]};
 function trialLoadout(s){
  if(trialSource!=='sample')return loadout(s);
  const dress=F.referenceDress(),applied=R.combine(dress,F);
  return {dress,applied,passive:R.passive(applied)}
 }
 function trialPanel(s){
  const {dress,applied,passive:p}=trialLoadout(s),example=trialSource==='sample';
  const tags=[['基础生命',p.hpPct,'%'],['基础体力',p.mpPct,'%'],['物理减伤',p.physical,'%'],['法术减伤',p.magic,'%'],['命中',p.hit,''],['回避',p.evade,''],['伤害强化',p.damage,'%'],['必伤',p.critical,''],['蓄气缩短',p.cast,'']];
  const tabbar='<div class="nav32 booktabs35">'+button('source35:worn','我的穿戴',on(!example))+button('source35:sample','阴阳士实装',on(example))+'</div>';
  const head=example?'取自录屏的六件装备，仅演练改造属性，不写入背包。':'只计算当前穿戴且职业匹配的 150 级装备。';
  const cells=tags.map(([n,v,u])=>'<span>'+n+'<b>'+(v?'+'+v+u:'—')+'</b></span>').join('');
  const grid=Object.entries(dress).map(([slot,z])=>{
   const link=applied.matches[slot],entries=[...F.modsOf(z.unit)].filter(([n])=>!F.mainStat(n));
   if(!entries.length)return '';
   return '<div class="procrow35"><b>'+esc(slot)+'</b><span>'+entries.map(([n,v])=>esc(R.display(n))+' +'+v).join('、')+
    '<small>'+(link?link.sign+(link.power!=null?' +'+link.power:''):'未记录四象')+'</small></span>'+
    (link?.active?'<span class="active35">已激活<small>来自'+link.paired.join('、')+'</small></span>':'<span>未激活<small>'+(link?'需'+link.need:'无配对信息')+'</small></span>')+'</div>'
  }).join('');
  const rival=R.combine(F.referenceDress(),F);
  const pointRows=R.counter(rival,applied).filter(o=>o.strength).map(o=>'<div class="strike35"><span>'+o.label+'之力合计 +'+o.strength+'</span><span>抵消 '+o.blocked+'</span><b>剩余 '+o.remaining+' 点</b></div>').join('');
  const result=trialLog.map(([n,r])=>'<div class="strike35"><span>'+n+'</span><b>'+r.amount+'</b><span>减伤 '+r.reduction+'%</span>'+
   (r.events.length?'<small>'+r.events.join(' · ')+'</small>':'')+'</div>').join('');
  return popup('防具演练 · '+(example?'阴阳士':api.jobs[job()]),'<div class="trial35">'+tabbar+
   '<p class="explain33">'+head+'</p><div class="cells35">'+cells+'</div>'+
   '<h4>受击演练 · 每击基准 10,000</h4><div class="hits35">'+Object.entries(trialHits).map(([key,[n]])=>button('hit35:'+key,n)).join('')+'</div>'+
   '<div class="history35" role="status">'+(result||'<p class="explain33">点击攻击类型，查看减伤后的数值和本次触发的特效。</p>')+'</div>'+
   '<p class="explain33">触发控制减伤后，5 秒内继续受击可观察效果。气绝与豪杰护手击晕不会开启减伤。切换穿戴可重置演练。暴击和连击均按已产生的伤害计算。仅核算改造减伤，未核实的等级效果不折算。</p>'+
   '<h4>四象与特殊能力</h4>'+(grid||'<p class="explain33">当前没有已获得特殊能力的装备。</p>')+
   '<h4>四象抵消 · 对手为录屏阴阳士</h4>'+pointRows+
   '<p class="explain33">同名之盾抵消同名之力。新装备点数为模拟值，缺失点数不计。点数与伤害的换算未核实，单独列出。</p>'+'</div>')
 }
 function summary(s){
  const a=loadout(s),count=Object.keys(a.dress).length;
  const show=(title,data)=>'<h4>'+title+'</h4><div class="white34">'+(F.flatText(data)||'—')+'</div>';
  const table=show('基础白字',a.base)+show('强化加成',a.charge)+
    '<h4>附加属性</h4>'+([...a.rolled.values()].map(r=>'<div class="aff">'+esc(F.value(r))+'</div>').join('')||'—')+
    '<h4>改造属性</h4>'+([...a.modified].map(([n,v])=>'<div class="recast16">'+esc(F.modText(n,v))+'</div>').join('')||'暂无改造属性')+
    a.specials.map(([slot,z])=>'<h4>'+esc(slot)+' · '+esc(z.name)+'</h4>'+F.specialPanel(z.id,z.unit,a.dress)).join('')+
    (a.missing||a.unknownBoost?'<p class="explain33">'+[a.missing?a.missing+' 件白字':'',a.unknownBoost?a.unknownBoost+' 件强化加成':''].filter(Boolean).join('、')+'未核实，未计入。</p>':'')+
    '<p class="explain33">按当前职业汇总。伤害强化与体力、生命百分比分开计算。地图仅模拟已支持的攻击和近战受击效果。</p>';
  return popup(api.jobs[job()]+' · 穿戴属性　'+count+' 件','<div class="sum33">'+(count?table:'<p>尚未穿戴本职业的 150 级装备。</p>')+'</div><div class="nav32">'+button('guide','六职业装备')+button('trial','防具演练','class="go32"')+'</div>')
 }
 function details(s){
  const [mode,...parts]=view.split(':'),ref=parts.join(':'),worn=mode==='slot',z=worn?s.dress[ref]:null;
  const k=worn?z?.id:ref,x=item(k);
  if(mode==='guide')return guide(s);
  if(mode==='sum')return summary(s);
  if(mode==='trial')return trialPanel(s);
  if(mode==='shop')return popup('商城','<p>本地版不连接端游商城。可在背包中录入已持有的物品。</p>'+button('old:bag','背包管理'));
  if(!x)return popup('物品',k?'<p>'+esc(name(s,k))+' × '+qty(s,k)+'</p>'+button('old:bag','背包管理'):'<p>该部位未穿戴装备。</p>');
  const u=worn?z?.unit:F.current(s,k),q=api.data.byOut.get(k)?.[0];
  const locked=x.level===150&&x.role&&x.role!==job();
  let html='<div class="detail32">'+icon(s,k)+'<div><b>'+esc(x.name)+'</b><p>'+esc([x.level?x.level+'级':'',api.jobs[x.role]||'',x.slot||x.group,worn?(valid(z)?'已穿戴':'职业不符，未生效'):x.slot?'':'持有 '+qty(s,k)].filter(Boolean).join(' · '))+'</p></div></div>';
  if(x.slot){
   html+=(!worn?F.copies(s,k):u?.uid41?'<small>装备编号 #'+u.uid41+'</small>':'')+F.describe(k,u,worn&&!locked?loadout(s).dress:null);
   if(locked)html+='<p class="no32">需要'+api.jobs[x.role]+'。当前为'+api.jobs[job()]+'。</p>'+button('guide:'+x.role,'查看'+api.jobs[x.role]+'装备');
   if(eligible(k))html+=F.preview(k,u?.grade)+F.schedule(k,3125,u?.mods?.length||0);
   if(x.jewel)html+='<p>可在端游主城的兑换天使处用朔金首饰碎片兑换。本页支持录入已获得的首饰。</p>';
   if(x.slot==='面具')html+='<p>面具编号 '+esc(x.id.slice(2))+'</p>';
   if(!worn&&x.slot&&s.dress[x.slot])html+='<p>当前穿戴　'+esc(s.dress[x.slot].name)+'</p>';
   const can=!worn&&F.canWear(s,x);
   if(!worn&&!locked&&u?.pending)html+='<p class="no32">有待确认的洗炼结果</p>';
   html+='<div class="nav32">'+(worn?button('remove:'+ref,'脱下'):button('wear:'+k,'穿上','class="go32"'+blocked(!can)))+
   (!worn&&F.canRecast(k)?button('enhance:'+k,'装备改造'):'')+(!worn&&F.canWash(k)?button('polish:'+k,'属性洗炼'):'')+'</div>'
  }else html+=button('manage:'+k,'录入数量');
  if(eligible(k)&&!worn)html+='<div class="nav32">'+button('drill:'+k,'装备打孔')+button('boost:'+k,'装备强化')+'</div>';
  if(q?.simplified)html+=button('recipe:'+k,'查看打造');
  else if(q)html+=button('make:'+k,'查看配方');
  if(mats[k])html+=button('supply','材料录入');
  return popup(worn?'身上装备':'物品详情',html)
 }
 function popup(title,html){
  return '<div class="veil32" data-g="back"><div class="pop32" role="dialog" aria-label="'+title+'"><div class="name32"><b>'+title+'</b>'+button('back','返回')+'</div>'+html+'</div></div>'
 }
 const supplyKeys=['15875','18930','18931','18932','drillStone','boostStone','2786','gearSoul','1649','ring150','chain150'];
 function materials(s){
  return popup('录入本机库存','<form><p>输入未穿戴的实际数量。每件消耗 1 个装备打造膜和 1 枚晶玉。</p>'+
   supplyKeys.map(k=>'<label>'+icon(s,k)+esc(name(s,k))+'<input type="number" min="'+stock(s,k).length+'" max="'+(item(k)?.slot?Math.max(9999,qty(s,k)):9999999)+'" required step="1" inputmode="numeric" name="'+k+'" value="'+qty(s,k)+'" aria-label="'+esc(name(s,k))+'"></label>').join('')+
   '<div class="nav32">'+button('fill','按一套填入材料')+'<button type="submit" class="go32">保存数量</button></div></form>')
 }
 function submit(e){
  e.preventDefault();if(!form)return;
  const s=api.read();
  for(const k of (screen==='up'?inputKeys:supplyKeys)){
   const n=e.target.elements.namedItem(k).value;
   if(!/^\d+$/.test(n)||+n>9999999999||+n<stock(s,k).length)return;
   if(+n){s.bag[k]=+n;s.labels[k]=item(k).name}else delete s.bag[k]
  }
  for(const id of ['coin','energy' ]){
   const v=e.target.elements.namedItem(id);if(v&&/^\d+$/.test(v.value)&&+v.value<=9999999999)(s.wallet??={})[id]=+v.value
  }
  api.write(s);form=false;view='';notice='库存已保存';paint()
 }
 function back(){
  notice='';
  if(form)form=false;
  else if(view==='trial')view=trialBack;
  else if(view)view='';
  else if(screen==='forge'||screen==='up'){screen='bag';section='gear';term='';listTop=0;filter=''}
  else{dialog.close();return}
  paint()
 }
 function legacy(target,cmd){
  dialog.close();api.open(target,cmd)
 }
 function refreshBook(){
  const top=dialog.querySelector('.pop32')?.scrollTop||0;
  paint();const el=dialog.querySelector('.pop32');if(el)el.scrollTop=top
 }
 function click(e){
  const raw=e.target.closest('[data-cr]');if(raw)return fromForge(e,raw);
  const b=e.target.closest('[data-g]');
  if(!b||b.disabled||!dialog.contains(b)||(b.classList.contains('veil32')&&e.target!==b))return;
  const [op,...a]=b.dataset.g.split(':'),key=a.join(':'),s=api.read();
  if((form||view)&&!b.closest('.veil32'))return;
  notice='';
  if(op==='pane35'&&['base','recast','charge'].includes(key)){guidePane=key;paint();return}
  if(op==='star35'&&+key>=1&&+key<=5){star35=+key;refreshBook();return}
  if(op==='guide'||op==='browse'){
   guideJob=api.jobs[key]?key:job();guideId='';view='guide';paint();return
  }
  if(op==='inspect'){guideId=key;paint();return}
  if(op==='showGrade'){guideGrade=+key;paint();return}
  if(op==='sum'){view='sum';paint();return}
  if(op==='trial'){
   trialSource=Object.values(loadout(s).dress).some(z=>R.meta[z.id])?'worn':'sample';
   trialBack=view;trialUntil=0;trialLog=[];view='trial';paint();return
  }
  if(op==='source35'&&view==='trial'){trialSource=key;trialUntil=0;trialLog=[];paint();return}
  if(op==='hit35'&&view==='trial'&&trialHits[key]){
   const [name,hit]=trialHits[key],a=trialLoadout(s);
   const now=performance.now(),r=R.defend(a.applied,{amount:10000,...hit,controlled:now<trialUntil});
   if(r.guardStarted)trialUntil=now+5000;
   trialLog.unshift([name,r]);trialLog.length=Math.min(5,trialLog.length);
   refreshBook();return
  }
  if(op==='activate'&&api.jobs[key]&&key===guideJob){
   window.Talent.selectJob(key);role=job();view='';section='gear';screen='bag';listTop=0;term=filter='';
   notice='当前职业　'+api.jobs[job()];paint();return
  }
  if(op==='catalogCraft'){
   const q=jobPieces(guideJob).find(t=>t.id===key);if(!q)return;
   role=guideJob;gem=guideGrade;
   return enterForge(q.item.slot==='武器'?'weapon':'armor',q.id)
  }
  if(op==='close')return dialog.close();
  if(op==='back')return back();
  if(op==='old')return legacy(key);
  if(op==='wallet')return legacy('bag','wallet');
  if(op==='switch'){
   if(key==='mix'){view='shop:';paint();return}
   if(!['props','gear'].includes(key)){dialog.close();window.SG.panel(key);return}
   section=key;filter=term='';listTop=0
  }
  if(op==='search'){dialog.querySelector('input[type=search]').focus();return}
  if(op==='mode')return upgrade(s,key,screen==='up'?chosen:'');
  if((op==='select'||op==='item')&&b.dataset.uid){F.reset(key);if(!F.focusUnit(s,key,+b.dataset.uid)){notice='装备已移动，请重新选择';paint();return}}
  if(op==='select'){if(!b.dataset.uid)F.reset(key);return upgrade(s,mode,key)}
  if(['enhance','polish','drill','boost'].includes(op)&&eligible(key))return upgrade(s,({enhance:'mod',polish:'wash'})[op]||op,key);
  if(op==='take'&&screen==='up'){
   const z=s.dress[key];if(!z||!api.remove(s,key))return;
   F.reset(z.id);F.focusUnit(s,z.id,z.unit?.uid41);return upgrade(s,mode,z.id)
  }
  if(op==='upstock')form=true;
  if(op==='develop'&&screen==='up'&&chosen)notice=F.develop(s,chosen,mode);
  if(['enhance','polish','make','manage'].includes(op))return legacy('bag',(op==='manage'?'edit':op)+':'+key);
  if(op==='scroll')return enterForge(key);
  if(op==='recipe'){const x=item(key);role=x.role||job();return enterForge(x.slot==='武器'?'weapon':'armor',key)}
  if(op==='slot'&&!s.dress[key]){
   if(['指环','项链'].includes(key)){form=true;paint();return}
   const q=api.data.list.find(q=>q.simplified&&q.item.slot===key&&(!q.item.role||q.item.role===job()));
   if(q){section='gear';term='';listTop=0;filter=key==='武器'?'武器':'防具';paint();return}
  }
  if(op==='slot'||op==='item'){view=b.dataset.g;if(!b.dataset.uid)F.reset(key)}
  
  if(op==='filter'){filter=key;term='';listTop=0}
  if(op==='choose'){pick=key;F.reset(key)}
  if(op==='gem')gem=+key;
  if(op==='supply')form=true;
  if(op==='fill'){
   const fields=b.form.elements;
   for(const k of ['15875',String(gems[gem-1])]){
    const input=fields.namedItem(k);input.value=Math.max(7,+input.value||0)
   }
   return
  }
  if(op==='craft'&&screen==='forge'){
   const q=choices().find(q=>q.id===pick);if(!q)return;
   F.reset(pick);F.change('gem',gem);
   if(F.make(s,q)){view='item:'+pick;notice='打造成功　'+q.item.name}
   else notice='材料不足，未进行打造'
  }
  if(op==='wear'){
   if(api.wear(s,item(key))){view='';notice='已穿上 '+name(s,key);screen='bag';section='gear';term='';listTop=0;filter=''}
   else notice='未能穿戴，请检查职业和洗炼结果'
  }
  if(op==='remove'){
   if(api.remove(s,key)){view='';notice='已脱下 '+key;filter=term='';section='gear';listTop=0}
   else notice='未能脱下装备'
  }
  paint()
 }
 window.addEventListener('storage',e=>{if(e.key===KEY)invalidate()});
 return {open,invalidate,combat,totals,receive,loadout}
})();
