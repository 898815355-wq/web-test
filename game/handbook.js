"use strict";
let records,refs,volumes;
const byId=rows=>new Map(rows.map(r=>[r[0],r]));
function initRecords(data){
records=data;
refs={
 book:byId(records.talentdata),combine:byId(records.talentcomposite),skill:byId(records.beastskillgroup),
 recipe:byId(records.mixdata),quest:byId(records.taskdesc)
};
volumes=new Map();
for(const b of records.mixbook)for(const id of b.slice(3,13))if(+id){
 if(!volumes.has(id))volumes.set(id,[]);
 volumes.get(id).push(b[1])
}
}
const portrait=(key,id)=>'./pkg/portraits/'+key+'-'+id+'.png';
function detailsRow([id,title,tag,raw,info={}]){
 const picture=info.icon?'<img class="origin-icon" alt="" loading="lazy" src="'+esc(info.icon)+'">':'';
 const main='<span class="origin-name">'+picture+'<span>'+esc(title)+'</span></span>';
 const more=(info.lines||[]).filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('');
 const photo=info.photo?'<img class="origin-photo" loading="lazy" alt="'+esc(title)+'" src="'+esc(info.photo)+'">':'';
 const note=photo||more?'<div class="origin-text">'+photo+more+'</div>':'';
 return '<details><summary><span>'+esc(id)+'</span>'+main+'<span>'+esc(tag)+'</span></summary>'+note+'<pre>'+esc(raw.join(' '))+'</pre></details>'
}
const strip=r=>r.join(' ');
function recordPage(title,optionsList,desc='',intro=''){
 content.innerHTML=heading(title,desc)+intro;
 const inputs=select('record',optionsList.map(r=>r.slice(0,2)),'配置表');
 searchPage(inputs,q=>{
  const key=$('#record').value;
  const [,,view,custom,path]=optionsList.find(a=>a[0]===key);
  const data=custom||records[key];
  return [data.map(r=>view?view(r):[r[0],r.slice(1,4).join('　'),r.length+' 列',r])
   .filter(([id,name,tag,r,info])=>[id,name,tag,...r,...(info?.lines||[])].join(' ').toLowerCase().includes(q)),path||records.source[key]]
 })
}
function linkedBook(r){
 const book=refs.book.get(r[0]),m=refs.combine.get(r[0]);
 const entries=m?[7,9,11,13].map(i=>'#'+m[i]+' '+refs.book.get(m[i])[1]+'　'+m[i+1]+' / 10000'):[];
 const lines=[book[2]];
 if(m)lines.push('合成表中的候选结果与权重',...entries,'talentcomposite.txt　'+strip(m));
 return [book[0],book[1],m?'合成表 #'+m[0]:'奥义书',r,{icon:portrait('book',book[3]),photo:portrait('big',book[3]),lines}]
}
function originalPage(tab){
 if(tab==='beast'){
  recordPage('灵兽与八阵图',[
   ['beastdata','灵兽图鉴',r=>[r[0],r[1],r[9]+' · 第 '+r[11]+' 档',r,{icon:portrait('beast',r[3]),lines:[r[2],'技能组 #'+r[15]+'　'+strip(refs.skill.get(r[15]))]}]],
   ['beastbookdata','图鉴分类',r=>[r[0],r[1],'图鉴',r,{lines:[1,2,3,4,5].map(n=>'第 '+n+' 档　'+records.beastdata.filter(b=>b[8]===r[0]&&+b[11]===n).map(b=>b[1]).join('、'))}]],
   ['beastsouldata','八阵图',r=>[r[0],r[1],'',r,{icon:portrait('array',r[3])}]],
   ['beaststage','阶段',r=>[r[0],r[3],r[1],r]],['beastexp','经验表',r=>[r[0],r[0]+' 级',r[1],r]],
   ['beastskillgroup','技能组'],['beastgroupdata','灵兽组合']
  ],'115 条灵兽记录 · 8 类 · objects.pkg');
  content.insertAdjacentHTML('beforeend',talk([16516,16517,16518,16519,16520])+'<p class="muted">图鉴使用 objects.pkg 的可读版本。更新包中的主表、灵兽属性效果和技能明细尚未解析。</p>')
 }else if(tab==='arts'){
  recordPage('转职奥义',[
   ['talentdata','奥义书',linkedBook],['talentcomposite','合成结果与权重',linkedBook],
   ['talent','天赋技能',r=>[r[0],r[2],r[1],r],tables.talent,'update.pkg  /  res/txt/dealhall/dhtalentskilldata.txt'],
   ['talentexp','奥义经验',r=>[r[0],r[0]+' 级',r[1],r]],['talentlayout','天赋布局']
  ],'77 条奥义书记录 · 41 个书名 · 76 条合成记录');
  content.insertAdjacentHTML('beforeend',talk([15620,15629,15630,15633,15634,15637]))
 }else if(tab==='mix'){
  recordPage('副职配方',[
   ['mixdata','制作配方',r=>[r[0],r[1],volumes.has(r[0])?'配方书 '+volumes.get(r[0]).length+' 本':'',r,{lines:[r[2],volumes.get(r[0])?.join('、')]}]],
   ['mixbook','配方书',r=>{
    const items=r.slice(3,13).filter(x=>+x).map(x=>refs.recipe.get(x));
    return [r[0],r[1],items.length+' 条',r,{lines:items.map(item=>'#'+item[0]+'　'+item[2])}]
   }]
  ],'568 条配方 · 196 本配方书')
 }else if(tab==='sets'){
  const gear=new Map(tables.equip.filter(r=>r[20]==='8').map(r=>[r[21],r[5]]));
  recordPage('装备与灵魄',[
   ['dhsystipsbaseequipdata','装备套装',r=>[r[0],r[3],r[2]==='1'?'剑侍':r[2]==='3'?'阴阳士':'职业 '+r[2],r,{lines:[r.slice(3,9).join('、'),r.slice(9).join('、')]}]],
   ['dhsystipsadvequipdata','炫装与灵珠',r=>[r[0],r[2],'',r]],
   ['animadata','灵魄',r=>[r[0],r[1],'#'+r[3],r,{icon:portrait('anima',r[3]),lines:[r[2],...[13,15,17].map(i=>tables.magic.find(x=>x[0]===r[i]&&x[1]===r[1])?.[2])]}]],
   ['equiptranscostdata','装备转移',r=>[r[0],gear.get(r[0])||'装备 #'+r[0],'原始消耗字段',r]],
   ['equipproficiencylevel','装备熟练度'],['animasealeffectpool','灵魄效果池'],['dealhallsystipsdata','交易行提示',r=>[r[0],r[1],r[2],r]]
  ],'保留原始编号与字段顺序')
 }else if(tab==='soul'){
  recordPage('元神配置',[
   ['soulleveltomaxhp','等级与生命上限',r=>[r[0],r[0]+' 级','20 列数值',r,{lines:[r[1],r.slice(2).join(' · ')]}]],
   ['soultimeexp','时间经验',r=>[r[0],r[1],'',r]],['soulremainlevelcost','保级消耗'],['soulshow','显示配置'],
   ['soulloyalty','忠诚度'],['soulattrgrowrate','属性成长'],['ghost','元神形象',null,tables.ghost,'update.pkg  /  res/txt/public/assistant/ghostavator.txt']
  ],'未标注的属性列按原序展示')
 }else if(tab==='quests'){
  recordPage('任务',[
   ['quest_index','任务索引',r=>{
    const m=refs.quest.get(r[0]),same=m&&m[1]===r[5];
    return [r[0],r[5],same?'含任务说明':'索引',r,same?{lines:[m[2],m[11],'TaskDesc.txt　'+strip(m)]}:undefined]
   }],
   ['taskdesc','任务说明',r=>[r[0],r[1],'原文',r,{lines:[r[2],r[11]]}]]
  ],'1,291 条索引 · 638 条说明 · 630 条编号与名称一致')
 }else return false;
 return true
}
