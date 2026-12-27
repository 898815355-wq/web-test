"use strict";
// Each owned equipment copy carries its own rolls. Inventory serials follow pieces between the bag and equipped slots.
const Forge16=(()=>{
 // Game setting in basis points. Keep client tables and existing upgrade history intact.
 const RECAST_RATE=10000;
 const positions=[null,9,0,4,6,5,7],parts=['','武器','头部','上装','护手','下装','足部'];
 const colors=['白','黄','橙','红'],grades=['破裂','劣质','普通','精致','无暇','完美'];
 const names={1:'物理攻击',2:'物理防御',3:'魔法攻击',4:'魔法防御',5:'武力',6:'智力',7:'体质',8:'命中',9:'灵活',10:'生命值',11:'体力值',12:'必伤',14:'聚气时间',17:'移动速度',18:'跳跃',39:'技能强化',40:'抗性'};
 // The six 150 weapon effect ids follow the profession-specific level 80 skills.
 const weaponSkills={16:'幻樱落日剑',117:'王者归来',216:'龙鸣蚀心',319:'风雪残云',65:'星火长羽',161:'灵飞尊威'};
 const resistance=['','奋迅','妖法','禁卫','仙法'];
 const goods={2786:'调和剂',9543:'无暇宝玉',4677:'帝品装备打造模',9497:'尊品装备打造模',15875:'装备打造膜',1647:'初级改造宝石',1648:'中级改造宝石',1649:'高级改造宝石'};
 const funds={coin:'三国币',energy:'活力',exp:'打造熟练度'};
 let api,F,rows,wash,pinned=0,choice=0,gem=0,hole=0,soul=0,identity='';
 const {floor}=Math;
 const id=k=>String(k).replace(/^8:/,'');
 const stock=(s,k)=>s.instances?.[k]||[];
 const units=(s,k)=>((s.instances??={})[k]??=[]);
 const available=(s,k)=>api.qty(s,k);
 const item=k=>api.items.get(String(k));
 const clean=s=>api.esc(s);
 const b=(k,label,off=false,cls='')=>api.btn(k,label,(off?' disabled':'')+' class="'+cls+'"');
 const label=k=>item(k)?.name||goods[k]||'材料 #'+k;
 function init(context,t,f){
  api=context;F=f;rows=new Map();wash=new Map(t.random.map(a=>[a[0],a]));
  const add=(k,n,force=false)=>{k=String(k);if(!+k)return;const x=item(k);if(!x)api.items.set(k,{id:k,name:n,group:'材料'});else if(force||/^材料 #/.test(x.name))x.name=n};
  for(const [k,n] of Object.entries(goods))add(k,n,true);
  for(const [pos,val,k] of f.soul)add(k,grades[[1,5,25,125,625,3125].indexOf(val)]+'的'+parts[positions.indexOf(pos)]+'之魂',true);
  for(const a of t.equip){
   if(!+a[21])continue;
   const k=(a[20]==='8'?'8:':'')+a[21];
   if(!rows.has(k))rows.set(k,a);
   if(a[20]!=='8')continue;
   if(+a[2]<=6)add(a[10],'装备打造模 #'+a[10]);
   const j=+a[18];
   for(const u of [0,1,2])add(+a[28+u]||(j>0&&j<=10?2751+3*(j-1)+u:0),j+'级'+colors[u+1]+'色晶玉')
  }
  for(const a of t.random)for(let i=7;i<=31;i+=12)for(let p=i+2;p<i+12;p+=2)add(a[p],'材料 #'+a[p])
 }
 function reset(k=''){pinned=choice=gem=hole=soul=0;identity=k}
 function select(k){if(identity!==k)reset(k)}
 function focusUnit(s,k,uid){
  const index=stock(s,k).findIndex(u=>u.uid41===uid);
  if(index<0)return false;
  select(k);choice=index;pinned=uid;return true
 }
 function current(s,k){
  if(identity!==k)reset(k);
  const copies=stock(s,k);
  if(pinned&&copies[choice]?.uid41!==pinned&&!focusUnit(s,k,pinned))return null;
  if(choice>=available(s,k)||choice>copies.length)choice=0;
  return copies[choice]||null
 }
 function bind(s,k){
  const unit=current(s,k);if(unit)return unit;
  if(pinned||!available(s,k))return null;
  const x={mods:[],attrs:[]};units(s,k).push(x);return x
 }
 function extract(s,k){
  const x=current(s,k);
  if(x)units(s,k).splice(choice,1);pinned=choice=0;
  return x
 }
 function put(s,k,x){
  if(!x)return;units(s,k).unshift(x);reset(k)
 }
 function credit(s,f){return Number.isSafeInteger(s.wallet?.[f])&&s.wallet[f]>=0?s.wallet[f]:0}
 function has(s,req,price={}){
  return Object.entries(req).every(([k,n])=>Number.isSafeInteger(n)&&n>0&&available(s,k)>=n)&&Object.entries(price).every(([f,v])=>Number.isSafeInteger(v)&&v>=0&&credit(s,f)>=v)
 }
 function debit(s,req,price={}){
  if(!has(s,req,price))return false;
  for(const [k,n]of Object.entries(req))if(!api.adjust(s,k,-n))return false;
  s.wallet??={};for(const [f,n]of Object.entries(price))s.wallet[f]=credit(s,f)-n;
  return true
 }
 function weighted(pool,at){
  const total=pool.reduce((n,x)=>n+Number(x[at]),0);if(!(total>0))return null;
  let draw=Math.random()*total;
  for(const x of pool)if((draw-=Number(x[at]))<0)return x;
  return pool.at(-1)
 }
 function roll(k,grade){
  const pool=F.p[id(k)]?.[grade];if(!pool)return null;
  const n=weighted(pool.ch.map((w,i)=>[i+1,w]).concat([[0,Math.max(0,10000-pool.ch.reduce((a,b)=>a+b,0))]]),1)?.[0]||0;
  if(!n)return [];
  const fixed=pool.rows.filter(x=>!x[1]).slice(0,n),rest=pool.rows.filter(x=>x[1]);
  while(fixed.length<n&&rest.length){
   const v=weighted(rest,1);if(!v)break;fixed.push(v);rest.splice(rest.indexOf(v),1)
  }
  return fixed.map(([prop,,a])=>{const v=weighted(a,2);return v?[prop,v[0],v[1]]:null}).filter(Boolean)
 }
 // Store client units on each item. Convert only at display/aggregation time.
 function points(p,v){return +p>=1&&+p<=4?v*6:v}
 function titleOf([p,v]){
  if(+p===40)return resistance[v]?resistance[v]+' 抗性等级':'抗性 #'+v;
  if(+p===39)return weaponSkills[v]?weaponSkills[v]+' 技能等级':'技能强化 #'+v;
  return names[p]||'属性 #'+p
 }
 function amount([p,v,n]){
  if(+p===39||+p===40)return '+'+n;
  if(+p===14)return '-'+v/100;
  return '+'+(+p===12?v/100:points(p,v))
 }
 function value(a){return titleOf(a)+' '+amount(a)}
 // Compare raw rolls within the same property, equipment and quality.
 // Cast time stores the reduction as a positive value. Skills and resistances store their level separately.
 function highest(k,grade,[prop,v,n]){
  const rows=F.p[id(k)]?.[grade]?.rows,levels=prop===39||prop===40;
  const pool=rows?.find(r=>r[0]===prop)?.[2]||[];
  const tiers=new Set(pool.filter(([key,,weight])=>weight>0&&(!levels||key===v)).map(r=>r[levels?1:0]));
  return tiers.size>1&&(levels?n:v)===Math.max(...tiers)
 }
 function attrs(a,k,grade,compact=false){
  return (a||[]).map(x=>{
   const gold=highest(k,grade,x),title=compact&&statNames[x[0]]||titleOf(x);
   return '<div class="aff'+(gold?' max35':'')+'"'+(gold?' title="最高档"':'')+'>'+clean(title+' '+amount(x))+'</div>'
  }).join('')
 }
 let washWindow;
 function showWash(s,k,redraw){
  const unit=k&&current(s,k);
  if(!unit?.pending){if(washWindow?.open)washWindow.close();return}
  if(!washWindow){
   washWindow=document.createElement('dialog');
   washWindow.id='wash38';
   washWindow.setAttribute('aria-label','属性洗炼结果');
   washWindow.onkeydown=e=>e.stopPropagation();
   document.body.append(washWindow)
  }
  const win=washWindow,index=choice,snapshot=JSON.stringify(unit);
  const panel=(label,values)=>'<section aria-label="'+label+'">'+
   (attrs(values,k,unit.grade,true)||'<div class="empty38">暂无特殊属性</div>')+'</section>';
  const copy=stock(s,k)[choice]?.uid41?' · #'+stock(s,k)[choice].uid41:stock(s,k).length>1?' · 第 '+(index+1)+' 件':'';
  win.innerHTML='<button type="button" data-cr="later16" aria-label="关闭并暂存洗炼结果" title="关闭并暂存洗炼结果" autofocus></button>'+
   '<div class="sides38">'+panel('原特殊属性',unit.attrs)+panel('新特殊属性',unit.pending)+'</div>'+
   '<div class="item38">'+clean(label(k)+copy)+'<span>金色为最高档</span></div>'+
   '<div class="actions38">'+b('accept16','保留新属性')+b('discard16','放弃')+'</div>';
  win.onclick=e=>{
   const cmd=e.target.closest('[data-cr]')?.dataset.cr;
   if(!win.open||!['later16','accept16','discard16'].includes(cmd))return;
   win.close();
   if(cmd==='later16')return;
   const state=api.read();
   // Refuse to apply a stale roll to another copy after a cross-tab inventory update.
   if(identity!==k||choice!==index||JSON.stringify(stock(state,k)[index])!==snapshot){
    redraw('装备已变化，请重新查看洗炼结果');return
   }
   redraw(finish(state,k,cmd))
  };
  if(!win.open)win.showModal()
 }
 const pct=w=>w/100+'%';
 const discrete=(values)=>values.map(([val,rate])=>'<span><b>'+clean(val)+'</b> <i>'+pct(rate)+'</i></span>').join('');
 function preview(k,g){
  const p=F.p[id(k)]?.[g];if(!p)return '';
  const counts=p.ch.flatMap((w,i)=>w?[(i+1)+' 条'+(w===10000?'':' '+pct(w))]:[]);
  const full=p.rows.length===p.ch.findIndex(n=>n>0)+1;
  return '<details class="preview16 tiers33"><summary>附加属性 · '+counts.join(' / ')+'</summary>'+
   p.rows.map(([type,w,a])=>{
    const title=titleOf([type,a[0][0]]);
    const fixed=full||w===0;
    return '<div class="tier33"><b>'+clean(title)+'</b><small>'+(fixed?'固定':'权重 '+w)+'</small><div class="odds33">'+
     discrete(a.map(([v,n,r])=>[amount([type,v,n]),r]))+'</div></div>'
   }).join('')+'<p class="explain33">百分比表示抽到该属性后各档的占比。选项按权重不重复抽取。'+
   (p.rows.some(r=>r[0]>=1&&r[0]<=4)?'攻防按表值 ×6 换算。':'')+'属性组 '+p.id+'，不含装备基础值。</p></details>'
 }
 function rank(k,x,next=0){
  const points=(x?.mods||[]).reduce((t,m)=>t+m.points,0)+next,level=item(k)?.level;
  const row=F.life.find(r=>r[1]<=level&&r[2]>=level&&r[4]>=points);
  return {prefix:F.names[row?.[3]]||''}
 }
 function title(k,x){
  const g=x?.grade;
  return '<strong class="gear16 g'+(g??0)+'">'+clean(rank(k,x).prefix+label(k))+'</strong>'+(g!=null?' <small>'+colors[g]+'装</small>':'')
 }
 // White numbers in the six supplied equipment tooltips, 26.00–36.27s.
 // Keep flat attributes, charge, rolled lines, and percentage effects independent.
 const samples={
  266:{base:{3:762},plus:20,time:'26.00',aff:'魔攻 +138　智力 +19　聚气时间 -5　妖法 +7',mods:{伤害强化:36},skill:'致命一击',lv:9,sign:3,power:5},
  666:{base:{2:156,4:246},plus:20,time:'32.70',aff:'生命 +16220　体质 +21　智力 +22　禁卫 +6',mods:{血气增加:32,玄力增加:36,物防强化:12,魔防强化:13},skill:'控制抵抗',lv:9,sign:2,power:7},
  1066:{base:{2:276,4:468},plus:0,time:'35.27',aff:'生命 +7810',mods:{玄力增加:21,血气增加:21,物防强化:8,魔防强化:8},skill:'禁卫',lv:3,sign:1,power:3},
  1466:{base:{2:198,4:228},plus:0,time:'36.27',aff:'生命 +3735',mods:{玄力增加:22,血气增加:21,命中:12,伤害强化:9},skill:'宁神',lv:5,sign:3,power:3},
  1866:{base:{2:204,4:204},plus:20,time:'29.03',aff:'生命 +15925　魔防 +132　体质 +19　物防 +138',mods:{血气增加:32,玄力增加:34,物防强化:13,魔防强化:13},skill:'破法',lv:8,sign:0,power:7},
  2266:{base:{2:198,4:198},plus:20,time:'27.52',aff:'速度 +50　跳跃 +75　物防 +48　魔防 +54',mods:{玄力增加:34,血气增加:34,回避:12},skill:'灵动',lv:9,sign:0,power:6}
 };
 // Red weapon crafting tooltip, c19bb3f342704b7d92e9163e978f60eb_859977503.
 const white=k=>id(k)==='66'?{1:900}:samples[id(k)]?.base;
 const statNames={1:'物攻',2:'物防',3:'魔攻',4:'魔防',17:'速度',18:'跳跃',reduction:'免伤等级',damage:'伤害等级'};
 const chargeSpeed=[0,2,5,8,12,16,21,26,32,38,45,46,47,48,49,50,51,52,53,54,55];
 function charged(k,n){
  if(!Number.isInteger(n)||n<1||n>20)return {};
  switch(+id(k)){
   case 66:return {1:n*6};
   case 266:return {3:n*6};
   case 1466:return {damage:n};
   case 666:return {reduction:n};
   case 1866:return {2:n*6,4:n*6};
   case 2266:return {17:chargeSpeed[n],18:chargeSpeed[n]};
   default:return {}
  }
 }
 // EquipCharge records four equal attack/defense columns. Unobserved combinations
 // remain preview-only, separate from charged() and the worn totals.
 function chargePreview(k,n){
  if(!Number.isInteger(n)||n<1||n>20)return {};
  const p=posOf(k);
  if(p===9)return {[['3','4','21'].includes(String(item(k)?.role))?3:1]:n*6};
  if(p===0)return {reduction:n};
  if(p===6)return {damage:n};
  if(p===4||p===5)return {2:n*6,4:n*6};
  if(p===7)return {17:chargeSpeed[n],18:chargeSpeed[n]};
  return {}
 }
 function chargeList(k){
  const previewOnly=!flatText(charged(k,20));
  return '<details class="ledger33"><summary>强化属性预览 · +1 至 +20</summary>'+
    '<p class="explain33">按客户端强化表和部位换算。'+(previewOnly?'该装备尚无实装核对，预览值不计入穿戴。':'')+'</p>'+
    chargeSpeed.slice(1).map((_,i)=>'<div>+'+(i+1)+'　'+flatText(chargePreview(k,i+1))+'</div>').join('')+'</details>'
 }
 function flatText(map){return Object.entries(map||{}).map(([p,v])=>statNames[p]+' +'+v).join('　')}
 function basePanel(k,x){
  if(item(k)?.level!==150||!item(k)?.role)return '';
  const w=white(k),n=x?.plus||0;
  return '<div class="base34"><div><small>基础白字</small> '+(w?flatText(w):'<small>未核实</small>')+'</div>'+
    (n?'<div class="charge34"><small>强化 +'+n+'</small> '+(flatText(charged(k,n))||'加成未核实')+'</div>':'')+
    (['66','266'].includes(id(k))?'<div class="proc34">攻击时有 25% 几率额外造成 1550 点伤害</div>':'')+'</div>'
 }
 // Official three socket rates in basis points. No rate is inferred for reinforcement.
 // https://ossweb-img.qq.com/upload/webplat/info/sg/20261113/1794563197122213.png
 const sockets34=[5000,1250,500];
 function upgradeInfo(k,p){
  if(p.drill)return '<div class="rates33 drill34">'+sockets34.slice(0,p.limit).map((r,i)=>'<span class="'+(p.now===i?'at33':'')+'">第 '+(i+1)+' 孔<b>'+pct(r)+'</b></span>').join('')+'</div>'+
   '<p class="explain33">每次消耗 1 颗打孔石。失败保留原孔位，爆孔概率未核实，暂不模拟爆孔。</p>';
  const next=flatText(charged(k,p.now+1));
  return (next?'<div class="charge34">成功后　'+next+'</div>':'')+
    chargeList(k)+
    (p.now<p.limit?'<p class="explain33">端游强化成功升 1 级，未保护时失败降 1 级，最低为 0。逐级成功率未核实，暂不扣石或改变等级。</p>':'')
 }
 const mainStats={血气增加:'基础生命上限',玄力增加:'基础体力上限',物防强化:'受到的物理伤害',魔防强化:'受到的魔法伤害',伤害强化:'对目标造成的伤害',命中:'命中',回避:'回避'};
 function modText(n,v){
  const flat=n==='命中'||n==='回避',reduced=n==='物防强化'||n==='魔防强化';
  return showName(n)+' +'+v+(flat||!Object.hasOwn(mainStats,n)?'':'（'+mainStats[n]+(reduced?' -':' +')+v+'%）')
 }
 function modsOf(x){
  const out=new Map();
  for(const m of x?.mods||[])for(const [n,v] of m.stats||[])if(Number.isFinite(v))out.set(n,(out.get(n)||0)+v);
  return out
 }
 const skillText=Recast35.explain,showName=Recast35.display;
 // Client active4equippos and active4spirit are directional matrices, indexed from zero.
 const signs=['青龙','白虎','朱雀','玄武'],requiresSign=[2,3,1,0];
 const partner={0:[4,7],4:[6,9],5:[0,6],6:[5,7],7:[0,9],9:[4,5]};
 const slotLabel={0:'头部',4:'上装',5:'下装',6:'护手',7:'鞋',9:'武器'};
 const posOf=k=>Recast35.meta[k]?.pos??positions[+rows?.get(k)?.[2]];
 // A per-item rule supplied for weapons and gloves. The client increment
 // columns alone do not establish the final cap or the server draw weights.
 const FORCE_CAPS=[0,0,2,3,3];
 const FORCE_LIMIT=FORCE_CAPS.reduce((sum,n)=>sum+n,0);
 const isForce=k=>[6,9].includes(posOf(k));
 const signLimit=k=>isForce(k)?FORCE_LIMIT:Infinity;
 const signRule=k=>isForce(k)?'单件四象之力最高 +'+FORCE_LIMIT+'，第 3 改最多 +2，第 4、5 改各最多 +3。特殊能力等级另计。':'四象之盾上限未核实。';
 // Apply the same per-attempt bounds to the roll and the guide without editing the source tables.
 function recastRule(k,source){
  const row=source.slice();
  row[8]=RECAST_RATE;
  if(isForce(k))row[12]=Math.min(row[12],100*FORCE_CAPS[row[3]]);
  return row
 }
 // Reconcile older third-roll +3s with existing perfect-soul rolls only.
 // A later new roll cannot inherit a bonus. Never mutate the saved history.
 function signCredits(k,x){
  let total=0,missing=false,seen=false;
  const force=isForce(k),limit=signLimit(k);
  let excess=0;
  const steps=(x?.mods||[]).map((m,i)=>{
   if(!m.special)return null;
   seen=true;
   if(!Number.isInteger(m.power35)||m.power35<0){missing=true;return null}
   // A single aggregate in referenceDress is a total, not the first of five rolls.
   let amount=m.power35;
   if(force&&i>=2){
    const cap=FORCE_CAPS[i]??0;
    if(i===2&&amount>cap)excess=amount-cap;
    if(i>2&&excess>0&&m.points===3125&&!m.forceRule54&&amount<cap){
     const moved=Math.min(excess,cap-amount);
     amount+=moved;excess-=moved
    }
    amount=Math.min(amount,cap)
   }
   const granted=Math.min(amount,limit-total);
   total+=granted;
   return granted
  });
  return {steps,total:seen&&!missing?total:null,remaining:limit-total}
 }
 function signState(k,x,dress){
  const pos=posOf(k),other=partner[pos],sign=x?.sign34;
  if(!other||!Number.isInteger(sign)||!signs[sign])return null;
  const need=requiresSign[sign],cat=isForce(k)?'之力':'之盾';
  const paired=other.filter(j=>dress?.[slotLabel[j]]?.unit?.sign34===need).map(j=>slotLabel[j]);
  const power=signCredits(k,x).total;
  return {active:!!paired.length,paired,power,sign:signs[sign]+cat,need:signs[need]+'的'+other.map(j=>slotLabel[j]).join('或')}
 }
 function specialPanel(k,x,dress){
  const specials=[...modsOf(x)].filter(([n])=>!Object.hasOwn(mainStats,n));if(!specials.length)return '';
  const state=signState(k,x,dress);
  return '<div class="skills34">'+specials.map(([n,v])=>'<b>'+clean(showName(n))+' +'+v+'</b> '+skillText(n,v)).join('<br>')+
   (state?'<div class="sign34">'+state.sign+(state.power!=null?' +'+state.power+(isForce(k)&&state.power===FORCE_LIMIT?'（已满）':'（模拟）'):'')+' · '+(state.active?'已激活，来自'+state.paired.join('、'):'未激活，需穿戴'+state.need)+'</div>':'<div class="sign34">原记录没有四象信息</div>')+'</div>'
 }
 function referenceDress(){
  return Object.fromEntries(Object.entries(samples).map(([id,o])=>{
   const key='8:'+id,meta=Recast35.meta[key];
   return [meta.slot,{id:key,name:label(key),level:150,role:meta.role,unit:{sign34:o.sign,attrs:[],mods:[
    {stats:[...Object.entries(o.mods),[o.skill,o.lv]],special:o.skill,power35:o.power}
   ]}}]
  }))
 }
 function samplePanel(k){
  const o=samples[id(k)];if(!o)return '';
  const stat=flatText(charged(k,o.plus));
  return '<details class="sample34"><summary>端游实装对照 · 五星'+(o.plus?'　+'+o.plus:'')+'</summary>'+
    (stat?'<div class="charge34">强化　'+stat+'</div>':'')+
    '<div class="aff">附加　'+o.aff+'</div>'+(id(k)==='266'?'':'<p class="proc34">受击时有 25% 几率抵消 310 点伤害</p>')+
    Object.entries(o.mods).map(([n,v])=>'<div class="recast16">'+modText(n,v)+'</div>').join('')+
    '<div class="skills34"><b>'+o.skill+' +'+o.lv+'</b> '+skillText(o.skill,o.lv)+
    '<div class="sign34">'+signState(k,{sign34:o.sign}).sign+' +'+o.power+' · 已激活</div></div>'+
    '<p class="explain33">录屏第 '+o.time+' 秒的装备实例，不计入当前穿戴。'+(o.skill==='禁卫'||o.skill==='宁神'?'150 级仍可获得这项原有特效。':'')+'</p></details>'
 }

 function step32(k,x,mode){
  const it=item(k);
  if(!it||it.level!==150||!it.role||!['drill','boost'].includes(mode))return null;
  const drill=mode==='drill',now=drill?(x?.sockets||0):(x?.plus||0);
  // Slot count is separate from the number of open sockets.
  const limit=drill?(x?.holes||Math.max(0,Number(rows.get(k)?.[31]||0)-2780)):20;
  const stone=drill?'drillStone':'boostStone';
  return {drill,now,limit,stone,rate:drill?sockets34[now]:undefined}
 }
 function develop(s,k,mode){
  const x=current(s,k),p=step32(k,x,mode);
  if((pinned&&!x)||!p||!available(s,k)||x?.pending||p.now>=p.limit||!Number.isSafeInteger(p.now)||p.now<0)return '当前装备不能进行此操作';
  if(!Number.isInteger(p.rate))return '本级成功率未核实，未扣材料';
  if(!api.adjust(s,p.stone,-1))return '材料不足，未扣除物品';
  if(Math.random()*10000>=p.rate){
   if(!p.drill&&p.now>0)bind(s,k).plus=p.now-1;
   api.write(s);return p.drill?'打孔失败，孔位不变，消耗 1 颗打孔石':'强化失败，消耗 1 颗强化石'
  }
  const u=bind(s,k);
  if(p.drill){u.holes=p.limit;u.sockets=p.now+1}
  else{u.plus=p.now+1;delete u.plusStat}
  api.write(s);
  return p.drill?'打孔成功　'+u.sockets+' / '+p.limit:'强化成功　+'+u.plus
 }
 function describe(k,x,dress){
  if(!x)return basePanel(k,x);
  const mods=x.mods||[],effects=modsOf(x),modern=item(k)?.level===150,credits=signCredits(k,x).steps;
  return '<div class="gearInfo">'+title(k,x)+(modern?'<span class="modstars35" aria-label="改造 '+mods.length+' 星">'+('★'.repeat(Math.min(mods.length,5)))+'<i>'+('☆'.repeat(Math.max(0,5-mods.length)))+'</i></span>':'')+'<small>　'+(x.holes?'可打孔 '+x.holes+'　':'')+(mods.length?'改造 '+mods.length+'/5':'')+'</small>'+
   (modern?basePanel(k,x):x.plus?'<div class="recast16">强化 +'+x.plus+'</div>':'')+
   (x.sockets?'<div class="aff">已打孔 '+x.sockets+' / '+x.holes+'　'+'◉ '.repeat(Math.min(5,x.sockets))+'</div>':'')+
   (modern&&x.attrs?.length?'<div class="section34">附加属性</div>':'')+attrs(x.attrs,k,x.grade)+
   (modern&&effects.size?'<div class="section34">改造属性</div>':'')+
   [...effects].filter(([n])=>!modern||Object.hasOwn(mainStats,n)).map(([n,v])=>'<div class="recast16">'+clean(modText(n,v))+'</div>').join('')+
   (modern?specialPanel(k,x,dress):'')+
   (mods.length&&item(k)?.level===150?'<details class="ledger33"><summary>逐次改造记录</summary>'+mods.map((m,i)=>
    '<div><b>第 '+(i+1)+' 次</b>　'+clean(label(m.soulId||slots(k).find(r=>r[1]===m.points)?.[2]||m.stone))+
    (Number.isInteger(m.rate)?' · '+pct(m.rate):'')+'<div>'+m.stats.map(([n,v])=>clean(modText(showName(n),v))).join('　')+(credits[i]!=null?'　四象 +'+credits[i]+(credits[i]!==m.power35?'（上限修正）':''):'')+'</div></div>').join('')+'</details>':'')+
   (x.pending?'<p>有待确认的洗炼属性</p>':'')+'</div>'
 }
 function copies(s,k){
  const x=current(s,k);
  return x?.uid41?'<small class="fr16">装备编号 #'+x.uid41+'</small>':''
 }
 const opt=(n,txt,v)=>'<option value="'+n+'" '+(+n===+v?'selected':'')+'>'+clean(txt)+'</option>';
 function choose(sel,name,arr,val){
  return '<label class="fr16">'+name+'<select data-forge="'+sel+'">'+arr.map(([n,l])=>opt(n,l,val)).join('')+'</select></label>'
 }
 const art=k=>k==='gearSoul'?'<img alt="" src="gear32/soul.svg">':k==='1649'?'<img alt="" src="gear32/gem2.svg">':+k===2786?'<img alt="" src="gear32/potion.svg">':k>=801&&k<=820||k>=1810&&k<=1814?'<img alt="" src="ui16/i'+k+'.png">':'';
 function materials(s,req){
  return Object.entries(req).map(([k,v])=>'<div class="cr-line need16">'+art(k)+'<div>'+clean(label(k))+'</div>'+api.balance(available(s,k),v)+
   (api.byOut.get(k)?.some(q=>Object.keys(q.needs).length||+q.raw?.[9])?b('make:'+k,'配方'):'')+b('edit:'+k,'录入')+'</div>').join('')
 }
 function cost(s,price){
  const keys=Object.keys(price).filter(k=>price[k]);
  return keys.length?'<div class="cr-line">'+keys.map(k=>'<span>'+funds[k]+' '+api.balance(credit(s,k),price[k])+'</span>').join('')+b('wallet','录入')+'</div>':''
 }
 function wallet(s){
  return '<form data-id="wallet">'+Object.entries(funds).map(([k,v])=>'<label class="fr16">'+v+'<input type="number" min="0" step="1" name="'+k+'" required inputmode="numeric" value="'+credit(s,k)+'"></label>').join('')+'<div class="cr-actions"><button type="submit">保存数量</button>'+b('cancel','取消')+'</div></form>'
 }
 function storeWallet(s,form){
  const a={};for(const k of Object.keys(funds)){
   const n=form.elements.namedItem(k).value;if(!/^\d+$/.test(n)||!Number.isSafeInteger(+n))return false;a[k]=+n
  }s.wallet=a;api.write(s);return true
 }
 function options(a){
  const j=+a[18];return [0,1,2].map(u=>+a[28+u]||(j>0&&j<=10?2751+3*(j-1)+u:0))
 }
 function plan(q){
  const req={...q.needs},a=q.raw,price={};
  if(+a[9])price.exp=+a[9];
  if(q.simplified){
   const crystal=options(a)[gem-1];if(!crystal)return null;
   return {req:{...q.needs,[crystal]:1},price:{},valid:true}
  }
  if(q.gear){
   const gems=options(a);
   if(gem&&!gems[gem-1]||hole<0||hole>5)return null;
   if(gem)req[gems[gem-1]]=(req[gems[gem-1]]||0)+1;
   if(hole)req[2780+hole]=(req[2780+hole]||0)+1
  }
  return {req,price,valid:!!Object.keys(q.needs).length||!!price.exp}
 }
 function make(s,q){
  select(q.id);
  const p=plan(q);if(!p?.valid||!debit(s,p.req,p.price)||!api.adjust(s,q.id,q.amount))return false;
  s.labels[q.id]=q.item.name;
  if(q.gear){
   const x={grade:gem,holes:q.simplified?0:hole,attrs:roll(q.id,gem)||[],mods:[]};
   units(s,q.id).unshift(x);pinned=choice=0
  }
  api.write(s);return true
 }
 function build(s,q,meta,back){
  const k=q.id,x=current(s,k),a=q.raw,gems=options(a),p=plan(q);
  if(q.simplified){if(!gem)gem=1;hole=0;return simpleBuild(s,q,meta,back,x)}
  const ok=p?.valid&&has(s,p.req,p.price);
  return '<div class="cr-head">'+title(k,q.gear?{grade:gem}:null)+'<small>'+clean(meta)+' · 持有 '+available(s,k)+'</small></div>'+
   '<h4>打造材料</h4>'+materials(s,q.needs)+cost(s,p.price)+
   (q.gear?'<div class="gems16">'+(gems.some(Boolean)?choose('gem','晶玉',[[0,'不放入'],...gems.flatMap((v,i)=>v?[[i+1,label(v)+' ×'+available(s,v)]]:[])],gem):'')+
   choose('hole','琢孔玉',[[0,'不放入'],...[1,2,3,4,5].map(n=>[n,label(2780+n)+' ×'+available(s,2780+n)])],hole)+'</div>'+
   materials(s,Object.fromEntries(Object.entries(p.req).filter(([n])=>!q.needs[n])))+
   '<div class="result16"><h4>成品预览</h4>'+title(k,{grade:gem})+(hole?'　可打孔 '+hole:'')+preview(k,gem)+'</div>':'')+
   '<div class="cr-actions">'+b('craft','进行打造',!ok,'pic16 forgeBtn')+(back?b('return','返回配方'):'')+'</div>'+
   (!p.valid?'<p>没有可核实的加工配方</p>':!ok?'<p>红色数量为当前不足的材料或熟练度。</p>':'')+
   (q.gear&&available(s,k)?copies(s,k)+describe(k,x)+actions(s,k):'')
 }
 function simpleBuild(s,q,meta,back,x){
  const k=q.id,p=plan(q);
  return '<div class="cr-head">'+title(k,{grade:gem})+'<small>'+clean(meta)+'</small></div>'+
   '<h4>打造材料</h4>'+choose('gem','晶玉',options(q.raw).map((v,i)=>[i+1,label(v)+' ×'+available(s,v)]),gem)+materials(s,p.req)+
   basePanel(k)+preview(k,gem)+'<div class="cr-actions">'+b('craft','进行打造',!has(s,p.req),'pic16 forgeBtn')+(back?b('return','返回配方'):'')+'</div>'+
   (available(s,k)?copies(s,k)+describe(k,x)+actions(s,k):'')
 }
 function actions(s,k){
  return '<div class="cr-actions">'+b('wear:'+k,'穿上',!available(s,k))+(positions[+rows.get(k)?.[2]]!=null?b('enhance:'+k,'装备改造'): '')+
  (wash.has(id(k))&&F.p[id(k)]?b('polish:'+k,'属性洗炼'):'')+'</div>'
 }
 function change(type,n){
  if(!Number.isSafeInteger(n)||n<0)return;
  if(type==='gem'&&n<=3)gem=n;
  if(type==='hole'&&n<=5)hole=n;
  if(type==='soul')soul=n;
  if(type==='copy'){pinned=0;choice=n}
 }
 function slots(k){
  const a=rows.get(k);return a?F.soul.filter(x=>x[0]===positions[+a[2]]):[]
 }
 function recast(s,k,x){
  const a=rows.get(k),souls=slots(k),simple=item(k)?.level===150,match=simple?(souls.find(r=>r[2]===soul)||souls.find(r=>r[1]===3125)):souls.find(r=>r[2]===soul)||souls.find(r=>available(s,r[2]))||souls[0];
  if(!a||!match||x?.pending)return null;
  const [pos,points,stone]=match,job=({20:5,21:6})[a[3]]||+a[3],stage=x?.mods?.length||0;
  const source=F.base.find(r=>r[1]===job&&r[2]===pos&&r[3]===stage&&r[4]===points);
  if(!source||stage>=5)return null;
  const row=recastRule(k,source);
  const remaining=signCredits(k,x).remaining;
  return {simple,souls,pos,points,source:stone,stone:simple?'gearSoul':stone,price:simple?{}:{coin:row[6],energy:row[7]},req:simple?{gearSoul:1,1649:1}:{[stone]:1},rate:row[8],main:row[9],extra:row[10],signMin:Math.min(remaining,row[11]/100),signMax:Math.min(remaining,row[12]/100),stage}
 }
 function effects(k,pool,pos){
  const source=F.eff[pool];if(!source)return [];
  const level=item(k).level;
  const eligible=source[1].filter(a=>a[2]<=level);
  return eligible.map(a=>{
   const list=[];
   for(let i=3;i<a.length;i+=2){
    const n=F.stats[[a[0],pos,a[1],a[i]].join(',')];
    if(n&&a[i+1]>0)list.push([n,a[i],a[i+1]])
   }
   return list
  }).filter(a=>a.length)
 }
 // Choose the category once. The displayed next roll and the draw use this same list.
 function candidates(k,pool,pos,x){
  const choices=effects(k,pool,pos);
  const chosen=x?.mods?.find(m=>m.special)?.special;
  return chosen?choices.filter(a=>a[0][0]===chosen):choices
 }
 function polish(k,x){
  const a=wash.get(id(k)),g=x?.grade;
  if(!a||!g||g>3||!F.p[id(k)]?.[g]||x?.pending)return null;
  if(item(k)?.level===150)return {req:{2786:1},price:{},guard:0,compare:true};
  const i=7+(g-1)*12,req={},price={coin:+a[i],energy:+a[i+1]};
  for(let j=i+2;j<i+12;j+=2){
   const n=+a[j+1],v=+a[j];if(!n||!v)continue;
   if(v===9543)continue; // All rolls now wait for a decision, so no optional protection charge.
   req[v]=(req[v]||0)+n
  }
  if(!Object.keys(req).length)return null;
  return {req,price,guard:0,compare:true}
 }
 function recastTable(k,val=3125){
  const a=rows.get(k);if(!a)return [];
  const role=({20:5,21:6})[a[3]]||+a[3],pos=positions[+a[2]];
  return F.base.filter(r=>r[1]===role&&r[2]===pos&&r[4]===val).sort((a,b)=>a[3]-b[3])
   .map(r=>recastRule(k,r))
 }
 function nextRow(list,previous,special=false){
  const n=list[0][0],base=previous.get(n)||0,unit=special||n==='命中'||n==='回避'?'':'%';
  return '<div class="chance35"><b>'+clean(showName(n))+'</b><small>当前 +'+base+unit+'</small><div class="odds33">'+
   discrete(list.map(([,v,w])=>['+'+(base+v)+unit,w]))+'</div></div>'
 }
 const prob35=p=>Number((100*p).toFixed(5))+'%';
 function cumulative(pools,unit){
  return '<div class="odds33">'+Recast35.distribution(pools).map(([v,p])=>'<span><b>+'+v+unit+'</b> <i>'+prob35(p)+'</i></span>').join('')+'</div>'
 }
 function affinityInfo(k){
  const slots=partner[posOf(k)];if(!slots)return '';
  return '<div class="line35">'+signRule(k)+'</div><div class="line35">激活部位　'+slots.map(p=>slotLabel[p]).join(' 或 ')+'</div>'+
   '<div class="match35">'+signs.map((name,i)=>'<span>'+name+' 需 <b>'+signs[requiresSign[i]]+'</b></span>').join('')+'</div>'
 }
 // The right-hand table is conditional on successful attempts, not a draw of the type.
 function recastBook(k,val,star){
  const rows=recastTable(k,val);if(rows.length!==5||!rows[star-1])return '';
  const seq=rows.slice(0,star),current=seq.at(-1),sum=rank(k,null,val*star);
  const group=col=>{
   const fields=new Map();
   for(const r of seq)for(const pool of effects(k,r[col],r[2])){
    const n=pool[0][0];if(!fields.has(n))fields.set(n,{rolls:[],from:r[3]+1});
    fields.get(n).rolls.push(pool)
   }
   return fields
  };
  const main=group(9),special=group(10);
  const bits=[...main].map(([n,{rolls,from}])=>{
   const unit=n==='命中'||n==='回避'?'':'%',single=rolls.at(-1);
   return '<div class="tier33"><b>'+clean(n)+'</b><small>第 '+from+' 星开始</small>'+
     '<div class="cap33">本星增量</div><div class="odds33">'+discrete(single.map(([,v,w])=>['+'+v+unit,w]))+'</div>'+
     (rolls.length>1?'<div class="cap33">累计至 '+star+' 星</div>'+cumulative(rolls,unit):'')+'</div>'
  }).join('');
  const extra=[...special.entries()];
  const active=extra.length?'<h4>特殊能力 · 固定一项</h4><p class="explain33">第 3 星首次抽取，第 4、5 星提升同一项。以下比例为选定类别后的等级分布。</p>'+
    '<div class="cap33">本星增量</div><div class="odds33">'+discrete(extra[0][1].rolls.at(-1).map(([,v,w])=>['+'+v+' 级',w]))+'</div>'+
    '<div class="cap33">累计等级</div>'+cumulative(extra[0][1].rolls,' 级')+
    extra.map(([n])=>'<details class="level35"><summary>'+clean(showName(n))+'</summary><p>'+skillText(n)+'</p>'+
     Array.from({length:9},(_,i)=>'<div><b>+'+(i+1)+'</b><span>'+skillText(n,i+1)+'</span></div>').join('')+'</details>').join('')+
    '<h4>四象配对</h4>'+affinityInfo(k)+'<p class="explain33">本星四象基础增量模拟 +'+current[11]/100+' 至 +'+current[12]/100+'。'+(isForce(k)?'累计至本星最多 +'+Math.min(FORCE_LIMIT,seq.reduce((sum,r)=>sum+r[12]/100,0))+'。':'')+'特效类别、四象及其加值的选取权重未核实。</p>':
    '<p class="explain33">'+(val<125?'此品质不产生特殊能力。':'从第 3 星起，精致及以上装备魂可提升特殊能力。')+'</p>';
  return '<div class="book35"><div class="line35">'+clean(sum.prefix+label(k))+'</div><div class="cap33">累计改造积分 '+(val*star)+'</div>'+
   '<h4>基础能力 · 成功后全部获得</h4>'+bits+active+
   '<p class="explain33">按每次使用相同品质装备魂、各次独立抽取计算。累计分布只计算成功次数。旧版分档和玩家实测单独标注。</p></div>'
 }
 // Main pools grow at different stages (e.g. gloves add hit at 3, damage at 4).
 function stageEffects(k,table,column){
  const variants=new Map();
  for(const row of table){
   if(!row[column])continue;
   for(const list of effects(k,row[column],row[2])){
    const key=JSON.stringify(list);
    if(!variants.has(key))variants.set(key,{list,stages:[]});
    variants.get(key).stages.push(row[3]+1)
   }
  }
  return Array.from(variants.values()).map(({list,stages})=>{
   const first=stages[0],last=stages.at(-1);
   const span=stages.length===last-first+1?(first===last?first:first+'–'+last):stages.join('、');
   const min=Math.min(...list.map(v=>v[1]))*stages.length,max=Math.max(...list.map(v=>v[1]))*stages.length;
   const attr=list[0][0],percent=column===9&&attr!=='命中'&&attr!=='回避',unit=percent?'%':column===10?' 级':'';
   return '<div class="tier33"><b>'+clean(showName(attr))+'</b><small>第 '+span+' 次</small><div class="odds33">'+
    discrete(list.map(([,v,w])=>['+'+v+unit,w]))+'</div><div class="cap33">'+(column===10?'同项累计':'累计效果')+'　+'+min+(min===max?'':' 至 +'+max)+unit+'</div>'+
    (column===10&&skillText(attr)?'<div class="proc34">'+skillText(attr)+'</div>':'')+'</div>'
  }).join('')
 }
 function schedule(k,val=3125,stage=0){
  const table=recastTable(k,val);if(table.length!==5)return '';
  const primary=stageEffects(k,table,9),extra=stageEffects(k,table,10);
  return '<details class="plan33"><summary>改造属性与各星成功率</summary><div class="rates33">'+
   table.map(v=>'<span class="'+(stage===v[3]?'at33':'')+'">第'+(v[3]+1)+'次<b>'+pct(v[8])+'</b></span>').join('')+
   '</div><p>装备魂档位　'+clean(label(slots(k).find(v=>v[1]===val)?.[2]))+'</p><h4>普通改造属性</h4>'+
   primary+(extra?'<h4>特殊改造属性 · 随机一项</h4>'+extra+affinityInfo(k):'')+
   '<p class="explain33">百分比为单次抽中该属性后各等级的占比。累计范围按五次使用同品质装备魂计算。'+
   (extra?'第 3–5 星用精致或以上装备魂，改造成功必得特殊能力。四象按指定装备配对激活。特效类别、四象及其加值按等权模拟，实际权重未核实。':'')+'</p></details>'
 }
 const CLEAR_COST=2;
 const clearFee={2786:CLEAR_COST};
 let clearWindow;
 function clearIssue(s,k,x){
  if(x?.pending)return '请先处理洗炼结果';
  if(!available(s,k)||!Array.isArray(x?.mods)||!x.mods.length)return '暂无改造属性';
  if(!has(s,clearFee))return '调和剂不足，还差 '+(CLEAR_COST-available(s,2786))+' 个';
  return ''
 }
 function clearOption(s,k,x){
  const blocked=clearIssue(s,k,x),stockCount=available(s,2786);
  return '<div class="clearRow39"><img src="gear32/potion.svg" alt="">'+
   '<div>调和剂 ×'+CLEAR_COST+'<small'+(blocked&&x?.mods?.length?' class="short39"':'')+'>'+
   (blocked||'持有 '+stockCount+' 个')+'</small></div>'+b('clear39','清除改造属性',!!blocked,'clearBtn39')+'</div>'
 }
 function confirmClear(s,k,redraw){
  const x=current(s,k),issue=clearIssue(s,k,x);
  if(issue){redraw(issue);return}
  if(!clearWindow){
   clearWindow=document.createElement('dialog');
   clearWindow.id='clear39';
   clearWindow.setAttribute('aria-label','清除改造属性');
   clearWindow.onkeydown=e=>e.stopPropagation();
   document.body.append(clearWindow)
  }
  const win=clearWindow,idx=choice,snapshot=JSON.stringify(x);
  const sign=signState(k,x),copy=stock(s,k)[choice]?.uid41?' · #'+stock(s,k)[choice].uid41:stock(s,k).length>1?' · 第 '+(idx+1)+' 件':'';
  const pointSum=x.mods.reduce((sum,m)=>sum+(m.points||0),0);
  const losses=[...modsOf(x)].map(([n,v])=>'<span>'+clean(showName(n))+' +'+v+'</span>');
  if(sign)losses.push('<span>'+sign.sign+(sign.power!=null?' +'+sign.power:'')+'</span>');
  win.innerHTML='<h3>清除改造属性</h3><div class="target39">'+
   '<strong>'+clean(rank(k,x).prefix+label(k)+copy)+'</strong><b>'+x.mods.length+' 星 → 0 星</b></div>'+
   '<div class="lost39"><span>改造积分 '+pointSum+'</span>'+losses.join('')+'</div>'+
   '<p>以上改造将全部清除，无法撤销。洗炼属性、强化等级和孔位保留。</p>'+
   '<div class="cost39"><img src="gear32/potion.svg" alt="">消耗调和剂 ×'+CLEAR_COST+
   '<small>持有 '+available(s,2786)+' 个</small></div>'+
   '<div class="choice39"><button type="button" data-cr="cancel39" autofocus>取消</button>'+b('confirm39','确认清除')+'</div>';
  win.onclick=e=>{
   const cmd=e.target.closest('[data-cr]')?.dataset.cr;
   if(!win.open||!['cancel39','confirm39'].includes(cmd))return;
   win.close();
   if(cmd==='cancel39')return;
   const latest=api.read();
   if(identity!==k||choice!==idx||JSON.stringify(stock(latest,k)[idx])!==snapshot){
    redraw('装备已变化，请重新确认');return
   }
   redraw(finish(latest,k,'clear39'))
  };
  if(!win.open)win.showModal()
 }
 function enhance(s,k,tab){
  const x=current(s,k),isWash=tab==='wash',have=available(s,k),meta=item(k);
  if(!meta)return '';
  const heading='<div class="cr-head"><i class="forgeMark '+(isWash?'polishMark':'modMark')+'"></i>'+(x?'':title(k,x))+'<small>'+meta.level+' 级 · '+meta.slot+'</small></div>'+
   copies(s,k)+(!isWash&&have&&!x?.pending?clearOption(s,k,x):'')+(x?describe(k,x):'');
  if(!have)return heading+'<p>先将这件装备放入背包。已穿戴的装备可在背包中脱下。</p><div class="cr-actions">'+b('make:'+k,'前往打造')+b('edit:'+k,'录入数量')+'</div>';
  if(x?.pending)return heading+'<div class="cr-actions">'+b('review16','查看洗炼结果',false,'pic16')+'</div>';
  if(isWash){
   if(!wash.has(id(k))||!F.p[id(k)])return heading+'<p>此装备没有对应的洗炼配方。</p>';
   if(x?.grade==null)return heading+'<p>旧背包没有记录这件装备的品质，请按现有装备录入。</p><div class="cr-actions">'+colors.map((c,i)=>b('quality:'+i,c+'装')).join('')+'</div>';
   const p=polish(k,x);
   if(!p)return heading+'<p>白色装备不能进行属性洗炼。</p>'+b('make:'+k,'查看打造配方');
   const ok=has(s,p.req,p.price);
   return heading+'<h4>必要材料</h4>'+materials(s,p.req)+cost(s,p.price)+preview(k,x.grade)+
    '<p>洗炼后可选择保留新属性或放弃，改造和四象不变。</p><div class="cr-actions">'+b('wash16','洗炼',!ok,'pic16 washBtn')+b('enhance:'+k,'装备改造')+'</div>'
  }
  const p=recast(s,k,x);
  if(!p)return heading+'<p>'+(x?.mods?.length>=5?'装备已完成五次改造。':'没有对应的改造配方。')+'</p>'+(x?.mods?.length>=5&&meta.level===150?schedule(k,x.mods.at(-1).points,5):'');
  const roll=effects(k,p.main,p.pos),special=candidates(k,p.extra,p.pos,x),before=modsOf(x);
  const outcomes=roll.map(list=>nextRow(list,before)).join('');
  const extraInfo=special.length?'<div class="section34">'+(special.length>1?'本次成功后随机获得一项':'本次成功后提升已有特效')+'</div>'+special.map(list=>nextRow(list,before,true)).join('')+
   '<div class="sign34">'+signRule(k)+'<br>本次四象增量模拟　+'+p.signMin+(p.signMin===p.signMax?'':' 至 +'+p.signMax)+'</div>':'';
  return heading+(p.simple?choose('soul','装备魂品质',p.souls.map(([,v,num])=>[num,label(num)]),p.source)+'<h4>必要材料</h4>':'<div class="gems16">'+choose('soul','装备之魂',p.souls.map(([,v,num])=>[num,label(num)+' ×'+available(s,num)]),p.stone)+'</div>')+
   materials(s,p.req)+cost(s,p.price)+'<div class="result16"><h4>第 '+(p.stage+1)+' 次改造</h4><div class="cr-head"><strong>改造成功率 '+pct(p.rate)+'</strong></div>'+
   (p.simple?'<div class="section34">本次成功后的累计属性与概率</div>'+outcomes:'<p>'+roll.map(a=>clean(a[0][0])).join(' · ')+'</p>')+extraInfo+'</div>'+
   (p.simple?schedule(k,p.points,p.stage):'')+
   '<div class="cr-actions">'+(p.simple?'<div class="commit35">第 '+(p.stage+1)+' 星 <b>成功率 '+pct(p.rate)+'</b><small>每次升一星</small></div>':'')+b('recast16','改造',!roll.length||!has(s,p.req,p.price),'pic16 modBtn')+(wash.has(id(k))?b('polish:'+k,'属性洗炼'):'')+'</div>'+
   '<p>改造必定成功，属性数值仍按各档概率抽取。</p>'
 }
 function finish(s,k,cmd,arg){
  if(!available(s,k)||!item(k)?.slot)return '请先放入装备';
  if(cmd==='clear39'){
   const unit=current(s,k),issue=clearIssue(s,k,unit);
   if(issue)return issue;
   if(!api.adjust(s,'2786',-CLEAR_COST))return '调和剂不足，未清除';
   unit.mods=[];
   delete unit.sign34;
   api.write(s);
   return '已清除改造属性，消耗 '+CLEAR_COST+' 个调和剂'
  }
  const x=bind(s,k);if(!x)return '装备已移动，请重新选择';
  if(cmd==='quality'){
   if(x.grade!=null||!['0','1','2','3'].includes(arg))return '品质已记录';
   x.grade=+arg;api.write(s);return '已录入品质'
  }
  if(cmd==='accept16'||cmd==='discard16'){
   if(!x.pending)return '没有待确认的属性';
   if(cmd==='accept16')x.attrs=x.pending;delete x.pending;api.write(s);
   return cmd==='accept16'?'已保留新属性':'已放弃新属性'
  }
  if(cmd==='wash16'){
   const p=polish(k,x);
   if(!p||!has(s,p.req,p.price))return '条件不足，未扣除材料';
   const result=roll(k,x.grade);
   if(!result?.length||!debit(s,p.req,p.price))return '未能完成洗炼，材料已保留';
   x.pending=result;
   api.write(s);return '洗炼完成，请比较新旧属性'
  }
  if(cmd!=='recast16')return '';
  const p=recast(s,k,x);
  if(!p||!has(s,p.req,p.price))return '条件不足，未扣除材料';
  const main=effects(k,p.main,p.pos),extra=candidates(k,p.extra,p.pos,x);
  if(main.length!==F.eff[p.main]?.[0]||(p.extra&&!extra.length)||!debit(s,p.req,p.price))return '改造数据不匹配，材料已保留';
  const stats=[];let power35;
  for(const list of main){
   const a=weighted(list,2);if(a)stats.push(a.slice(0,2))
  }
  if(extra.length){
   if(p.simple&&x.sign34==null)x.sign34=floor(Math.random()*signs.length);
   // These two unreported choices are explicit local simulations, separate from RecastEff weights.
   if(p.simple&&p.signMin>0&&p.signMax>=p.signMin)power35=p.signMin+floor(Math.random()*(p.signMax-p.signMin+1));
   const src=extra.length===1?extra[0]:extra[floor(Math.random()*extra.length)];
   const v=weighted(src,2);if(v)stats.push(v.slice(0,2))
  }
  x.mods.push({points:p.points,stone:p.stone,...(p.simple?{soulId:p.source,rate:p.rate,baseRate:p.rate,...(power35?{power35}:{})}:{}),stats,special:extra.length?stats.at(-1)?.[0]:null})
  if(p.stage>2&&isForce(k)&&x.mods[2].power35===3)x.mods.at(-1).forceRule54=true;
  api.write(s);return '改造成功 · '+x.mods.length+' 星'
 }
 function optionsFor(s,v){
  const k=v.id,x=current(s,k);
  return copies(s,k)+describe(k,x)+actions(s,k)
 }
 function refineInfo(s,k){
  const a=F.refine.find(r=>r[0]===+k);
  if(!a)return '';
  const [n,,coin,energy,count,out,amount]=a;
  return '<div class="result16"><h4>精炼</h4>'+clean(label(n))+' × '+count+' → '+clean(label(out))+' × '+amount+cost(s,{coin,energy})+
   '<div class="cr-actions">'+b('refine16:'+n,'精炼',!has(s,{[n]:count},{coin,energy}))+'</div></div>'
 }
 function refine(s,k){
  const a=F.refine.find(r=>r[0]===+k);if(!a)return '没有匹配的精炼配方';
  const [n,,coin,energy,count,out,amount]=a;
  if(!debit(s,{[n]:count},{coin,energy})||!api.adjust(s,out,amount))return '数量不足，未扣除物品';
  s.labels[out]=label(out);api.write(s);return '精炼成功 · '+label(out)+' × '+amount
 }
 function canWear(s,x){if(x.level===150&&x.role&&window.Talent&&x.role!==Talent.job())return false;const u=current(s,x.id);return !u?.pending}
 return {focusUnit,init,reset,highest,showWash,confirmClear,preview,copies,points,value,recastTable,candidates,effects,recastBook,schedule,white,charged,chargeList,flatText,basePanel,samplePanel,referenceDress,modsOf,modText,signState,specialPanel,upgradeInfo,mainStat:n=>Object.hasOwn(mainStats,n),plan,step32,develop,slots,polish,recast,refine,refineInfo,make,change,build,optionsFor,enhance,finish,select,wallet,storeWallet,canWear,rank,stock,put,extract,describe,current,
  canWash:k=>wash.has(id(k))&&!!F.p[id(k)],canRecast:k=>!!slots(k).length}
})();
