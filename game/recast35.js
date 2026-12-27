"use strict";
// Recast-only rules. Public guide: https://sg.qq.com/cp/a20241128sgzlpxzb/
// Max-rank descriptions are not substituted for missing per-rank measurements.
// Other ranks: owner's equipment recording, historical 52pk 450631 and
// https://github.com/WanderingQuantum/qqsganalysis (damage tests and update notes).
const Recast35=(()=>{
 const ids={1:[66,466,866,1266,1666,2066],2:[166,566,966,1366,1766,2166],
  3:[266,666,1066,1466,1866,2266],4:[366,766,1166,1566,1966,2366],
  20:[2895,2925,2955,2985,3015,3045],21:[3761,3821,3791,3881,3851,3911]};
 const slots=['武器','头部','上装','护手','下装','鞋'],pos=[9,0,4,6,5,7];
 const meta=Object.fromEntries(Object.entries(ids).flatMap(([role,keys])=>keys.map((id,i)=>['8:'+id,{role,slot:slots[i],pos:pos[i],level:150}])));
 const labels=['青龙','白虎','朱雀','玄武'];
 const display=n=>n==='必杀'?'必伤':n;
 const prior=[null,null,null,5,8,9,10,13,14,15],guard=[null,null,null,20,30,35,40,45,55,60];
 const debuff=[0,3,4,5,7,8,9,10,11,12],debuffPct=[0,0,.5,1,1.5,2,3,5.5,6.5,8];
 // Only use the known magnitudes. null means the level-specific amount is unknown.
 function effect(name,v){
  if(!Number.isInteger(v)||v<1||v>9)return null;
  const full=v===9,rank=(value)=>full?value:null;
  const entry=(chance,value,describe,source='专题')=>({name,v,chance,value,describe,source});
  switch(name){
   case '眩晕抵抗':case '恐惧抵抗':case '缚足抵抗':
    return entry(prior[v],null,'受击时抵抗'+name.slice(0,2)+'。',full?'专题':'旧版分档');
   case '控制抵抗':return entry(10,rank(15),'抵抗眩晕、恐惧、冰冻或石化。气绝例外。部分控制触发 5 秒减伤'+(full?' 15%。':'，逐级幅度未核实。'),'玩家实测');
   case '禁卫':case '仙法':return entry(10,guard[v],'减少'+(guard[v]==null?'部分':guard[v]+'% 的')+(name==='禁卫'?'物理':'法术')+'伤害。',full?'专题':v===3&&name==='禁卫'?'实装':'旧版分档');
   case '破伤':return entry(50,rank(30),'受暴击时降低暴击伤害'+(full?' 30%':'，分级幅度未核实')+'。');
   case '破法':return entry(50,v===8?31:rank(35),'受法术连击时降低法连伤害'+(v===8?' 31%':full?' 35%':'，分级幅度未核实')+'。',v===8?'实装':'专题');
   case '必杀':return entry(100,v,'每次攻击增加 '+v+' 点必伤。',full?'专题':'旧版分档');
   case '宁神':return entry(100,prior[v],'招式蓄气时间缩短'+(prior[v]?' '+prior[v]:'，本级数值未核实')+'。',full?'专题':v===5?'实装':'旧版分档');
   case '击晕':return entry(prior[v],1,'攻击时使目标眩晕 1 秒。',full?'专题':'旧版分档');
   case '瞬悟':return entry(null,rank(20),'施放攻击类职业技能时可能缩短冷却时间'+(full?' 20%':'')+'。');
   case '灭邪':return entry(30,rank(10),'攻击怪物时忽略'+(full?' 10% 的':'部分')+'防御，忽略量有上限。');
   case '僵直抵抗':return entry(100,rank(25),'受击时降低僵直基础判定'+(full?' 25 点':'')+'。');
   case '灵动':return entry(rank(3),rank(8),'闪避率提高'+(full?' 3%':'')+'，闪避后短时间内伤害提高'+(full?' 8%':'')+'。');
   case '致命一击':return entry(12,(10+v)/10,'触发时伤害加成 +'+(10*v)+'%，与伤害强化相加。',[3,9].includes(v)?'实装':'旧版分档');
   case '刮骨':return entry(15,debuff[v],'目标五项属性各降 '+debuff[v]+' 点'+(debuffPct[v]?'，对玩家再降 '+debuffPct[v]+'%':'')+'，持续 7 秒。','玩家实测');
   case '月蚀':return entry(10,rank(7),'使目标失明并降低命中'+(full?' 7%':'')+'，持续 7 秒。','资料站');
   case '窒息':return entry(10,rank(40),'使目标蓄气时间延长'+(full?' 40%，持续 10 秒':'')+'。','资料站');
   case '纳术':return entry(10,rank(85),'削减目标体力'+(full?'，削减量为体力上限的 85%':'')+'。','资料站');
   default:return null
  }
 }
 function explain(name,rank){
  const e=effect(name,rank||9);if(!e)return '';
  const pct=e.chance==null?'概率未核实':e.chance===100?'常驻':e.chance+'%';
  const trigger=name==='灵动'?(e.chance?'闪避':'幅度未核实'):pct;
  const unknown=rank&&rank!==9&&e.value==null&&!['眩晕抵抗','恐惧抵抗','缚足抵抗'].includes(name);
  return (!rank?'满级 · ':'')+trigger+'　'+e.describe+(unknown&&!e.describe.includes('未核实')?' 本级幅度待核实。':'')+
   (['玩家实测','旧版分档'].includes(e.source)?'〔'+e.source+'〕':'')
 }
 function distribution(lists){
  let totals=new Map([[0,1]]);
  for(const list of lists){
   const next=new Map(),weight=list.reduce((v,r)=>v+r[2],0);
   for(const [before,p] of totals)for(const [,v,w] of list)next.set(before+v,(next.get(before+v)||0)+p*w/weight);
   totals=next
  }
  return [...totals].sort(([a],[b])=>a-b)
 }
 // Separate the additive modifiers from effects which require a second item.
 function combine(dress,F){
  const main={},skills={},matches={},strength=[0,0,0,0],shield=[0,0,0,0];
  for(const [slot,z] of Object.entries(dress)){
   const unit=z.unit,metaRow=meta[z.id];if(!unit||!metaRow||slot!==metaRow.slot)continue;
   const link=F.signState(z.id,unit,dress);
   if(link){
    matches[slot]=link;
    const values=[9,6].includes(metaRow.pos)?strength:shield;
    if(link.power!=null)values[unit.sign34]+=link.power
   }
   for(const [name,n] of F.modsOf(unit)){
    if(F.mainStat(name))main[name]=(main[name]||0)+n;
    else if(link?.active&&effect(name,n))skills[name]=n
   }
  }
  return {main,skills,matches,strength,shield}
 }
 function passive(a){
  const {main:m,skills:s}=a;
  return {hpPct:m.血气增加||0,mpPct:m.玄力增加||0,physical:m.物防强化||0,magic:m.魔防强化||0,
   hit:m.命中||0,evade:m.回避||0,damage:m.伤害强化||0,critical:s.必杀||0,
   cast:effect('宁神',s.宁神)?.value||0,stagger:effect('僵直抵抗',s.僵直抵抗)?.value||0}
 }
 const trigger=(s,n,rng)=>{
  const e=effect(n,s[n]);return e&&e.chance>0&&(e.chance===100||rng()*100<e.chance)?e:null
 };
 // Input damage is already calculated before these equipment modifiers.
 // No monster attack power or per-mob control rate is guessed here.
 function defend(a,hit,rng=Math.random){
  const {skills:s}=a,p=passive(a),events=[],magic=hit.type==='magic';
  const protection=magic?p.magic:p.physical,base=hit.amount;
  const result={events,protection,prevented:false,dodged:false,reduction:0,amount:base};
  const dodge=trigger(s,'灵动',rng);
  if(dodge||hit.dodged){
   result.dodged=true;result.amount=0;result.reduction=100;
   if(s.灵动===9){result.boost=8;events.push('灵动 · 闪避伤害 +8%')}else events.push('闪避');
   return result
  }
  const control=hit.control;
  if(control&&hit.source!=='气绝'){
   const resistance=['眩晕','恐惧','缚足'].includes(control)&&trigger(s,control+'抵抗',rng);
   const versatile=['眩晕','恐惧','冰冻','石化'].includes(control)&&trigger(s,'控制抵抗',rng);
   if(resistance||versatile){result.prevented=true;events.push('抵抗'+control)}
  }
  // 抵抗判定与持续减伤分开。豪杰护手击晕等控制不会开启减伤。
  const excluded=['仙术110','五鬼','气绝','霸王龙蓄力一击','天狼震慑','白泽幻梦','豪杰护手击晕'];
  result.guardStarted=!!(control&&!result.prevented&&s.控制抵抗===9&&!excluded.includes(hit.source)
   &&(['眩晕','恐惧','冰冻','石化'].includes(control)||['阴阳士吹风','游侠晕阵'].includes(hit.source)));
  const controlled=hit.controlled||result.guardStarted;
  const guardControl=controlled?effect('控制抵抗',s.控制抵抗)?.value||0:0;
  if(guardControl)events.push('控制抵抗 -'+guardControl+'%'+(result.guardStarted?' · 5秒':''));
  const block=trigger(s,magic?'仙法':'禁卫',rng);
  const crit=hit.crit&&trigger(s,'破伤',rng);
  const combo=magic&&hit.combo&&trigger(s,'破法',rng);
  // 同类普通减伤相加，破伤在暴击倍率里扣除，下限为非暴击伤害。破法独立结算。
  let factor=Math.max(0,100-protection-guardControl-(block?.value||0))/100;
  if(crit?.value){
   const critMod=100+(hit.critBonus||0);
   factor*=Math.max(50,critMod-crit.value)/Math.max(50,critMod)
  }
  if(combo?.value){
   const comboMod=Math.max(0,100-(hit.comboReduction||0));
   factor*=comboMod?Math.max(0,comboMod-combo.value)/comboMod:0
  }
  for(const f of [block,crit,combo])if(f?.value)events.push(f.name+' -'+f.value+'%');
  result.amount=Math.round(base*factor*100)/100;result.reduction=Math.round((1-factor)*10000)/100;
  return result
 }
 function offense(a,target,t,rng=Math.random){
  const {skills:s}=a,out={events:[],bonus:0,multiplier:1,rate:a.main.伤害强化||0};
  const hit=trigger(s,'致命一击',rng);
  if(hit){out.multiplier=hit.value;out.events.push('致命一击 +'+(10*hit.v)+'%')}
  if(!target)return out;
  const stun=trigger(s,'击晕',rng);
  if(stun){target.stone23=Math.max(target.stone23||0,t+1000);target.swing=null;out.events.push('击晕')}
  const ignore=target.kind!=='player'&&target.defense>0&&trigger(s,'灭邪',rng);
  if(ignore?.value&&Number.isFinite(target.ignoreCap)){out.ignore=Math.min(target.defense*ignore.value/100,target.ignoreCap);out.events.push('灭邪')}
  const strip=trigger(s,'刮骨',rng);
  if(strip){target.bone35={points:strip.value,extra:target.kind==='player'?debuffPct[strip.v]:0,until:t+7000};out.events.push('刮骨 -'+strip.value)}
  const dark=trigger(s,'月蚀',rng);
  if(dark?.value){target.blind35={pct:dark.value,until:t+7000};out.events.push('月蚀')}
  const slow=trigger(s,'窒息',rng);
  if(slow?.value){target.slow35={pct:slow.value,until:t+10000};out.events.push('窒息')}
  const drain=target.maxMp>0&&Number.isFinite(target.mp)&&trigger(s,'纳术',rng);
  if(drain?.value){target.mp=Math.max(0,target.mp-target.maxMp*drain.value/100);out.events.push('纳术')}
  return out
 }
 // Matched shield points offset the attacker's same-sign points, without inventing a damage conversion.
 function counter(attacker,defender){
  return labels.map((label,i)=>{
   const strength=attacker.strength[i],shield=defender.shield[i],blocked=Math.min(strength,shield);
   return {label,strength,shield,blocked,remaining:strength-blocked}
  })
 }
 return {counter,meta,display,labels,effect,explain,distribution,combine,passive,defend,offense}
})();
