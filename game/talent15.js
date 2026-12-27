"use strict";
window.Talent = (()=>{
 const KEY='sg.talent.local.v1',J=Object.freeze({1:'剑侍',2:'豪杰',3:'阴阳士',4:'仙术士',20:'游侠',21:'唤灵'}),ids=Object.keys(J);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const show=x=>esc(x).replace(/\/C48(.*?)\/C45/g,'<strong>$1</strong>');
 const lines=x=>x.map(r=>[r[0],r]);
 const valid=x=>Number.isSafeInteger(x)&&x>=0;
 const qty=x=>valid(x)?x:0;
 const fmt=x=>Number(x).toLocaleString('zh-CN');
 const opt=(id,label,yes)=>'<option value="'+esc(id)+'"'+(yes?' selected':'')+'>'+esc(label)+'</option>';
 const button=(id,label,selected=false,disabled=false)=>'<button type="button" data-do="'+id+'" aria-pressed="'+selected+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
 let ui,books,recipes,load,view,group,skillId,bookId,level=1,draft='',status='',token=0;
 let state,raw,unreadable=false;
 const backupKey=KEY+'.before-arts53';
 function loadState(){
  try{
   raw=localStorage.getItem(KEY)??null;
   state=raw===null?{}:JSON.parse(raw);
   if(!state||typeof state!=='object'||Array.isArray(state))throw Error();
   cleanPrevious(state);unreadable=false
  }catch{state={};unreadable=true}
  if(!ids.includes(state.job))state.job='1';
  for(const k of ['skills','branches','levels','owned','costs','last'])if(!state[k]||typeof state[k]!=='object'||Array.isArray(state[k]))state[k]={}
 }
 // Equipment uses 20/21 for the bow and bell. The skill tables index those groups as 5/6.
 const skillGroup={20:'5',21:'6'};
 const groupFor=job=>ClientSkills.groups.find(g=>g.job===(skillGroup[job]||job));
 const findSkill=id=>ClientSkills.spe_indexdata.find(r=>r[0]===id);
 const choice=job=>groupFor(job).spe.includes(state.skills[job])?findSkill(state.skills[job]):null;
 const branch=job=>groupFor(job).branches.find(([label])=>label===state.branches[job]);
 function active(){
  const j=state.job,sk=choice(j),br=branch(j);
  const path=br&&paths[j][groupFor(j).branches.indexOf(br)];
  const style=(state.last[j]==='branch'?path:sk?.[1])||path||sk?.[1]||'';
  const id=state.equipped;
  const saved=typeof state.equippedTitle==='string'&&/^[\u3400-\u9fff·（）\sA-Za-z0-9]{1,48}$/.test(state.equippedTitle)?state.equippedTitle:'';
  const name=qty(state.owned[id])?(books?books.get(id)?.[1]||'':saved):'';
  return {job:J[j],style,book:name&&equippedCopy()&&xpTable?name+' '+stats(equippedCopy().xp).lv+' 级':name}
 }
 function commit(next){
  if(unreadable)throw Error('存档无法读取，已停止写入。请检查浏览器存储。');
  const encoded=JSON.stringify(next);
  try{
   if((localStorage.getItem(KEY)??null)!==raw){
    loadState();setJob(state.job);throw Error('stale')
   }
   if(raw!==null&&state.practice&&JSON.parse(raw)?.practice?.rulesVersion!==54&&!localStorage.getItem(KEY+'.before-arts54'))localStorage.setItem(KEY+'.before-arts54',raw);
   if(raw!==null&&next.practice?.automatic===59&&JSON.parse(raw)?.practice?.rulesVersion===54&&JSON.parse(raw)?.practice?.automatic!==59&&!localStorage.getItem(KEY+'.before-arts59'))localStorage.setItem(KEY+'.before-arts59',raw);
   if(raw!==null&&!state.practice&&!localStorage.getItem(backupKey))localStorage.setItem(backupKey,raw);
   localStorage.setItem(KEY,encoded)
  }catch(e){
   loadState();setJob(state.job);
   throw Error(e.message==='stale'?'其他页面已更新存档，请重新核对。':'保存失败，未扣除物资。请检查浏览器存储空间。')
  }
  state=next;raw=encoded;
  if(typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('sg-talent-change',{detail:active()}))
 }
 function persist(){
  try{commit(state)}catch(e){loadState();setJob(state.job);status=e.message}
 }
 function mount(){
  if(ui)return;
  const style=document.createElement('style');
  style.textContent=`
#sg-talent{width:min(650px,96vw);max-width:96vw;max-height:94vh;max-height:94dvh;overflow:auto;overscroll-behavior:contain;padding:0;color:#fbebc1;background:linear-gradient(145deg,#254654,#102536 82%);border:2px solid #d9bd79;border-radius:9px;font:14px/1.52 "Microsoft YaHei",sans-serif;box-shadow:0 8px 45px #0008}
#sg-talent::backdrop{background:#04152399}
#sg-talent .ta-top,#sg-talent .ta-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
#sg-talent .ta-top{position:sticky;top:0;background:#162f40;z-index:1;padding:9px 12px;border-bottom:1px solid #b69d64}
#sg-talent .ta-main{padding:12px 15px 15px}
#sg-talent button,#sg-talent input,#sg-talent select{border:1px solid #927e56;border-radius:5px;background:#1a3a4b;color:#f1e9d1;line-height:1.5;min-height:35px;padding:5px 9px;min-width:0;font-size:14px}
#sg-talent button[aria-pressed=true],#sg-talent button:focus-visible{color:#ffecad;background:#704722;border-color:#ffdb8c}
#sg-talent button[data-do=close]{margin-left:auto;background:url("hud4/Close_Btn.png")center/21px no-repeat;width:33px;color:transparent;border:none}
#sg-talent small,#sg-talent .ta-muted{font-size:12px;color:#c0d2da}
#sg-talent .ta-body{background:#081c2c73;padding:10px 12px;border:1px solid #557580;border-radius:6px;margin:10px 0}
#sg-talent .ta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
#sg-talent .ta-item{display:flex;gap:10px;align-items:center}
#sg-talent label{display:block;min-width:0}
#sg-talent label input{width:100%;margin-top:3px}
#sg-talent img{object-fit:contain;width:45px;height:45px}
#sg-talent .ta-flex{flex:1;min-width:90px}
#sg-talent b,#sg-talent strong{color:#ffdb8c}
#sg-talent p,#sg-talent details{margin:6px 0}
#sg-talent summary{cursor:pointer}
#sg-talent .ta-note{color:#ffdc8c;margin:7px 0;font-size:13px}
#sg-talent .ta-note:empty{display:none}
#sg-talent .ta-chip{font-size:12px;border:1px solid #4a6e77;padding:3px 5px;border-radius:3px}
#sg-talent .ta-hit{border-color:#dbc17c;color:#ffe69c}
#sg-talent .ta-wrap{overflow-wrap:anywhere}
@media(max-width:420px){#sg-talent .ta-top{padding:6px;gap:4px}#sg-talent .ta-main{padding:8px}#sg-talent button,#sg-talent select{padding:4px 7px;font-size:13px}#sg-talent .ta-body{padding:8px}}
`;
  document.head.append(style);
  ui=document.createElement('dialog');ui.id='sg-talent';ui.setAttribute('aria-label','技能和奥义');
  document.body.append(ui);
  ui.addEventListener('scroll',e=>{
   const tray=e.target;
   if(!tray.classList?.contains('ta-skilltray'))return;
   const rail=tray.closest('.ta-bookskills')?.querySelector('.ta-rail');
   if(!rail)return;
   const controls=rail.querySelectorAll('button'),thumb=rail.querySelector('i');
   const len=Math.max(1,tray.scrollHeight-tray.clientHeight);
   const travel=Math.max(0,rail.clientHeight-controls[0].offsetHeight-controls[1].offsetHeight-thumb.offsetHeight);
   thumb.style.top=controls[0].offsetHeight+Math.round(travel*Math.min(1,Math.max(0,tray.scrollTop/len)))+'px'
  },true);
  ui.addEventListener('click',e=>{
   const b=e.target.closest('[data-do]');
   if(!e.target.closest('.ta-float'))hideFusionTip();
   if(b?.dataset.do==='hidetip'){hideFusionTip();return}
   if(b?.dataset.do==='matdetail'){bookTip(b,true);return}
   if(picker&&!b&&!e.target.closest('.ta-float')){
    if(e.target===picker.el){
     const r=picker.el.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMaterials();
     return
    }
    const row=e.target.closest('.ta-mat-row');
    if(row)markMaterial(row.dataset.uid);
    return
   }
   if(['rise','fall'].includes(b?.dataset.do)){
    b.closest('.ta-bookskills').querySelector('.ta-skilltray').scrollBy({top:b.dataset.do==='rise'?-74:74,behavior:'smooth'});return
   }
   if(b?.dataset.do==='picksource'){
    const input=ui.querySelector('#ta-book');
    if(input){input.scrollIntoView({block:'center'});input.focus();try{input.showPicker?.()}catch{}}
    return
   }
   if(b?.dataset.do==='help'){
    const panel=ui.querySelector('.ta-help');if(!panel)return;panel.open=!panel.open;
    const more=panel.closest('.ta-more');if(more)more.open=panel.open;
    if(panel.open)panel.scrollIntoView({block:'nearest'});else ui.scrollTop=0;return
   }
   if(b?.dataset.do==='filter'){
    const row=b.closest('.ta-library'),on=row.classList.toggle('searching');
    b.setAttribute('aria-expanded',String(on));
    const input=row.querySelector('#ta-filter');
    if(on)input.focus();else if(input.value){input.value='';render()}
    return
   }
   if(b?.dataset.do==='dismiss'){ui.querySelector('.ta-pocket-hint')?.remove();return}
   if(e.detail>1&&b&&!['plus','minus'].includes(b.dataset.do))return;
   if(b&&!b.disabled&&b.isConnected!==false){if(b.dataset.do.startsWith('hint-'))hint(b.dataset.do.slice(5),b,true);else handle(b.dataset.do)}
  });
  ui.addEventListener('scroll',e=>{
   if(!e.target.closest?.('.ta-float'))hideFusionTip()
  },true);
  ui.addEventListener('pointerover',e=>{
   if(e.pointerType!=='mouse')return;
   if(picker&&!e.target.closest('.ta-floatbook'))return;
   const cover=e.target.closest('[data-booktip]');
   if(cover&&!cover.contains(e.relatedTarget)){bookTip(cover,false);return}
   const b=e.target.closest('.ta-skill');
   if(b&&!b.contains(e.relatedTarget)&&(b.closest('.ta-matpick,.ta-combine,.ta-fused')||!window.matchMedia?.('(max-width:700px),(max-height:480px) and (max-width:980px)').matches))hint(b.dataset.do.split('-')[1],b)
  });
  ui.addEventListener('pointerout',e=>{
   if(floating&&!floating.pinned&&floating.anchor.contains(e.target)&&!floating.anchor.contains(e.relatedTarget))hideFusionTip()
  });
  ui.addEventListener('focusin',e=>{
   const b=e.target.closest('.ta-skill');
   if(b?.matches(':focus-visible')&&b.closest('.ta-matpick,.ta-combine,.ta-fused'))hint(b.dataset.do.slice(5),b)
  });
  ui.addEventListener('focusout',e=>{if(floating&&!floating.pinned&&floating.anchor===e.target)hideFusionTip()});
  ui.addEventListener('cancel',e=>{
   if(floating?.pinned){e.preventDefault();hideFusionTip();return}
   if(picker){e.preventDefault();closeMaterials();return}
   if(mergeReceipt||merge){e.preventDefault();handle(mergeReceipt?'donemerge':'abortmerge')}
  },true);
  window.addEventListener?.('resize',()=>{
   hideFusionTip();
   if(ui.open&&(mergeReceipt||merge))centerFusion()
  });
  ui.addEventListener('change',e=>{
   if(e.target.id==='ta-wash'){const r=rawTables.talentwashmodify.find(row=>row[0]===Number(e.target.value));if(r)ui.querySelector('#ta-factors').textContent=washText(r)}
   if(e.target.id==='ta-copy'){const tab=sub;chooseBook(bookId,e.target.value);sub=tab;status='';render()}
   if(e.target.id==='ta-genbook'&&books.has(e.target.value)){genID=e.target.value;render()}
   if(e.target.id==='ta-book'&&books.has(e.target.value)){const tab=sub;chooseBook(e.target.value);sub=tab;status='';render()}
   if(e.target.id==='ta-goal'){
    goal=+e.target.value;render();ui.querySelectorAll('.ta-path')[1].open=true
   }
   if(e.target.id==='ta-amount'){
    const v=Number(e.target.value);
    if(!/^\d+$/.test(e.target.value)||!valid(v)||v<1||v>plan().limit){
     status='请输入 1 至 '+plan().limit+' 的整数。';amount=1;render();return
    }
    if(amount!==v){amount=v;status='';render()}
   }
   if(e.target.id==='ta-level'){level=+e.target.value;status='';render()}
  });
  ui.addEventListener('input',e=>{
   if(e.target.id==='ta-filter'){
    draft='';
    ui.querySelector('.ta-work').hidden=!!e.target.value;
    if(!e.target.value){render();return}
    const q=e.target.value.trim().toLowerCase();
    const choices=Array.from(books.values()).filter(b=>!q||b[1].toLowerCase().includes(q)||b[0]===q);
    const select=ui.querySelector('#ta-book');
    select.innerHTML=opt('','选择奥义书',true)+bookOptions(choices);select.value='';select.size=Math.min(5,choices.length+1);
    if(!choices.length)select.innerHTML=opt('','没有匹配的奥义书',true)
   }
  });
  ui.addEventListener('close',()=>{closeMaterials();hideFusionTip();stopCountdown();draft='';token++})
 }
 const levels=sk=>sk.slice(7).filter(n=>+n>0);
 function setJob(job){
  group=groupFor(job);
  skillId=choice(job)?.[0]||group.spe[0];level=qty(state.levels[skillId])||1;
  if(!levels(findSkill(skillId))[level-1])level=1
 }
 function skills(){
  const sk=findSkill(skillId),list=levels(sk),row=ClientSkills.spe_skilldata.find(r=>r[0]===list[level-1]);
  const cur=choice(state.job),br=branch(state.job);
  const labels=new Map(ClientSkills.dhtalentskilldata.map(r=>[r[1],r[2]]));
  return '<div class="ta-row">'+ids.map(k=>button('job-'+k,J[k],state.job===k)).join('')+
   '<small>已选心法　'+(cur?esc(cur[1])+' '+qty(state.levels[cur[0]])+' 级':'未选')+'</small></div>'+
   '<div class="ta-grid">'+group.spe.map(id=>button('skill-'+id,findSkill(id)[1],skillId===id)).join('')+'</div>'+
   '<section class="ta-body"><div class="ta-row"><b class="ta-flex">'+esc(sk[1])+'</b><select aria-label="心法等级" id="ta-level">'+list.map((n,i)=>opt(i+1,(i+1)+' 级',i+1===level)).join('')+'</select>'+button('apply','选用心法',cur?.[0]===skillId&&state.levels[skillId]===level)+'</div>'+
   '<p>'+show(sk[2])+'</p>'+(row&&row[1]!=='0'?'<p>'+show(row[1])+'</p>':'')+
   '<details class="ta-muted ta-wrap"><summary>等级原表</summary>'+esc(row?.join('　'))+'</details></section>'+
   '<div class="ta-row"><b>天赋方向</b>'+group.branches.map(([label],i)=>button('branch-'+i,paths[state.job][i],br?.[0]===label)).join('')+'</div>'+
   (br?'<div class="ta-body"><div class="ta-row">'+br[1].map(n=>'<span class="ta-chip'+((equippedCopy()?.skills||fixed(books.get(state.equipped))).includes(n)?' ta-hit':'')+'">'+glyph(n)+esc(skillName(n))+'</span>').join('')+'</div><small>金色框表示已装备奥义书记载的同编号条目。</small></div>':'')+
   '<p class="ta-muted">在本机记录所选心法、等级和天赋方向。未核实的战斗效果不参与结算。</p>'
 }

 // Fixed columns 11–15 and candidate pairs 25–84 are distinct sources.
 const fixed=b=>b?b.slice(11,16).filter(Number):[];
 function pool(b){
  const a=[];if(b)for(let i=25;i<85;i+=2)if(+b[i])a.push([b[i],+b[i+1]]);
  return a
 }
 function bookSlots(b){return fixed(b).concat(pool(b).map(x=>x[0]))}
 const labels=new Map(ClientSkills.dhtalentskilldata.map(r=>[r[1],r[2]]));
 const extra={5610:'快斩之意',5520:'千击万破',5614:'减反护体',5634:'借力回魂',5617:'妙手之愈',5618:'清心咒',5605:'生命之意',5645:'衰弱诅咒',5644:'平神静气',5648:'荆棘之伤',5627:'垂危回春',5625:'助战之力',5626:'助战之御',5631:'调养绵绵',5632:'凝神护体',5640:'趋利避害',5523:'血溅四野',5637:'以力换血',5526:'斧意磅礴',5639:'激愤之意',5529:'狂暴之怒',5643:'灵犀一击',5532:'破军之气',5646:'法力屏障',5535:'捆仙之索',5641:'医圣加持',5538:'还魂甘沐',5642:'守护之殇',5541:'裂魂之咒',5654:'精通阵法',5544:'苍毒银箭',5657:'静神之意',5545:'破意凝神',5658:'清灵朗彻',5550:'神佑',5660:'威灵炼心',5555:'流铃八冲'};
 const skillName=k=>labels.get(k)||extra[k]||'名称待核';
 const paths={1:['疾风','统御'],2:['盾甲','狂战'],3:['炽烈','制衡'],4:['圣灵','灭魂'],20:['驭影','飞翎'],21:['通玄','天威']};
 const info={
  5610:'连击额外伤害提高 2%。',5520:'根据目标连击数追加效果，10 连击减速，50 连击再加易伤。',5640:'有 2% 几率完全闪避一次伤害。',5523:'快速攻击，使目标受到的治疗降低 15%。',
  5637:'减伤 8%，被暴击降低 1%，增加 1000 生命，造成的伤害也降低 8%。',5526:'范围攻击，沉默附近敌人并降低 35% 移速。',5639:'生命低于 50% 时，生命越低额外伤害越高，至多提高 5%。',5529:'狂暴时受到伤害提高 10%，造成伤害提高 15%。',
  5643:'攻击有 25% 几率附加 6% 伤害。',5532:'攻击时忽略少量护甲。',5646:'生命低于 30% 时获得魔法盾，至多抵消最大生命 4% 的伤害。',5535:'攻击目标，目标已受减速时有较高几率眩晕。',
  5641:'提高 2% 治疗效果。',5538:'解除自己和队友的控制效果。',5642:'受伤时有 25% 几率让攻击者伤害降低 4%，至多 3 层。',5541:'诅咒目标，每 2 秒造成生命值 2% 的伤害。',
  5654:'阵法类技能冷却缩短 5 秒。',5544:'射击目标，使其失明并减速。',5657:'生命高于 50% 时，生命越高额外伤害越高，最多 5%。',5545:'解除自身控制。',
  5658:'开启小型阵法时，额外获得 10% 防御和 5% 伤害加成。',5550:'清除自身控制和两个负面效果。',5660:'目标生命高于 50% 时，目标生命越高造成的伤害越高。',5555:'攻击目标并使其受到的伤害增加，最多叠加 3 层。',
  5521:'立即解除自身受到的控制。',5522:'沉默目标，使其无法施放技能。',5524:'重击目标，有机会造成眩晕。',5525:'为自己和队友减伤 3%。',
  5527:'快速靠近队友，使其受到的伤害降低 25%。',5528:'反射下一次攻击，反射技能造成原伤害的 40%。',5530:'重击目标，有机会令其减速 40% 并陷入混乱。',5531:'获得吸收最大生命值 8% 伤害的护盾，短时间免疫控制。',
  5533:'召唤火凤，喷射烈焰攻击周围敌人并使其混乱。',5534:'缠绕目标，限制其移动和跳跃。',5536:'减伤 4%，同时对攻击者反弹少量伤害。',5537:'击退附近的敌人。',
  5539:'召唤神灵，使保护范围内的队友减伤 5%。',5540:'为队友提供护盾，可吸收 2000 加最大生命值 8% 的伤害。',5542:'引爆目标身上的持续伤害，造成持续效果 100% 的伤害，最高为生命上限的 30%。',5543:'清除自身或队友受到的控制。',
  5546:'禁锢目标，限制其攻击，受到攻击后解除。',5547:'清除自身控制并向后撤退。',5548:'射击并击退当前目标。',5549:'布阵自动攻击，有机会给目标附加追魂风箭状态。',
  5551:'向前冲刺，轻微击飞并减速沿途敌人。',5554:'镇压目标，限制移动与跳跃。',5556:'击退选中的玩家并向后飞退。',5559:'攻击前方群体并降低其移动速度。',
  5601:'攻击时有 50% 概率忽略目标 4% 护甲（灭魂初级）。',5602:'增加法术攻击力 6 点。',5603:'暴击率提高 3%，暴击时额外造成 2% 伤害。',5604:'连续攻击同一目标可叠加伤害，额外伤害最高 6%。',5605:'狂战初级生命上限增加 2000，方向不同数值有别。',5607:'攻击时有 50% 概率附加易伤，使敌人受到更多伤害。',5608:'暴击时额外伤害增加 4%。',5609:'降低受到的破甲效果 3%，图鉴标注 3 层。',5611:'造成的伤害提高 3%，自身承受的伤害提高 4.5%。',5612:'生命值低于 35% 时，受到的伤害降低 4%。',5613:'受到的暴击伤害降低 8%。',5614:'受到的反弹伤害降低 2%。',5615:'攻击时吸取伤害值的 1% 作为生命。',5616:'物理攻击力提高 6 点。',5617:'受到的治疗效果增加 4%。',5618:'有 3% 的机会抵抗控制技能。',5619:'造成眩晕的概率提高 2%。',
  5620:'造成恐惧的概率提高 2%。',5621:'造成的伤害提高 3%，对玩家无效。',5622:'提升法术防御。剑侍为 12 点，其他职业或方向有差异。',5623:'提升物理防御。剑侍为 12 点，其他职业或方向有差异。',5624:'治疗时有 30% 概率附加持续恢复，每次恢复最大生命的 3%。',5625:'召出宠物后，造成的伤害提高 3%。',5626:'召出宠物后，伤害降低 4%。',5627:'生命低于 35% 时触发持续恢复。',5629:'治疗时有 2% 概率清除目标的负面效果。',
  5630:'每 100 秒强化下一次物理攻击，伤害提高 4%。',5631:'每 100 秒强化下一次治疗，效果提高 8%。',5632:'每 100 秒获得祝福，下次反弹伤害抵消 25%。',5633:'每 100 秒强化下一次法术攻击，伤害提高 4%。',5634:'每 100 秒获得治愈效果，受伤后持续恢复生命。',5635:'每 100 秒获得一层吸收伤害的护盾，至多 3 层。',5636:'自身生命值越高，额外伤害越高，至多 5%。',5638:'对同一目标每攻击 3 次，额外造成目标最大生命值 3% 的伤害。',
  5644:'每次攻击有 25% 概率降低目标暴击率 1%。',5645:'攻击时有 25% 概率使敌人伤害降低 2%，至多 3 层。',5647:'单体治疗满血目标时有 30% 概率附加护盾，吸收最大生命的 1% 伤害。',5648:'受攻击时对攻击者反伤。',5649:'单体治疗时有 2% 概率使目标伤害提高 1%。',5650:'攻击时有 4% 概率使敌人移速降低 20%。',5651:'提升控制抗性，受到控制或减速的持续时间缩短 3%。',5655:'每 300 秒获得一次机会，有 50% 概率闪避下一次致死伤害。',5656:'有 5% 概率额外触发当前等级的追魂风箭。',5659:'唤灵护盾的转换比例提高 10%。',5661:'摄魂伤害提高 15%。'
 };

 const rules={
  cap:50,batch:99,
  fruits:{fruit:{label:'低级灵蕴果',xp:1000},midFruit:{label:'中级灵蕴果',xp:2000},superFruit:{label:'高级灵蕴果',xp:4000},ultraFruit:{label:'超级灵蕴果',xp:8000}},
  names:{a:'三国币',7501:'竹简',7502:'精制竹简',7503:'香墨',7504:'精制香墨',7505:'神思果'}
 };
 // 0.0.4.13. One-based file column references include the first column (row ID).
 const rawTables={"mergeskillidrate":[[5607,1000,1000,250],[5613,1000,1000,250],[5614,1000,1000,250],[5615,1000,1000,250],[5617,1000,1000,250],[5621,1000,1000,250],[5644,1000,1000,250],[5645,1000,1000,250],[5647,1000,1000,250],[5648,1000,1000,250],[5650,1000,850,500],[5604,1000,850,500],[5605,1000,850,500],[5609,1000,850,500],[5611,1000,850,500],[5618,1000,850,500],[5622,1000,850,500],[5623,1000,850,500],[5624,1000,850,500],[5625,1000,850,500],[5626,1000,850,500],[5629,1000,850,500],[5630,1000,850,500],[5631,1000,850,500],[5632,1000,850,500],[5633,1000,850,500],[5634,1000,850,500],[5636,1000,850,500],[5649,1000,850,500],[5601,1000,700,800],[5602,1000,700,800],[5603,1000,700,800],[5608,1000,700,800],[5612,1000,700,800],[5616,1000,700,800],[5619,1000,700,800],[5620,1000,700,800],[5627,1000,700,800],[5635,1000,700,800],[5638,1000,700,800],[5651,1000,700,800],[5521,1000,700,800],[5522,1000,700,800],[5524,1000,700,800],[5525,1000,700,800],[5527,1000,700,800],[5528,1000,700,800],[5530,1000,700,800],[5531,1000,700,800],[5533,1000,700,800],[5534,1000,700,800],[5536,1000,700,800],[5537,1000,700,800],[5539,1000,700,800],[5540,1000,700,800],[5542,1000,700,800],[5543,1000,700,800],[5610,1000,1000,250],[5546,1000,700,800],[5547,1000,700,800],[5548,1000,700,800],[5549,1000,700,800],[5655,1000,700,800],[5656,1000,700,800],[5659,1000,700,800],[5661,1000,700,800],[5551,1000,700,800],[5554,1000,700,800],[5556,1000,700,800],[5559,1000,700,800]],"mergeskillnumrate":[[1,10000,0,0,0,7000,3000,0,0,0,0,0,0,0,0,0,1,1,7504,22,100,0],[2,10000,0,0,0,5000,5000,0,0,0,0,0,0,0,0,0,1,3,7504,22,100,0],[3,10000,0,0,0,4000,5000,1000,0,0,0,0,0,0,0,0,1,5,7504,22,100,0],[4,10000,0,0,0,2000,6000,1500,500,0,0,0,0,0,0,0,1,7,7504,22,100,0],[5,7000,3000,0,0,1000,6000,2000,1000,0,0,0,0,0,0,0,1,9,7504,22,100,0],[6,5500,4500,0,0,0,7000,2000,1000,0,0,0,0,0,0,0,1,11,7504,22,100,0],[7,4500,5500,0,0,0,6000,2000,1500,500,0,0,0,0,0,0,1,15,7504,22,100,0],[8,3500,6500,0,0,0,5000,2500,1500,1000,0,0,0,0,0,0,1,20,7504,22,100,0],[9,2500,7500,0,0,0,4500,2500,1500,1500,0,0,0,0,0,0,1,25,7504,22,100,0],[10,1000,7500,1500,0,0,2000,4500,1500,1500,500,0,0,0,0,0,1,0,7504,22,100,1],[11,500,9500,0,0,0,0,6000,1500,1500,1000,0,0,0,0,0,1,50,7504,25,100,1],[12,500,5500,4000,0,0,0,5500,1500,1500,1500,0,0,0,0,0,1,65,7504,28,100,1],[13,500,5000,4500,0,0,0,4500,2000,1500,1500,500,0,0,0,0,1,80,7504,59,100,1],[14,500,4500,5000,0,0,0,3500,2500,1500,1500,1000,0,0,0,0,1,100,7504,86,100,1],[15,500,3500,6000,0,0,0,3000,2500,1500,1500,1500,0,0,0,0,1,120,7504,99,100,0],[16,500,3000,6500,0,0,0,2500,2500,1500,1500,1500,500,0,0,0,1,150,7504,99,100,0],[17,500,2500,7000,0,0,0,0,4500,1500,1500,1500,1000,0,0,0,1,180,7504,99,100,0],[18,500,2000,7500,0,0,0,0,3500,2000,1500,1500,1500,0,0,0,1,210,7504,99,100,0],[19,500,1000,8500,0,0,0,0,3000,2500,1500,1500,1500,0,0,0,1,250,7504,99,100,0],[20,500,500,9000,0,0,0,0,3500,2500,1500,1000,1500,0,0,0,1,330,7504,99,100,0]],"talentskillpoint":[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10],[11,11]],"talentwashcost":[[1,50,570000,7505,1,800,1200,800,1200,800,1200,800,1200,800,1200,30],[2,50,30000,7505,2,880,1200,880,1200,880,1200,880,1200,880,1200,30]],"talentwashmodify":[[1,2,1500,5000,30000,30000,30000,30000,30000,300,1500],[2,5,1500,5000,30000,30000,30000,30000,30000,300,1500],[3,9,1500,5000,31000,31000,31000,31000,31000,300,1500],[4,16,1500,5000,32000,32000,32000,32000,32000,300,1500],[5,25,1500,5000,33000,33000,33000,33000,33000,300,1500],[6,38,1500,5000,37000,37000,37000,37000,37000,300,1500],[7,47,1500,5000,39000,39000,39000,39000,39000,300,1500],[8,56,1500,5000,41000,41000,41000,41000,41000,300,1500],[9,66,1500,5000,43000,43000,43000,43000,43000,300,1500],[10,78,1500,5000,45000,45000,45000,45000,45000,300,1500],[11,92,1500,5000,47000,47000,47000,47000,47000,300,1500],[12,107,1500,5000,49000,49000,49000,49000,49000,300,1500],[13,123,1500,5000,51000,51000,51000,51000,51000,300,1500],[14,142,1500,5000,53000,53000,53000,53000,53000,300,1500],[15,162,1500,5000,55000,55000,55000,55000,55000,300,1500],[16,185,1500,5000,57000,57000,57000,57000,57000,300,1500],[17,197,1500,5000,58000,58000,58000,58000,58000,300,1500],[18,209,1500,5000,59000,59000,59000,59000,59000,300,1500],[19,223,1500,5000,60000,60000,60000,60000,60000,300,1500],[20,236,1500,5000,61000,61000,61000,61000,61000,300,1500],[21,251,1500,5000,62000,62000,62000,62000,62000,300,1500],[22,266,1500,5000,63000,63000,63000,63000,63000,300,1500],[23,281,1500,5000,64000,64000,64000,64000,64000,300,1500],[24,298,1500,5000,65000,65000,65000,65000,65000,300,1500],[25,315,1500,5000,66000,66000,66000,66000,66000,300,1500],[26,332,1500,5000,67000,67000,67000,67000,67000,300,1500],[27,351,1500,5000,68000,68000,68000,68000,68000,300,1500],[28,370,1500,5000,69000,69000,69000,69000,69000,300,1500],[29,390,1500,5000,70000,70000,70000,70000,70000,300,1500],[30,410,1500,5000,71000,71000,71000,71000,71000,300,1500],[31,432,1500,5000,72000,72000,72000,72000,72000,300,1500],[32,454,1500,5000,73000,73000,73000,73000,73000,300,1500],[33,477,1500,5000,74000,74000,74000,74000,74000,300,1500],[34,500,1500,5000,75000,75000,75000,75000,75000,300,1500],[35,525,1500,5000,76000,76000,76000,76000,76000,300,1500],[36,551,1500,5000,77000,77000,77000,77000,77000,300,1500],[37,577,1500,5000,78000,78000,78000,78000,78000,300,1500],[38,604,1500,5000,79000,79000,79000,79000,79000,300,1500],[39,633,1500,5000,80000,80000,80000,80000,80000,300,1500],[40,662,1500,5000,81000,81000,81000,81000,81000,300,1500],[41,692,1500,5000,82000,82000,82000,82000,82000,300,1500],[42,723,1500,5000,83000,83000,83000,83000,83000,300,1500],[43,755,1500,5000,84000,84000,84000,84000,84000,300,1500],[44,788,1500,5000,85000,85000,85000,85000,85000,300,1500],[45,822,1500,5000,86000,86000,86000,86000,86000,300,1500],[46,858,1500,5000,87000,87000,87000,87000,87000,300,1500],[47,894,1500,5000,88000,88000,88000,88000,88000,300,1500],[48,931,1500,5000,89000,89000,89000,89000,89000,300,1500],[49,970,1500,5000,90000,90000,90000,90000,90000,300,1500],[50,1010,1500,5000,91000,91000,91000,91000,91000,300,1500],[51,1051,1500,5000,92000,92000,92000,92000,92000,300,1500],[52,1093,1500,5000,93000,93000,93000,93000,93000,300,1500],[53,1136,1500,5000,94000,94000,94000,94000,94000,300,1500],[54,1180,1500,5000,95000,95000,95000,95000,95000,300,1500],[55,1226,1500,5000,96000,96000,96000,96000,96000,300,1500],[56,1273,1500,5000,97000,97000,97000,97000,97000,300,1500],[57,1321,1500,5000,98000,98000,98000,98000,98000,300,1500],[58,1346,1500,5000,98100,98100,98100,98100,98100,300,1500],[59,1371,1500,5000,98200,98200,98200,98200,98200,300,1500],[60,1396,1500,5000,98300,98300,98300,98300,98300,300,1500],[61,1421,1500,5000,98400,98400,98400,98400,98400,300,1500],[62,1446,1500,5000,98500,98500,98500,98500,98500,300,1500],[63,1471,1500,5000,98600,98600,98600,98600,98600,300,1500],[64,1496,1500,5000,98700,98700,98700,98700,98700,300,1500],[65,1521,1500,5000,98800,98800,98800,98800,98800,300,1500],[66,1546,1500,5000,98900,98900,98900,98900,98900,300,1500],[67,1571,1500,5000,99000,99000,99000,99000,99000,300,1500],[68,1596,1500,5000,99100,99100,99100,99100,99100,300,1500],[69,1621,1500,5000,99200,99200,99200,99200,99200,300,1500],[70,1646,1500,5000,99300,99300,99300,99300,99300,300,1500],[71,1671,1500,5000,99400,99400,99400,99400,99400,300,1500],[72,1696,1500,5000,99500,99500,99500,99500,99500,300,1500],[73,1721,1500,5000,99600,99600,99600,99600,99600,300,1500],[74,1746,1500,5000,99700,99700,99700,99700,99700,300,1500],[75,1771,1500,5000,99800,99800,99800,99800,99800,300,1500],[76,1796,1500,5000,99900,99900,99900,99900,99900,300,1500],[77,1821,1500,5000,100000,100000,100000,100000,100000,300,1500]]};
 const skillFields=new Map(rawTables.mergeskillidrate.map(([k,...v])=>[String(k),v]));
 let protect=false,advanced=false;
 const fusionRow=c=>rawTables.mergeskillnumrate.find(r=>r[0]===c.skills.length);
 const feeFor=c=>{const t=fusionRow(c);return t?.[21]===1&&t[18]===7504?t[19]:0};
 const washRow=()=>rawTables.talentwashcost.find(r=>r[0]===(advanced?2:1));
 const washBill=()=>{const r=washRow();return [['a',r[2]],[String(r[3]),r[4]]]};
 const chargeList=p=>p.train&&sub==='insight'?washBill():p.train&&sub==='fusion'?[['7504',feeFor(current()||{skills:[]})]]:p.cost;
 const valuesFor=c=>hasValues(c)?[c.gift,...c.values]:[null,null,null,null,null];
 function cleanPrevious(s){
  const p=s.practice;
  if(!p||p.rulesVersion===54)return;
  for(const list of Object.values(p.copies||{}))for(const c of list){
   const old={};
   for(const k of ['active','insight','inspired','pending',...(!c.verified?['gift','values','manual','recorded','score','pct','left']:[])]){
    if(k in c){old[k]=c[k];delete c[k]}
   }
   c.active=[];if(Object.keys(old).length)c.legacy53=old;
   if(c.xp&&!c.verified)c.priorXP=c.xp;
  }
  if(p.last){p.previousResult=p.last;delete p.last}
  p.rulesVersion=54
 }
 // Only numeric data are read from the client tables. Book values persist to two decimals.
 const attributeNames=['天赋','物伤','法伤','物防','法防'];
 const qualityBounds=(id,i)=>{
  const b=books.get(id),p=85+i*3;
  const [cap,lo,hi]=b.slice(p,p+3).map(v=>Number(v)/100);
  if(![cap,lo,hi].every(valid)||!lo||lo>hi||hi>cap)throw Error('本册资质范围有误，未扣料。');
  return {cap,lo,hi}
 };
 const maxQ=()=>qualityBounds(bookId,0).cap/100;
 const fixedQ=v=>(v/100).toFixed(2);
 const hasValues=c=>c&&c.values?.length===4&&[c.gift,...c.values].every(v=>Number.isFinite(+v)&&+v>0&&+v<=10);
 function initializeCopy(id,c){
  if(hasValues(c)){c.recorded=true;return}
  const initial=attributeNames.map((_,i)=>{
   const {lo,hi}=qualityBounds(id,i);
   return fixedQ(lo+randomBelow(hi-lo+1))
  });
  c.gift=initial[0];c.values=initial.slice(1);c.recorded=true;c.initialized=true
 }
 // Preserve all prior measurements. Fill previously absent values once per copy only.
 function initializeShelf(s){
  for(const [id,list] of Object.entries(s.practice?.copies||{})){
   if(books.has(id))for(const c of list)initializeCopy(id,c)
  }
  if(s.practice)s.practice.automatic=59
 }
 function upgradeShelf(){
  if(!state.practice||unreadable)return;
  if(Object.entries(state.practice.copies||{}).some(([id,list])=>books.has(id)&&list.some(c=>!hasValues(c)||!c.recorded))){
   const s=working();initializeShelf(s);commit(s)
  }
 }
 function invalidate(c){
  if(c.verified&&valid(c.manual)&&valid(c.left)&&c.manual>=c.left)c.spent=c.manual-c.left;
  delete c.verified;delete c.score;delete c.pct;delete c.manual;delete c.left
 }
 // Derived from displayed levels, values and points. Round the complete subtotal once.
 const rawGrowth=(lv,q)=>lv*(q/17+Math.pow(q,1.3)/100);
 // Inferred from panel readings. L40 9.05 = 50 and L50 3.42 = 22 rule out the earlier fit.
 const giftPoints=(lv,q)=>Math.floor(lv*(q/8+Math.pow(q,1.4)/180));
 function growth(lv,q){
  return q>0&&q<=10?rawGrowth(lv,q).toFixed(2)+'%':'待核'
 }
 function scoreParts(c,lv){
  if(!hasValues(c)||!c.skills?.length||!c.skills.every(k=>skillFields.has(k)))return null;
  const points=giftPoints(lv,+c.gift);
  const skill=c.skills.reduce((s,k)=>s+skillFields.get(k)[2],0);
  const effects=c.values.reduce((s,q)=>s+rawGrowth(lv,+q),0);
  const rest=Math.floor(25*(effects+points));
  return {points,skill,effects,rest,total:skill+rest}
 }
 function panelValues(c,lv){
  const parts=scoreParts(c,lv);
  if(c?.verified&&valid(c.score)&&valid(c.manual))return {score:c.score,points:(c.left==null?'—':ranksFor(c,lv).left)+'/'+c.manual};
  if(!parts)return {score:'—',points:'—'};
  return {score:parts.total,points:ranksFor(c,lv).left+'/'+parts.points}
 }
 function scoreCheck(c,lv){
  const p=scoreParts(c,lv);
  if(!p)return '';
  return `<details class="ta-proof"><summary>评分 ${panelValues(c,lv).score} · 评分明细</summary>
   <p>${c.skills.length} 项技能 ${p.skill} 分，天赋点和四项增益 ${p.rest} 分。${c.verified?'保留旧记录，按当前公式计算为 '+p.total+' 分。':''}</p>
   <p>技能分取自技能表。${c.skills.map(k=>skillName(k)+' '+skillFields.get(k)[2]).join('　')}。</p>
   <p>以下计算由实录反推。天赋点总数为 等级 × (天赋 ÷ 8 ＋ 天赋¹·⁴ ÷ 180)，向下取整。每项增益为 等级 × (资质 ÷ 17 ＋ 资质¹·³ ÷ 100)%。天赋点仍有其他公式符合已核对的读数，部分门槛可能相差 1 点。</p>
   <p>按未舍入值相加，四项合计 ${p.effects.toFixed(6)}%，加 ${p.points} 点后乘以 25，向下取整得 ${p.rest} 分。</p></details>`
 }
 // C2–5 and C6–16 each contain a complete distribution. Column roles are inferred.
 let merge=null,mergeReceipt=null,picker=null,floating=null;
 const observedLimit=c=>({3:1,4:1,6:1,7:1,8:1,11:1,12:2})[c.skills.length];
 const carries=(c,d)=>qty(c.insight)+Math.floor(Math.max(0,qty(d.insight)-qty(c.insight))*9/10);
 const noNetLoss=(n,guard)=>n===10||guard;
 const riskText=(c,guard)=>{
  const n=c.skills.length;
  if(noNetLoss(n,guard))return '当前融合不会减少总技能个数';
  const max=observedLimit(c)??fusionRow(c)?.slice(1,5).findLastIndex(w=>w>0);
  return max>0?'最多丢失 '+max+' 个技能':'共有技能必定保留'
 };
 function weightBins(table,start,end){
  const bins=table?.slice(start,end);
  if(!bins||bins.length!==end-start||!bins.every(valid)||bins.reduce((a,b)=>a+b,0)!==10000)throw Error('技能权重不完整，未扣料。');
  return bins.map((w,i)=>[i,w])
 }
 function fusionPlan(c,d,guard){
  const n=c.skills.length;
  for(const b of [c,d])if(!fusionRow(b)||new Set(b.skills).size!==b.skills.length||b.skills.some(k=>!skillFields.has(k)))throw Error('技能数据不完整，未扣料。');
  if(guard&&!feeFor(c))throw Error('本册不能保护融合。');
  const common=c.skills.filter(k=>d.skills.includes(k)),old=c.skills.filter(k=>!common.includes(k)),incoming=d.skills.filter(k=>!common.includes(k));
  const drop=weightBins(fusionRow(c),1,5),join=weightBins(fusionRow(d),5,16);
  return {n,common,old,incoming,drop,join,guard}
 }
 function resolveBins(p,x,y){
  const canAdd=Math.min(y,p.incoming.length);
  const loss=Math.min(x,p.old.length,p.n-1+canAdd,noNetLoss(p.n,p.guard)?canAdd:p.n);
  const gain=Math.min(canAdd,rawTables.mergeskillnumrate.length-p.n+loss);
  return {loss,gain}
 }
 function chooseSkills(list,n,col){
  const pool=list.map(k=>[k,skillFields.get(k)[col]]),picked=new Set();
  while(picked.size<n){
   const k=draw(pool);
   picked.add(k);pool.splice(pool.findIndex(([v])=>v===k),1)
  }
  return list.filter(k=>picked.has(k))
 }
 function rollFusion(c,d,guard){
  const p=fusionPlan(c,d,guard);
  const {loss,gain}=resolveBins(p,draw(p.drop),draw(p.join));
  const lost=chooseSkills(p.old,loss,0),added=chooseSkills(p.incoming,gain,1);
  const skills=p.common.concat(p.old.filter(k=>!lost.includes(k)),added);
  if(!fusionRow({skills})||new Set(skills).size!==skills.length)throw Error('结算数量有误，未扣料。');
  return {skills,lost,added,common:p.common}
 }
 // This is a distribution for the two chosen books, not an extra chance roll.
 // Observed at +2/-0, +2/-1 (10:25, 7484740864393235724) and +3/-1.
 // Count actual new icons after resolving shared skills and caps. No extra roll.
 const luckyFusion=gain=>gain>=2;
 function outcomes(p){
  const totals={up:0,same:0,down:0,two:0,unchanged:0,swap:0,rows:[]};
  for(const [x,a] of p.drop)for(const [y,b] of p.join)if(a&&b){
   const {loss,gain}=resolveBins(p,x,y);
   totals[gain>loss?'up':gain===loss?'same':'down']+=a*b;
   if(luckyFusion(gain))totals.two+=a*b;
   if(gain===loss)totals[gain?'swap':'unchanged']+=a*b;
   const row=totals.rows.find(r=>r.gain===gain&&r.loss===loss);
   if(row)row.mass+=a*b;else totals.rows.push({gain,loss,mass:a*b})
  }
  return totals
 }
 function ratePanel(c,pair){
  const t=fusionRow(c);
  if(!t)return '<p>该技能数量无对应记录。</p>';
  const nums=arr=>arr.map(x=>x/100+'%').join(' / ');
  let detail='';
  if(pair)try{
   const p=fusionPlan(c,pair[1],protect),o=outcomes(p);
   const percent=n=>Number((n/1000000).toFixed(6))+'%';
   detail=`<p>材料 ${pair[1].skills.length} 技能，共有 ${p.common.length} 个。材料档的非零权重为 ${p.join.filter(([,v])=>v).map(([i,w])=>i+' 项 '+w/100+'%').join('、')}。</p>
    <p>按本页抽取方式，总数增加 ${percent(o.up)}、不变 ${percent(o.same)}、减少 ${percent(o.down)}。新融入至少两项的概率为 ${percent(o.two)}，其中可能同时丢失技能。</p>
    <p>总数不变包括技能替换 ${percent(o.swap)} 和没有任何增减 ${percent(o.unchanged)}。</p>
    <details><summary>查看本次搭配的各项结果</summary>
     <table><thead><tr><th>新融入</th><th>丢失</th><th>融合后</th><th>本页计算</th></tr></thead>
     <tbody>${o.rows.sort((a,b)=>a.loss-b.loss||a.gain-b.gain).map(r=>`<tr><td>${r.gain}</td><td>${r.loss}</td><td>${p.n+r.gain-r.loss}</td><td>${percent(r.mass)}</td></tr>`).join('')}</tbody></table>
     <p>同一技能只保留一份。两册共有技能不参与丢失或新增抽取。保护和数量上限会把部分结果合并到同一行。</p>
     <p>未重复的材料技能按编号表第 3 列加权抽取，不重复选取。${p.incoming.map(k=>skillName(k)+' '+skillFields.get(k)[1]).join('、')||'本册没有可新融入的技能'}。这些数字是相对权重。</p>
    </details>`
  }catch(e){detail=`<p>${esc(e.message)}</p>`}
  return `<details class="ta-rates ta-proof"><summary>融合规则与概率 · ${t[0]} 技能</summary>
   <p>下方是客户端权重和本页的计算结果。未查到正式服对完整抽取流程的说明。</p>
   <p>主册 ${t[0]} 技能，第 2～5 列原值 ${t.slice(1,5).join(' / ')}。本页用于抽取丢失 0、1、2、3 项，权重依次为 ${nums(t.slice(1,5))}。</p>${[3,4].includes(t[0])?'<p>录像提示最多丢失 1 个，但当前表中这档丢失 1 个的权重为 0。结算采用表中数值。</p>':''}${detail}
   <p>本页按主册技能数取第 2～5 列，按材料原技能数取第 6～16 列。两组分别抽取，共同技能保留。保护融合或主册有 10 项时限制总数下降，最多保留 20 项。<br>本页按实际新融入至少两项显示幸运融合，包括进二丢一和进三丢一，不额外抽奖。进二丢二等情况仍待核实。原表没有列名，取行、两组是否独立和幸运判定未获服务端证实。以上组合概率仅适用于本页。</p>
   <details><summary>查看 1～20 技能各档原值</summary>
    <table><thead><tr><th>技能数</th><th>第2列</th><th>第3列</th><th>第4列</th></tr></thead>
     <tbody>${rawTables.mergeskillnumrate.map(row=>'<tr'+(row===t?' class="ta-onrate"':'')+'><td>'+row[0]+'</td>'+row.slice(1,4).map(v=>'<td>'+v/100+'%</td>').join('')+'</tr>').join('')}</tbody></table>
    <p>第 5 列全为 0。11 技能档为 500 / 9500 / 0 / 0，录像中未保护最多丢 1 个。材料融入和主册丢失可以同时发生。</p>
    <p>主册第 6～16 列　${nums(t.slice(5,16))}</p>
    <p>主册第 17～22 列　${t.slice(16).join(' · ')}</p>
   </details></details>`
 }
 function mergeView(c,pair){
  const [id,d]=pair,p=fusionPlan(c,d,protect);
  const bound=c.bound||d.bound||books.get(bookId)[4]==='2'||books.get(id)[4]==='2';
  return `<dialog class="ta-fuse-confirm" aria-label="确认技能融合">
   <div><b>${esc(title(id))} 第 ${d.uid} 册</b>将在融合后消失，是否继续？
   <small>${p.common.length?'必定保留　'+p.common.map(skillName).join('、'):'两本奥义无共有技能。'}<br>${riskText(c,protect)}。${protect?'消耗精制香墨 × '+feeFor(c)+'。':''}</small>
   ${bound?'<small>含绑定奥义，融合后主奥义不可交易。</small>':''}
   ${usesRanks(c)?'<small>技能有增减时，主册已用天赋点将全部返还，需要重新加点。</small>':''}</div>
   <footer>${act('confirmmerge','确定')}<button type="button" data-do="abortmerge" autofocus>取消</button></footer></dialog>`
 }
 function mergeResult(c,r){
  if(!r.added.length&&!r.lost.length)return `<dialog class="ta-fuse-confirm ta-unchanged" aria-label="融合结果"><div>本次融合没有技能融入，同时也没有技能丢失！</div><footer>${act('donemerge','确定')}</footer></dialog>`;
  const lucky=luckyFusion(r.added.length);
  const row=(label,keys,cls)=>`<section class="${cls}"><b>${label}</b><div aria-label="${label} ${keys.length} 个">${keys.map(k=>skillButton(k,cls==='ta-lost'?'已丢失':'新融入')).join('')}</div></section>`;
  return `<dialog class="ta-fused" aria-label="融合成功，${r.before} → ${c.skills.length} 技能${lucky?'，幸运融合':''}">
   <h3>融合成功</h3>
   ${row('新融入技能',r.added,'ta-gained')}${row('丢失技能',r.lost,'ta-lost')}
   ${lucky?'<strong class="ta-flash" aria-hidden="true">幸运融合</strong>':''}
   <footer><button type="button" data-do="donemerge" autofocus>确定</button></footer></dialog>`
 }
 function mergeAction(op){
  const c=current(),pair=candidates().find(([,v])=>v.uid===material);
  if(!training()||sub!=='fusion'||!pair||!c||c.pending||stockOpen||generator||mergeReceipt)return;
  const [id,d]=pair,cost=protect?feeFor(c):0;
  if(protect&&(!cost||qty(state.costs['7504'])<cost))throw Error('精制香墨不足。');
  const key=JSON.stringify([bookId,copyID,id,material,protect,raw]);
  if(op==='fuse'){fusionPlan(c,d,protect);merge={key};ui.scrollTop=0;return}
  if(op!=='confirmmerge'||!merge||merge.key!==key){merge=null;return}
  merge=null;
  const s=working(),main=copies(bookId,s).find(v=>v.uid===copyID);
  if(!main||main.uid===d.uid||!qty(s.owned[bookId])||!qty(s.owned[id])||copies(id,s).filter(v=>v.uid===material).length!==1)throw Error('请重新选择材料。');
  if(cost)debit(s,[['7504',cost]]);
  const {added,lost,common,skills}=rollFusion(c,d,protect);
  const priorScore=panelValues(c,stats(c.xp).lv).score;
  s.owned[id]--;s.practice.copies[id]=copies(id,s).filter(v=>v.uid!==material);
  main.skills=skills;main.xp=Math.max(main.xp,d.xp);main.fused=true;
  main.bound=!!(main.bound||d.bound||books.get(bookId)[4]==='2'||books.get(id)[4]==='2');
  main.insight=carries(c,d);
  if(d.inspired||d.insight||d.washSource)main.inherited={id,uid:d.uid,values:valuesFor(d),insight:qty(d.insight),source:d.washSource};
  main.lastMerge={id,uid:d.uid,added,lost,common,before:c.skills.length,priorScore,cost,automatic:true};
  // An observed 4+4 fusion refunds 10/10 even without lost skills.
  // Keep ranks if the skill set hasn't changed.
  if((added.length||lost.length)&&usesRanks(main)){
   clearRanks(main);main.lastMerge.refunded=true
  }
  if(added.length||lost.length||stats(main.xp).lv!==stats(c.xp).lv)invalidate(main);
  main.lastMerge.afterScore=panelValues(main,stats(main.xp).lv).score;
  s.practice.last=title(bookId)+' 第 '+main.uid+' 册 · 融入 '+(added.map(skillName).join('、')||'无')+' · 丢失 '+(lost.map(skillName).join('、')||'无')+'。消耗 '+title(id)+' 第 '+d.uid+' 册'+(cost?'，精制香墨 × '+cost:'');
  remember(s,bookId,main);
  mergeReceipt={...main.lastMerge,donor:d};material='';protect=false;focusSkill='';ui.scrollTop=0
 }
 // Range is stated in res/txt/tipprompt.txt, item 2, in both the base and update packages.
 const washRange={min:-1200,max:1500};
 const washTier=n=>rawTables.talentwashmodify.findLast(r=>n>=r[1]);
 function intervalRoll(lo,hi){
  if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||hi<lo)throw Error('感悟区间有误，未扣料。');
  return lo+randomBelow(hi-lo+1)
 }
 function rollWash(id,c,row){
  if(!hasValues(c))throw Error('本册的五项资质还未载入。');
  const next=qty(c.insight)+1,tier=washTier(next);
  if(!valid(next))throw Error('进度超出范围，未扣料。');
  // In 70 recorded ordinary washes, all 14 deltas above +.08 occurred in
  // five all-positive rolls. Both gates are shared, not redrawn five times.
  // The sequence and interpretation of C3/C4 are still inferred.
  const adjust=!!(tier&&randomBelow(10000)<tier[2]&&randomBelow(10000)<tier[3]);
  const changes=valuesFor(c).map((v,i)=>{
   const {cap,lo}=qualityBounds(id,i),base=Math.round(+v*100);
   const floor=Math.min(base,lo,200);
   const corrected=adjust&&base*100<tier[4+i];
   const delta=corrected?intervalRoll(tier[9],tier[10]):intervalRoll(-row[6+i*2],row[5+i*2]);
   if(delta<washRange.min||delta>washRange.max)throw Error('感悟超出允许范围，已取消。');
   const value=Math.min(cap,Math.max(floor,Math.floor((base*100+delta+50)/100)));
   return fixedQ(value)
  });
  return {next,changes}
 }
 const leftTime=c=>c?.pending&&valid(c.expires)?Math.max(0,Math.ceil((c.expires-Date.now())/1000)):null;
 const clearWash=c=>{delete c.pending;delete c.advanced;delete c.expires};
 let washTimer=null;
 function stopCountdown(){
  if(washTimer!==null){clearInterval(washTimer);washTimer=null}
 }
 function expireWashes(){
  const all=Object.values(state.practice?.copies||{}).flat();
  if(!all.some(c=>leftTime(c)===0))return false;
  const s=working();
  let selected=false;
  for(const [id,list] of Object.entries(s.practice.copies))for(const c of list){
   if(leftTime(c)!==0)continue;
   clearWash(c);
   c.lastWash='expired';
   selected=selected||c.uid===copyID;
   if(books.has(id))s.practice.last=title(id)+' 第 '+c.uid+' 册 · 感悟超时，已保留原属性。'
  }
  commit(s);if(selected)status='感悟已超时，原属性不变。';
  return selected
 }
 function countdown(){
  stopCountdown();
  if(typeof setInterval!=='function'||!ui.open||!Object.values(state.practice?.copies||{}).some(a=>a.some(c=>leftTime(c)!==null)))return;
  washTimer=setInterval(()=>{
   if(!ui.open){stopCountdown();return}
   try{
    if(expireWashes()){render();return}
    const clock=ui.querySelector('[data-timer]');
    if(clock)clock.textContent=String(leftTime(current())??'');
    if(!Object.values(state.practice?.copies||{}).some(a=>a.some(c=>leftTime(c)!==null)))stopCountdown()
   }catch(e){stopCountdown();status=e.message;render(false)}
  },500)
 }
 function resolveWash(op){
  if(!training()||sub!=='insight'||stockOpen||generator||!current())return;
  const s=working(),c=copies(bookId,s).find(v=>v.uid===copyID);
  if(!c)return;
  if(op==='inspire'){
   if(c.pending)return;
   const row=washRow(),cost=washBill();
   debit(s,cost);
   const r=rollWash(bookId,c,row);
   c.washRecord={advanced,from:valuesFor(c),to:r.changes};
   c.pending=r.changes;c.advanced=advanced;c.insight=r.next;
   c.expires=Date.now()+row[15]*1000;
   c.lastWash='pending';
   s.practice.last=title(bookId)+' 第 '+c.uid+' 册 · 已扣除 '+bill(cost)+'，等待保留或放弃。'
  }else if(op==='keep'||op==='drop'){
   if(!c.pending)return;
   const timedOut=leftTime(c)===0;
   if(op==='keep'&&!timedOut){
    if(c.pending.length!==5||!c.pending.every((v,i)=>Number.isFinite(+v)&&+v>0&&+v<=qualityBounds(bookId,i).cap/100))throw Error('感悟结果异常，请选择放弃。');
    invalidate(c);c.gift=c.pending[0];c.values=c.pending.slice(1);c.inspired=true;c.recorded=true;
    status='已保留，当前评分 '+panelValues(c,stats(c.xp).lv).score+'。'
   }else status=timedOut?'感悟超时，原属性不变。':'已放弃，原属性不变。';
   c.lastWash=timedOut?'expired':op;
   clearWash(c);
   s.practice.last=title(bookId)+' 第 '+c.uid+' 册 · '+status
  }else return;
  remember(s,bookId,c)
 }
 function washText(r){
  return '第 2 列 '+r[1]+'　·　第 3、4 列 '+r.slice(2,4).join(' / ')+'　·　第 5～9 列 '+r.slice(4,9).join(' / ')+'　·　第 10、11 列 '+r.slice(9).join(' / ')
 }
 function washFields(c){
  const r=washRow(),count=qty(c.insight),tier=washTier(count+1);
  const mark={pending:'待选择',keep:'已保留',drop:'已放弃',expired:'超时放弃'}[c.lastWash];
  const last=c.washRecord;
  return `<details class="ta-proof"><summary>感悟范围与材料</summary>
   <p>客户端说明给出的单项变化为 −0.12 至 +0.15，当前书册单项最高 ${maxQ().toFixed(2)}。${advanced?'高级':'普通'}感悟消耗 ${bill(washBill())}。</p>
   ${last&&mark?`<p>上次${last.advanced?'高级':'普通'}感悟 · ${mark}<br>${attributeNames.map((name,i)=>name+' '+esc(last.from[i])+' → '+esc(last.to[i])).join('　')}</p>`:''}
   <details><summary>修正表与本页算法</summary>
   <p>费用表里五组数值均为 ${r[5]} / ${r[6]}。本页以万分之一为单位，在 −${r[6]} 到 +${r[5]} 间随机取整数，最后四舍五入到两位小数。</p>
   <p>本册累计感悟值 ${count}，下一次${tier?'取第 '+tier[0]+' 档':'未达首档'}。每次加 1，按第 2 列查档。第 3、4 列各按万分权重整次判定一次。两次都通过时，低于第 5～9 列相应值的项目一起改用第 10～11 列区间，每项涨幅分别抽取。</p>
   <p>70 次普通感悟实录中，超过 +0.08 的 14 个数值都出现在 5 次五项同升的结果里。本页据此推断整次修正。触发概率、次数门槛、计数单位、下限和取整方式仍待核实。</p>
   <label>查看修正表 <select id="ta-wash">${rawTables.talentwashmodify.map(row=>opt(row[0],'第 '+row[0]+' 档',row[0]===(tier?.[0]||1))).join('')}</select></label>
   <p id="ta-factors">${washText(tier||rawTables.talentwashmodify[0])}</p></details></details>`
 }
 function previousMerge(c){
  const r=c?.lastMerge;
  if(!r?.automatic||!Array.isArray(r.added)||!Array.isArray(r.lost)||!books.has(r.id))return '';
  const before=qty(r.before),after=before+r.added.length-r.lost.length;
  return `<details class="ta-rates ta-proof"><summary>上次融合 · ${before} → ${after} 技能${luckyFusion(r.added.length)?' · 幸运融合':''}</summary>
   <p>消耗 ${esc(title(r.id))} 第 ${esc(r.uid)} 册${r.cost?'、精制香墨 × '+qty(r.cost):''}</p>
   <p>融入　${r.added.map(skillName).join('、')||'无'}<br>丢失　${r.lost.map(skillName).join('、')||'无'}<br>共同保留　${(r.common||[]).map(skillName).join('、')||'无'}</p>
   ${r.refunded?'<p>主册已用天赋点已全部返还，可在转职技能中重新加点。</p>':''}
   ${valid(r.afterScore)&&valid(r.priorScore)?`<p>评分 ${r.priorScore} → ${r.afterScore}</p>`:''}
   ${button('replaymerge','回看结果')}</details>`
 }
 function secondary(){
  const c=current();
  if(!c&&sub==='fusion'){
   const ready=candidates(true).length>0;
   return '<div class="ta-center ta-pick-start"><p>'+(ready?'选择主奥义后，再放入材料奥义。':'暂无可选主册。可先生成奥义，或在学习页为未分册的书修炼。')+'</p>'+
    (ready?act('choose','选择主奥义'):button('tab-learn','前往学习'))+button('generate','自定义生成奥义')+button('manage','录入库存')+'</div>'
  }
  if(!c)return '<div class="ta-center"><p>请先选择持有的单册，或自定义生成奥义。</p>'+button('generate','自定义生成奥义')+'</div>';
  if(sub==='insight'){
   if(c.pending)advanced=!!c.advanced;
   const pending=c.pending,fee=washBill(),short=fee.some(([id,v])=>qty(state.costs[id])<v);
   const seconds=leftTime(c),lv=stats(c.xp).lv,base=panelValues(c,lv);
   const next=pending&&panelValues({...c,gift:pending[0],values:pending.slice(1),verified:false},lv);
   return `<div class="ta-wash">
    <div class="ta-guide">感悟后可选择<b>保留</b>或<b>放弃</b>。放弃仍会消耗材料。每项变化为 −0.12 至 +0.15，单项最高 ${maxQ().toFixed(2)}。</div>
    ${compare55(c)}
    <div class="ta-wash-pay">${button(advanced?'normal':'advanced',(advanced?'☑':'☐')+' 高级感悟',advanced,!!pending)}
      <span>${pending?'已扣除':'消耗'} ${bill(fee)}</span>${act('inspire','感悟',!!pending||short)}</div>
    <div class="ta-center ta-wash-choose">${act('keep','保留',!pending)}${act('drop','放弃',!pending)}${seconds!==null?`<span class="gain">放弃倒计时 <b data-timer>${seconds}</b></span>`:''}</div>
    <div class="ta-mini"><span>评分 ${base.score}${pending?' → '+next.score:''}</span><span>天赋点 ${base.points}${pending?' → '+next.points:''}</span></div>
    ${pending?'':`<div class="ta-wash-stock"><small class="${short?'ta-lack':''}">${short?'材料不足　':''}持有 ${fmt(qty(state.costs.a))} 三国币 · 神思果 ${fmt(qty(state.costs['7505']))} 颗</small>${button('manage','库存')}</div>`}
    ${washFields(c)}</div>`
  }
  if(mergeReceipt){
   const r=mergeReceipt,backdrop=r.review?candidates().find(([,v])=>v.uid===material):(r.added.length||r.lost.length)?[r.id,r.donor]:null;
   return match55(c,backdrop)+mergeResult(c,r)
  }
  if(c.pending)return '<div class="ta-center">请先处理本册的感悟结果。'+button('tab-insight','返回感悟')+button('choose','选择其他主册')+'</div>';
  return match55(c,candidates().find(([,v])=>v.uid===material))
 }
 let xpTable,amount=1,fruit='fruit',receipt=null,stockOpen=false,copyID='',direction=null,goal=0,focusSkill='',material='',sub='learn';
 const cap=()=>rules.cap,training=()=>view==='train',title=id=>'《'+books.get(id)[1]+'》';
 const dateKey=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')};
 const used=()=>state.practice?.day===dateKey()?qty(state.practice.used):0;
 const costName=id=>rules.fruits[id]?.label||rules.names[id]||'材料 #'+id;
 const bill=list=>list.map(([id,n])=>costName(id)+' × '+fmt(n)).join('、')||'无';
 const copies=(id,s=state)=>s.practice?.copies?.[id]||[];
 const current=()=>copies(bookId).find(x=>x.uid===copyID);
 const loose=(id,s=state)=>Math.max(0,qty(s.owned[id])-copies(id,s).length);
 const wearing=(id,uid,s=state)=>s.equipped===id&&(s.practice?.worn||'')===(uid||'');
 const equippedCopy=()=>copies(state.equipped).find(c=>c.uid===state.practice?.worn);
 const progress=()=>qty(current()?.xp);
 function available(){
  const movable=copies(bookId).filter(c=>!c.pending&&!wearing(bookId,c.uid)&&(c.uid===copyID||(!c.xp&&!c.active?.length&&!c.inspired&&!c.fused&&!c.insight&&(!c.recorded||c.initialized))));
  movable.sort((a,b)=>Number(b.uid===copyID)-Number(a.uid===copyID));
  const spare=Math.max(0,loose(bookId)-Number(wearing(bookId,'')));
  return {movable,spare,count:movable.length+spare}
 }
 function stats(xp){
  let lv=1;
  while(lv<cap()&&xp>=xpTable[lv-1])lv++;
  const base=xpTable[lv-2]||0,end=xpTable[lv-1];
  return {lv,base,end,full:lv===cap(),percent:lv===cap()?100:(xp-base)*100/(end-base)}
 }
 function randomBelow(n){
  const range=4294967296-4294967296%n,a=new Uint32Array(1);
  do{crypto.getRandomValues(a)}while(a[0]>=range);
  return a[0]%n
 }
 function draw(list){
  const sum=list.reduce((v,x)=>v+x[1],0);
  if(!sum||!valid(sum)||sum>4294967296)throw Error('权重错误，已取消。');
  let v=randomBelow(sum);return list.find(([,w])=>(v-=w)<0)[0]
 }
 function freshSkills(id){
  const b=books.get(id),a=pool(b),result=fixed(b);
  for(let i=0;i<Number(b[24])&&a.length;i++){
   const k=draw(a);a.splice(a.findIndex(x=>x[0]===k),1);result.push(k)
  }
  return result
 }
 function working(){
  const s=JSON.parse(JSON.stringify(state));s.practice??={rulesVersion:54};s.practice.copies??={};
  return s
 }
 function append(s,id,data){
  const p=s.practice,uid=String(p.serial=qty(p.serial)+1);
  const c={xp:0,active:[],...data,uid};
  (p.copies[id]??=[]).push(c);return c
 }
 function remember(s,id,c){
  initializeShelf(s);s.selectedArt=id;s.practice.selected=c?.uid||'';commit(s);bookId=id;copyID=c?.uid||''
 }
 function ensure(s){
  if(!qty(s.owned[bookId]))throw Error('请先持有这本书。');
  const existing=copies(bookId,s).find(x=>x.uid===copyID);
  if(existing)return existing;
  if(!loose(bookId,s))throw Error('请重新选择书册。');
  const c=append(s,bookId,{skills:freshSkills(bookId)});
  if(wearing(bookId,'',s))s.practice.worn=c.uid;
  return c
 }
 function outputs(r){
  return r?[7,9,11,13].map((i,k)=>[r[i],Number(r[i+1])]):[]
 }
 function plan(){
  const train=training(),r=recipes.get(bookId),out=outputs(r),n=amount,xp=progress();
  const before=stats(xp),maxXP=xpTable[cap()-2],gain=rules.fruits[fruit].xp;
  const afterXP=xp+gain*n,after=stats(afterXP);
  const limit=train?Math.max(0,Math.ceil((maxXP-xp)/gain)):rules.batch;
  const cost=train?[[fruit,n],]:r?[['a',+r[1]*n],[r[3],+r[4]*n],[r[5],+r[6]*n]]:[];
  let error='';
  if(current()?.pending)error='请先在感悟页保留或放弃本次结果。';
  else if(!train&&!r)error='此书没有合成配方，无法升阶。';
  else if(!train&&(out.some(([id,w])=>!books.has(id)||!valid(w))||out.reduce((s,x)=>s+x[1],0)!==10000))error='配方权重无效，合成已关闭。';
  else if(train&&before.full)error='已达 '+cap()+' 级，修炼圆满。';
  else if(!valid(n)||!n||n>limit)error='数量需在 1 至 '+limit+' 之间。';
  else if(train&&!qty(state.owned[bookId]))error='请先持有这本奥义书。';
  else if(!train&&wearing(bookId,copyID)&&(copyID||loose(bookId)<2))error='此册使用中，请先卸下或换一册。';
  else if(!train&&available().count<n)error='可合成的书册不足。';
  else if(cost.some(([id,v])=>!valid(v)||qty(state.costs[id])<v))error='库存不足，请减少数量或补充物资。';
  return {train,out,n,xp,before,afterXP,after,limit,cost,error}
 }
 function debit(s,cost){
  for(const [id,v]of cost){
   if(!valid(s.costs[id])||!valid(s.costs[id]-v))throw Error(costName(id)+'不足。');
   s.costs[id]-=v
  }
 }
 function transact(){
  if(!draft)return;
  const p=plan(),expected=draft;draft='';
  if(p.error||expected!==signature(p))throw Error(p.error||'预览已过期，请重新核对。');
  const s=working(),result=[],own=s.owned;
  debit(s,p.cost);
  let summary,selected;
  if(p.train){

   selected=ensure(s);if(p.before.lv!==p.after.lv)invalidate(selected);selected.xp=p.afterXP;
   s.practice.used=used()+p.n;s.practice.day=dateKey();
   summary=title(bookId)+' 修炼完成 · 经验 +'+fmt(p.afterXP-p.xp)+' · '+p.before.lv+' 级 → '+p.after.lv+' 级'
  }else{
   const {movable,spare}=available();
   const src=copyID?movable.slice(0,p.n):movable.slice(0,Math.max(0,p.n-spare));
   const remove=new Set(src.map(c=>c.uid));
   s.practice.copies[bookId]=copies(bookId,s).filter(c=>!remove.has(c.uid));own[bookId]-=p.n;
   const totals=new Map();
   for(let i=0;i<p.n;i++){
    const id=draw(p.out),old=src[i];
    own[id]=qty(own[id])+1;if(!valid(own[id]))throw Error('书册数量超过可保存范围。');
    const c=append(s,id,{xp:old?.xp||0,bound:old?.bound,inspired:old?.inspired,insight:old?.insight,skills:freshSkills(id)});
    if(old?.priorXP)c.priorXP=old.priorXP;
    if(old?.inspired||old?.insight||old?.verified){
     c.washSource={book:bookId,attributes:valuesFor(old),prior:old.washSource};
     if(hasValues(old)) {const keep=valuesFor(old).map((v,j)=>fixedQ(Math.min(qualityBounds(id,j).cap,Math.round(+v*100))));c.gift=keep.shift();c.values=keep;c.recorded=true}
    }
    result.push({id,c});totals.set(id,(totals.get(id)||0)+1)
   }
   selected=copies(bookId,s)[0];summary=title(bookId)+' 合成 '+p.n+' 次 · '+Array.from(totals,([id,n])=>title(id)+' × '+n).join('、')
  }
  s.practice.last=summary+'。消耗 '+bill(p.cost);
  const origin=bookId,follow=!p.train&&own[origin]===0&&result.length>0;
  if(follow)remember(s,result[0].id,result[0].c);else remember(s,origin,selected);
  receipt={origin,n:p.n,result,summary,expense:bill(p.cost)};amount=1
 }
 const signature=p=>JSON.stringify([view,bookId,copyID,fruit,p,dateKey(),raw]);
 function saveStock(){
  const n=read('owned'),s=working();
  if(n<copies(bookId).length+Number(wearing(bookId,'')))throw Error('请保留已分册或装备的奥义。');
  for(const [id] of chargeList(plan()))s.costs[id]=read('c-'+id);
  s.owned[bookId]=n;
  if(!current()&&loose(bookId,s)>0)remember(s,bookId,ensure(s));else commit(s);
  status='已保存本机库存。';stockOpen=false
 }

 const artIcon=id=>`<img class="ta-articon" src="pkg/portraits/book-${books.get(id)[3]}.png" alt="">`;
 const grade=b=>['','绿','蓝','紫'][b[7]];
 const act=(id,label,disabled=false)=>`<button class="ta-act" data-do="${id}" ${disabled?'disabled':''}>${esc(label)}</button>`;
 const meter=s=>`<div class="ta-meter" role="progressbar" aria-label="本级经验" aria-valuenow="${Math.round(s.percent)}"><i style="width:${s.percent}%"></i></div>`;
 function bookOptions(arr){return arr.map(b=>opt(b[0],b[1]+' #'+b[0]+'　×'+qty(state.owned[b[0]]),b[0]===bookId)).join('')}
 const matchPath=()=>direction??Math.max(0,group.branches.indexOf(branch(state.job)));
 const bySkill=new Map();
 for(const job of ids)groupFor(job).branches.forEach(([,ks],idx)=>ks.forEach((k,i)=>{
  if(!bySkill.has(k))bySkill.set(k,[]);
  bySkill.get(k).push({job,idx,lv:i<2?0:10*(1+Math.floor((i-2)/3))})
 }));
 function owner(k){
  if(k==='unknown')return '豪杰';
  if(k==='5618')return '剑侍';
  if(k==='5659')return '通用';
  if(['5601','5645','5644'].includes(k))return '阴阳士';
  const a=new Set(bySkill.get(k)?.map(x=>x.job));
  return a.size===1?J[[...a][0]]:a.size?'通用':'待核'
 }

 const iconIDs=["5520","5521","5522","5523","5524","5525","5526","5527","5528","5529","5530","5531","5532","5533","5534","5535","5536","5537","5538","5539","5540","5541","5542","5543","5544","5545","5546","5547","5548","5549","5550","5551","5554","5555","5556","5559","5601","5602","5603","5604","5605","5607","5608","5609","5610","5611","5612","5613","5614","5615","5616","5617","5618","5619","5620","5621","5622","5623","5624","5625","5626","5627","5629","5630","5631","5632","5633","5634","5635","5636","5637","5638","5639","5640","5641","5642","5643","5644","5645","5646","5647","5648","5649","5650","5651","5654","5655","5656","5657","5658","5659","5660","5661"];
 function glyph(k){
  const i=iconIDs.indexOf(k);
  return i<0?'':`<i aria-hidden="true" class="ta-original" style="background-position:${(i%10)*100/9}% ${Math.floor(i/10)*100/9}%"></i>`
 }
 const bookImage=()=>`<div class="ta-bookimage">${artIcon(bookId)}</div>`;
  // Each recorded step is one successful promotion, in purchase order. Costs use talentskillpoint.
 const pointFees=new Map(rawTables.talentskillpoint);
 const selectedPath=()=>Math.max(0,group.branches.indexOf(branch(state.job)));
 const rankCap=k=>+k>=5520&&+k<5600?3:5;
 const pointKey=idx=>state.job+'.'+idx;
 function ranksFor(c,lv,idx=selectedPath()){
  const pool=group.branches[idx][1],steps=c?.training?.[pointKey(idx)]||[];
  const total=c?.verified&&valid(c.manual)?c.manual:hasValues(c)?giftPoints(lv,+c.gift):0;
  const usedBefore=c?.verified&&valid(c.left)?Math.max(0,total-c.left):qty(c?.spent);
  let left=Math.max(0,total-usedBefore);
  const ranks=new Map();
  for(let i=0;i<pool.length;i++){
   const k=pool[i];
   if(i<2||c?.skills.includes(k)&&lv>=10*(1+Math.floor((i-2)/3)))ranks.set(k,1)
  }
  const taken=[];
  if(Array.isArray(steps))for(const k of steps){
   const rank=ranks.get(k),fee=pointFees.get(rank);
   if(rank&&rank<rankCap(k)&&fee&&left>=fee){
    ranks.set(k,rank+1);left-=fee;taken.push(k)
   }
  }
  return {ranks,left,total,taken}
 }
 function clearRanks(c){
  if(!c)return;
  if(c.training){c.previousTraining=c.training;delete c.training}
  if(c.verified&&valid(c.manual))c.left=c.manual;
  c.spent=0
 }
 const usesRanks=c=>!!(c&&(qty(c.spent)>0||c.verified&&valid(c.left)&&c.left<c.manual||Object.values(c.training||{}).some(a=>a.length)));
 let rankConfirm=null;
 function equipAction(op){
  const s=working(),old=copies(s.equipped,s).find(x=>x.uid===s.practice.worn);
  if(op==='cancelwear'){rankConfirm=null;return}
  if(op==='confirmwear'){
   if(!rankConfirm||rankConfirm.uid!==old?.uid||rankConfirm.selection!==copyID||rankConfirm.raw!==raw)return;
   op=rankConfirm.op;rankConfirm=null
  }else if(usesRanks(old)&&!(op==='equip'&&wearing(bookId,copyID))){
   rankConfirm={op,uid:old.uid,selection:copyID,raw};ui.scrollTop=0;return
  }
  if(old?.pending||current()?.pending)throw Error('请先保留或放弃感悟结果。');
  if(op==='off'){
   clearRanks(old);s.equipped='';s.equippedTitle='';s.practice.worn='';
   commit(s);status='已卸下奥义，原书册仍在库存。';return
  }
  if(op==='equip'&&qty(s.owned[bookId])&&!wearing(bookId,copyID)){
   const c=ensure(s);clearRanks(old);
   s.equipped=bookId;s.equippedTitle=books.get(bookId)[1];s.practice.worn=c.uid;remember(s,bookId,c);
   status='已装备 '+title(bookId)+' 第 '+c.uid+' 册。'
  }
 }
 function rankSkill(k,expected){
  if(view!=='tree'||rankConfirm||!wearing(bookId,copyID)||!current()||matchPath()!==selectedPath())return;
  const s=working(),c=copies(bookId,s).find(x=>x.uid===copyID);
  if(!c||c.pending)return;
  const lv=stats(c.xp).lv,idx=matchPath(),p=ranksFor(c,lv,idx),rank=p.ranks.get(k),cost=pointFees.get(rank);
  if(!rank||rank!==+expected||rank>=rankCap(k)||!cost)return;
  if(p.left<cost)throw Error('剩余天赋点不足。');
  c.training??={};c.training[pointKey(idx)]=p.taken.concat(k);
  s.practice.last=title(bookId)+' · '+paths[state.job][idx]+J[state.job]+' · '+skillName(k)+'升至 '+(rank+1)+' 级，消耗 '+cost+' 点。';
  remember(s,bookId,c);focusSkill=k
 }
 function rankEffect(k,rank,idx){
  if(state.job==='1'&&idx===1&&['5622','5623'].includes(k))return '增加'+(k==='5622'?'法术':'物理')+'防御 '+[12,18,30,42,60][Math.max(0,rank-1)]+' 点。';
  return (rank>1?'初级效果　':'')+esc(info[k]||'暂无效果记录。')
 }
 function treeSkill(k,c,p,idx,lv){
  const innate=group.branches[idx][1].slice(0,2).includes(k);
  const preview=idx!==selectedPath(),eligible=innate||!!c?.skills.includes(k),worn=!!c&&wearing(bookId,c.uid);
  const rank=p.ranks.get(k)||0,ready=rank>0&&!preview&&(innate||worn);
  const fee=pointFees.get(rank),max=rankCap(k),name=skillName(k);
  const step=bySkill.get(k).find(x=>x.job===state.job&&x.idx===idx)?.lv;
  const label=preview?'预览方向':!eligible?'未携带':!innate&&lv<step?step+' 级解锁':!innate&&!worn?'需装备':rank+' 级';
  const can=ready&&worn&&!c.pending&&rank<max&&fee>0&&p.left>=fee;
  const glyphButton=`<button type="button" data-do="selectrank-${k}" aria-pressed="${focusSkill===k}" class="ta-node ${ready?'ta-live':eligible?'ta-have':''}" title="${esc(name+' · '+label+'　'+rankEffect(k,rank,idx))}" aria-label="${esc(name+' · '+label)}">${glyph(k)}${ready?'<em>'+rank+'</em>':''}<span>${esc(name)}</span></button>`;
  const plus=can?`<button data-do="rank-${k}-${rank}" class="ta-increase" aria-label="升级${esc(name)}，消耗${fee}点" title="消耗 ${fee} 点升级">+</button>`:'';
  const detail=`<b>${esc(name)}</b>　${max===3?'主动':'被动'} · ${ready?rank+'/'+max+' 级':label}${ready&&rank===max?' · 已满级':''}
   <div>${rankEffect(k,rank,idx)}</div>
   ${!worn?'<small>装备本册后可加点。</small>':preview?'<small>切换至本方向后可加点。</small>':!ready?'':c.pending?'<small>请先处理感悟结果。</small>':rank<max?`<small>升级需要 ${fee} 点${p.left<fee?'，天赋点不足':'，点技能旁的加号升级'}。</small>`:''}`;
  return {html:`<div class="ta-socket">${glyphButton}${plus}</div>`,detail}
 }
 function skillTree(){
  const idx=matchPath(),c=current(),list=group.branches[idx][1],lv=stats(progress()).lv;
  const worn=!!c&&wearing(bookId,c.uid),p=ranksFor(c,lv,idx),preview=idx!==selectedPath();
  if(!list.includes(focusSkill))focusSkill=list.find((k,i)=>i>=2&&p.ranks.has(k))||list[0];
  const nodes=list.map(k=>treeSkill(k,c,p,idx,lv));
  const data=panelValues(c,lv),b=books.get(bookId);
  return `<div class="ta-row ta-subtabs ta-tree-tabs">${button('basic','基础技能')}${button('tree','转职技能',true)}${button('skills','心法')}</div>
  <div class="ta-tome">
   <section class="ta-work ta-tome-left">
    <div class="ta-tree-heading"><strong>${paths[state.job][idx]+J[state.job]}</strong><span>剩余天赋点 <b>${p.left}/${p.total}</b></span></div>
    <div class="ta-tome-body">
     <div class="ta-pathside">${paths[state.job].map((name,i)=>button('path-'+i,name,i===idx)).join('')}</div>
     <div class="ta-bookskills ta-pathgrid">
      <div class="ta-native">${nodes.slice(0,2).map(x=>x.html).join('')}</div>
      <div class="ta-skilltray" tabindex="0" aria-label="分层转职技能">${[10,20,30,40,50].map((n,i)=>`<div class="ta-skillline ${n<=lv?'ta-unsealed':''}"><span class="ta-seal">${n}</span>${nodes.slice(2+3*i,5+3*i).map(x=>x.html).join('')}</div>`).join('')}</div>
      <div class="ta-rail"><button data-do="rise" aria-label="上一层">⬆</button><i></i><button data-do="fall" aria-label="下一层">⬇</button></div>
     </div>
    </div>
    <div class="ta-leveltip" aria-live="polite">${nodes[list.indexOf(focusSkill)].detail}${preview?button('branch-'+idx,'选择'+paths[state.job][idx]):''}</div>
   </section>
   <section class="ta-work ta-tome-right">
    <div class="ta-tree-heading"><strong>奥义</strong><b>${esc(b[1])}${worn?' · 使用中':' · 预览'}</b></div>
    <div class="ta-tome-art"><button data-do="arts" title="查看奥义" aria-label="查看奥义">${artIcon(bookId)}</button></div>
    <div class="ta-base"><span>领悟 <b>${lv} 级</b></span><span>修炼 <b>${progress()}/${stats(progress()).end}</b></span>
     <span>评分 <b>${data.score}</b></span><span>剩余天赋点 <b>${p.left}/${p.total}</b></span></div>
    ${gains(c,lv)}
    <div class="ta-center">${worn?act('off','遗忘奥义',!!c.pending):act('equip','装备奥义',!qty(state.owned[bookId])||!!c?.pending)}${act('train','修炼奥义')}</div>
   </section>
  </div>
  <div class="ta-row ta-tree-foot">${button('arts','选择奥义')}${button('skills','切换职业')}${equippedCopy()&&!worn?button('worn','使用中的奥义'):''}</div>
  <details class="ta-log ta-help"><summary>激活与加点说明</summary><p>初始两项随转职解锁，装备后每十级激活本册对应的三项技能。点图标查看要求，点加号升级。主动技能最高 3 级，被动技能最高 5 级。每次消耗与当前等级相同的天赋点。</p>
   <p>本机按书册与方向保存加点。遗忘会卸下奥义并重置本册加点。未核实的高级效果仅显示初级说明，未接入战斗。</p></details>`
 }
 function forgetConfirm(){
  return `<section class="ta-summary"><h3>遗忘奥义</h3>
   <p>卸下 ${esc(title(state.equipped))} 后，本册已分配的天赋点会重置。技能、修炼和资质将保留。</p>
   <div class="ta-center">${button('cancelwear','取消')}${act('confirmwear',rankConfirm.op==='equip'?'更换奥义':'确定')}</div></section>`
 }
 function lesson(){
  return `<div class="ta-fruits">${Object.entries(rules.fruits).map(([id,x],i)=>`<button data-do="fruit-${id}" title="${x.label}" aria-pressed="${fruit===id}"><i style="background-position:-${45*i}px 0"></i>${x.label.slice(0,2)}<small class="ta-pocket">×${fmt(qty(state.costs[id]))}</small></button>`).join('')}<button disabled title="第 5 种材料待核"><i style="background-position:-180px 0"></i>待核</button></div>
  <small>${costName(fruit)} · 每颗 +${fmt(rules.fruits[fruit].xp)} 经验</small>`
 }
 function allTabs(){
  return `<div class="ta-row ta-subtabs">${['学习','感悟','技能融合','奥义合成'].map((n,i)=>button('tab-'+['learn','insight','fusion','mix'][i],n,training()?sub===['learn','insight','fusion'][i]:i===3)).join('')}</div>`
 }
 function talentState(k,c){
  const all=bySkill.get(k)||[],m=all.find(x=>x.job===state.job&&x.idx===matchPath());
  const lv=stats(c?.xp||0).lv,selected=Math.max(0,group.branches.indexOf(branch(state.job)));
  return !all.length?'待核实':!m?'方向不符':lv<m.lv?m.lv+' 级解锁':!c||equippedCopy()!==c?'需装备':selected!==m.idx?'预览方向':'已激活'
 }
 function skillButton(k,s,common=false){
  const label=skillName(k)+' · '+s+(common?' · 必定保留':'');
  return `<button type="button" class="ta-skill ${s==='已激活'?'lit':''} ${s==='方向不符'||k==='unknown'?'off':''}${common?' ta-shared':''}" data-do="hint-${esc(k)}" aria-label="${esc(label)}" title="${esc(label+'　'+(info[k]||'效果待核'))}">${glyph(k)}<span>${esc(skillName(k))}</span></button>`
 }
 function skillStrip(list,c,preview=false,obtained=false,shared=[]){
  const rows=new Map();
  for(const k of list){
   const name=owner(k),s=obtained?(obtained===true?'已获得':obtained):preview?'候选':talentState(k,c);
   if(!rows.has(name))rows.set(name,[]);
   rows.get(name).push(skillButton(k,s,shared.includes(k)))
  }
  const order=[...ids.map(j=>J[j]),'通用','待核'];
  return [...rows].sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0])).map(([name,a])=>`<div class="ta-kind" data-kind="${name}"><strong>${name==='阴阳士'?'阴阳':name==='仙术士'?'仙术':name}</strong><div>${a.join('')}</div></div>`).join('')
 }
 function description(k,c,obtained=false){
  if(!k)return '悬停或轻触技能，查看效果和解锁条件。';
  const owned=c?.skills.includes(k),s=obtained?(obtained===true?'已获得':obtained):owned?talentState(k,c):bySkill.get(k)?.some(o=>o.lv===0)?'转职初始技能':'候选条目';
  const entries=bySkill.get(k)||[],here=entries.filter(x=>x.job===state.job);
  const path=here.length?here:entries;
  const rank=s==='已激活'?ranksFor(c,stats(c.xp).lv).ranks.get(k)||1:0;
  return `<b>${skillName(k)}</b> · ${s}${rank?' '+rank+' 级':''}<br>${rank?rankEffect(k,rank,selectedPath()):info[k]||'该图标的技能名称及效果待核。'}<br><small>${path.map(x=>paths[x.job][x.idx]+J[x.job]+' '+x.lv+' 级').join(' / ')||'当前职业无已核实路径'}</small>`
 }
 // Column 103 is a recommendation for this exact edition, never a job gate.
 function recommended(b){
  const code=+b[102],job=ids[(code&15)-1],dir=(code>>4)-1;
  return paths[job]?.[dir]?paths[job][dir]+J[job].replace(/士$/,''):''
 }
 function jobHint(b){
  const path=recommended(b);
  return path?'<div class="ta-rec">推荐职业　'+path+'</div>':''
 }
 function card(id,c,interactive=true,donor=false){
  const b=books.get(id),x=qty(c?.xp),s=stats(xpOf(c)),shown=c?.skills||fixed(b),has=shown.length>0;
  const shownValues=panelValues(c,s.lv);
  const list=has?shown:bookSlots(b);
  return `<section class="ta-scroll ta-grade${b[7]}">
   <div class="ta-cover">${artIcon(id)}<div>评分 <em>${shownValues.score}</em><h3>${esc(b[1])}</h3>
    <small>${grade(b)}色 #${id}${c?' · 第 '+c.uid+' 册':''}</small>
    ${jobHint(b)}${b[4]==='2'||c?.bound?'<div class="ta-red">不可交易'+(id==='61'?' · 不可升阶':'')+'</div>':''}</div></div>
   <div class="ta-base"><span>领悟 <b>${s.lv}级</b></span><span>修炼 <b>${x}/${s.end}</b></span><span>剩余天赋点 <b>${shownValues.points}</b></span><span>天赋 <b>${esc(c?.gift||'—')}</b></span></div>
    ${gains(c,s.lv,id)}
    <h4>${has?'可激活天赋':'天赋候选池'}${c&&!fixed(b).length?' · 本册':''}</h4>${skillStrip(list,c,!has,donor?'材料技能':false)}
   ${interactive?`<div class="ta-hint" aria-live="polite">${description(focusSkill||list[0],c)}</div>`:''}
   ${!c&&!has?'<small>此册尚无技能记录，以上为可出现的技能。</small>':''}</section>`
 }
 const xpOf=c=>qty(c?.xp);
 function library(b,p){
  const equipped=books.get(state.equipped),own=qty(state.owned[bookId]),isOn=wearing(bookId,copyID);
  const list=Array.from(books.values()).sort((a,b)=>Number(!!state.owned[b[0]])-Number(!!state.owned[a[0]]));
  const c=current();
  return `<div class="ta-library">
    <div class="ta-row ta-find"><button type="button" class="ta-pocket" data-do="filter" aria-expanded="false">筛选</button><input type="search" id="ta-filter" class="ta-flex" placeholder="书名或编号" aria-label="按书名筛选"><select id="ta-book" aria-label="选择奥义书">${bookOptions(list)}</select></div>
    <div class="ta-row ta-own"><span>持有 ${fmt(own)} 册</span>${own?`<select class="ta-flex" id="ta-copy" aria-label="选择单册">${copies(bookId).map(o=>opt(o.uid,(wearing(bookId,o.uid)?'使用中 · ':'')+'第 '+o.uid+' 册 · '+stats(o.xp).lv+' 级',o.uid===copyID)).join('')}${loose(bookId)?opt('','未分册 ×'+loose(bookId),!c):''}</select>`:''}
    ${isOn?button('off','卸下'):button('equip','装备',false,!own)}${button('manage',stockOpen?'返回':'录入库存',stockOpen)}</div>
    ${equipped&&!isOn?`<div class="ta-row ta-sub">已装备 ${esc(title(state.equipped))}${button('worn','查看')}</div>`:''}
   </div>`
 }
function materialTable(p){
  return `<div class="ta-ledger"><small>消耗</small><small>本次所需</small><small>库存</small>`+
    (p.train?'':`<span>可用书册</span><span>${p.n}</span><span class="${available().count<p.n?'ta-lack':''}">${fmt(available().count)}</span>`)+
    p.cost.map(([id,n])=>`<span>${costName(id)}${+id?` <small>#${id}</small>`:''}</span><span>${fmt(n)}</span><span class="${qty(state.costs[id])<n?'ta-lack':''}">${fmt(qty(state.costs[id]))}</span>`).join('')+'</div>'
 }

 function stock(p){
  const field=(id,name,value)=>`<label>${name}<input type="number" min="0" inputmode="numeric" id="ta-${id}" value="${qty(value)}"></label>`;
  return `<h3>录入库存</h3><p class="ta-sub">直接修改持有量，包含已装备和修炼的书册。</p><div class="ta-grid">${field('owned','持有册数',state.owned[bookId])}${chargeList(p).map(([id])=>field('c-'+id,costName(id)+' #'+id,state.costs[id])).join('')}</div><div class="ta-row">${button('manage','取消')}${act('stock','保存库存')}</div>`
 }
 function mixPanel(p){
  const brief=!!draft,b=books.get(bookId),inBag=qty(state.owned[bookId]);
  return `<div class="ta-synthesis ${brief?'ta-small-mix':''}">
    ${brief?'':'<div class="ta-guide">放入材料奥义和辅助材料，随机获得一本奥义。<b>领悟等级和感悟值保留，技能重置。</b></div>'}
    <div class="ta-mix-contents">
     <div class="ta-offering">
      <div class="ta-origin"><div>${artIcon(bookId)}<b>${esc(b[1])}</b></div>${brief?'':button('picksource',inBag?'更换':'选择')}</div>
      <div class="ta-offer-box"><b>辅助材料</b><div>${p.cost.slice(1).map(([id,n])=>`<span class="${qty(state.costs[id])<n?'ta-lack':''}" title="#${id}">${costName(id)}<strong>× ${fmt(n)}</strong></span>`).join('')}</div></div>
     </div>
     <div class="ta-mix-flare" aria-hidden="true"></div>
     <div class="ta-offer-box ta-gives"><b>可能产出</b><div>${p.out.map(([id,w])=>`<div class="ta-yield ta-grade${books.get(id)[7]}">${artIcon(id)}<small>${esc(books.get(id)[1])}</small><strong>${w/100}% <small>#${id}</small></strong></div>`).join('')}</div></div>
    </div>
    <small>每次产出 1 册 · 客户端表权重</small>
   </div>`
 }
 function actions(p){
  const name=p.train?'修炼':'合成',unit=p.train?'颗':'次',noRecipe=!p.train&&!p.out.length;
  const fixed=noRecipe;
  return `${noRecipe?'':mixPanel(p)}
  ${fixed?'':`<div class="ta-steps"><span class="ta-flex">${p.train?'用果':'合成'}数量</span>
    ${button('minus','−',false,amount<=1)}<input id="ta-amount" aria-label="${p.train?'用果':'合成'}数量" type="number" inputmode="numeric" min="1" max="${p.limit}" value="${amount}">${button('plus','＋',false,amount>=p.limit)}${button('max','最多')}</div>${materialTable(p)}`}
  ${p.error?`<p class="ta-lack" role="alert">${p.error}</p>`:''}
  <div class="ta-row">${fixed?button(p.train?'arts':'train',p.train?'去合成':'去修炼'):button('manage','核对材料')+act('preview',name+' '+amount+' '+unit,!!p.error)}</div>
  ${fixed?'':`<small>${p.train?'每册独立修炼，跨级经验保留，满级停止。':'保留领悟等级和感悟值，重置技能。使用中的书不参与。'}</small>`}`
 }

 function milestone(p){
  const index=matchPath(),skills=group.branches[index][1],slots=current()?.skills||fixed(books.get(bookId));
  const target=goal||Math.min(cap(),10*(Math.floor(p.before.lv/10)+1));
  const gap=Math.max(0,(xpTable[target-2]||0)-p.xp);
  return `<div class="ta-row"><strong>${J[state.job]}</strong>${paths[state.job].map((x,i)=>button('path-'+i,x,i===index)).join('')}</div>
   <details class="ta-path"><summary>转职技能 · ${paths[state.job][index]}${J[state.job]}</summary>
   <p>金框为本册技能，亮色行已达等级要求。切换方向仅用于预览。</p>
   ${[0,10,20,30,40,50].map((lv,i)=>`<div class="ta-tier ${lv<=p.before.lv?'ta-reached':''}"><span>${lv} 级</span>${skills.slice(i?3*i-1:0,i?3*i+2:2).map(k=>`<span class="ta-chip ${slots.includes(k)?'ta-hit':''}">${skillName(k)}</span>`).join('')}</div>`).join('')}</details>
   <details class="ta-path"><summary>经验计算 · 累计 ${fmt(p.xp)}</summary>
   <label>目标等级 <select id="ta-goal">${xpTable.map((xp,i)=>opt(i+1,(i+1)+' 级',i+1===target)).join('')}</select></label>
   <p>还需 ${fmt(gap)} 经验，需要 ${fmt(Math.ceil(gap/rules.fruits[fruit].xp))} 颗${costName(fruit)}。</p></details>`
 }

 function gains(c,lv,id=bookId){
  const capQ=qualityBounds(id,0).cap/100;
  return ['物伤','法伤','物防','法防'].map((n,i)=>{
   const q=c?.values?.[i],pct=c?.verified&&c.pct?.[i]!=null?esc(c.pct[i])+'%':growth(lv,+q);
   return `<div class="ta-stat"><strong>${n}</strong><div style="--v:${Math.min(100,Number(q||0)*100/capQ)}%">资质 ${esc(q??'待核')}<span>${pct}</span></div></div>`
  }).join('')
 }
 function learn55(p,c){
  const {before:s,after}=p,stopped=s.full;
  const pts=panelValues(c,s.lv);
  const preview=c?.recorded&&!p.error&&s.lv!==after.lv;
  return `<div class="ta-guide ta-how">请选择<b>灵蕴果</b>进行学习，提升领悟等级。</div>
    <div class="ta-lesson"><div class="ta-illustration">${bookImage()}<div><strong>${esc(title(bookId))}</strong>　${c?.uid?'第 '+c.uid+' 册':''}
     <div class="ta-pocket ta-phone-meter"><span>领悟 ${s.lv} 级</span><span>${s.full?'已满级':Math.floor(s.percent)+'%'}</span>${meter(s)}</div></div></div>
    <div class="ta-readout"><div class="ta-properties">
     <div class="ta-base"><span>领悟 <b>${s.lv} 级</b></span><span>修炼 <b>${p.xp}/${s.end}</b></span><span>评分 <b>${pts.score}</b></span><span>剩余天赋点 <b>${pts.points}</b></span></div>
     ${gains(c,s.lv)}
     ${c?'<small>天赋 <b>'+esc(c.gift)+'</b>　'+c.skills.length+' 个技能</small>':''}
     </div><div class="ta-food"><h4>材料选择</h4>${lesson()}</div>
    </div></div>
    <div class="ta-mini"><span>今日用果 ${fmt(used())} 颗 · 无上限</span><span>持有 ${fmt(qty(state.costs[fruit]))} 颗</span></div>
    ${stopped?'':`<div class="ta-steps"><span class="ta-flex">用果数量</span>${button('minus','−',false,amount<=1)}<input id="ta-amount" aria-label="用果数量" type="number" inputmode="numeric" min="1" max="${p.limit}" value="${amount}">${button('plus','＋',false,amount>=p.limit)}${button('max','最多')}</div>`}
    <div class="ta-center ta-learn-action">${p.error?`<span class="ta-lack" role="alert">${p.error}</span>`:`<span>修炼 +${fmt(p.afterXP-p.xp)}${s.lv!==after.lv?'<wbr><span class="ta-lvnext">升至 '+after.lv+' 级</span>':''}</span>`}${act('preview','学习',!!p.error)}</div>
    ${preview?`<details><summary>查看 ${after.lv} 级的属性变化</summary>${gains({...c,verified:false},after.lv)}</details>`:''}`
 }
 function compare55(c){
  const pending=c.pending;
  return `<div class="ta-attr"><b>原有特殊属性</b><b>新特殊属性</b>
   ${valuesFor(c).map((v,i)=>{
    const diff=pending&&v?Math.round(pending[i]*100)-Math.round(v*100):null;
    const amount=diff==null?'':`<em class="${diff<0?'loss':diff?'gain':''}">${diff<0?'−':'+'}${(Math.abs(diff)/100).toFixed(2)}</em>`;
    const bar=(base,result,label)=>`<div style="--v:${Math.min(100,Number(result||0)*100/maxQ())}%"><strong>${attributeNames[i]}</strong><span>${esc(base??'')}</span>${label}</div>`;
    return bar(v??'待核',v,'')+bar(pending?v??pending[i]:null,pending?.[i],amount)
   }).join('')}</div>`
 }

 function hideFusionTip(){
  if(floating){floating.el.remove();floating=null}
 }
 function showFusionTip(anchor,html,pinned,book=false){
  if(floating?.pinned&&!pinned)return;
  hideFusionTip();
  const el=document.createElement('div'),dialog=anchor.closest('dialog');
  el.className='ta-float'+(book?' ta-floatbook':'')+(pinned?' ta-pinned':'');
  el.setAttribute('role','status');
  el.innerHTML=(pinned?'<button type="button" aria-label="收起说明" data-do="hidetip">×</button>':'')+html;
  dialog.append(el);
  const r=anchor.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  const clamp=(x,max)=>Math.max(6,Math.min(max-6,Math.round(x)));
  let left=r.left+(r.width-w)/2,top=r.bottom+8;
  if(r.right+w+14<=innerWidth||r.left>=w+14){
   left=r.left>=w+14&&r.left>innerWidth/2?r.left-w-8:r.right+8;
   if(left+w>innerWidth-6)left=r.left-w-8;
   top=r.top+(r.height-h)/2
  }else if(r.top>h+14||top+h>innerHeight-6)top=r.top-h-8;
  el.style.left=clamp(left,innerWidth-w)+'px';el.style.top=clamp(top,innerHeight-h)+'px';
  floating={anchor,el,pinned}
 }
 function tipCopy(uid){
  return uid===copyID?[bookId,current()]:(picker?.options||candidates()).find(([,v])=>v.uid===uid)
 }
 function bookTip(b,tap){
  const uid=b.dataset.booktip,pair=tipCopy(uid);
  if(pair)showFusionTip(b,card(pair[0],pair[1],false,!picker?.primary&&uid!==copyID)+(tap?'<div class="ta-bookhint" aria-live="polite">轻触天赋图标查看效果</div>':''),tap,true)
 }
 function closeMaterials(){
  if(!picker)return;
  hideFusionTip();
  const {el}=picker;picker=null;el.close();el.remove()
 }
 function markMaterial(uid){
  if(!picker)return;
  const {el,options}=picker;
  const query=el.querySelector('input').value.trim().toLowerCase();
  const rows=el.querySelectorAll('.ta-mat-row');
  let visible=0,ok=false;
  rows.forEach((row,i)=>{
   const [id,v]=options[i],match=!query||[books.get(id)[1],v.uid,...v.skills.map(skillName)].some(s=>String(s).toLowerCase().includes(query));
   row.hidden=!match;
   if(!match)return;
   visible++;
   const selected=uid===v.uid,b=row.querySelector('[data-do^="markmat-"]');
   row.classList.toggle('ta-selected',selected);b.setAttribute('aria-pressed',String(selected));b.textContent=selected?'已选':'选择';
   if(selected)ok=true
  });
  picker.choice=ok?uid:'';
  el.querySelector('[data-do="usemat"]').disabled=!ok;
  el.querySelector('.ta-mat-empty').hidden=visible>0
 }
 function openFusionPicker(primary){
  const c=current();
  if(!training()||sub!=='fusion'||(!primary&&(!c||c.pending))||generator||stockOpen||receipt||draft||rankConfirm||merge||mergeReceipt||picker)return;
  const options=candidates(primary),el=document.createElement('dialog'),kind=primary?'主奥义':'材料奥义';
  const selected=primary?copyID:material,other=primary?candidates().find(([,v])=>v.uid===material)?.[1]:c;
  el.className='ta-matpick';el.setAttribute('aria-label','选择'+kind);
  const row=([id,v])=>`<article class="ta-mat-row ta-grade${books.get(id)[7]}" data-uid="${v.uid}">
   <div><button class="ta-mat-cover" type="button" data-do="matdetail" aria-label="查看第 ${v.uid} 册详情" data-booktip="${v.uid}">${artIcon(id)}</button>
   <div><b>${esc(books.get(id)[1])}</b>${primary&&wearing(id,v.uid)?'<em class="ta-worn-label">使用中</em>':''}<small>第 ${v.uid} 册 · ${stats(v.xp).lv} 级 · ${v.skills.length} 技能</small></div>
   <button type="button" data-do="markmat-${v.uid}" aria-label="选择第 ${v.uid} 册" aria-pressed="false">选择</button></div>
   <div class="ta-mat-list" role="group" aria-label="第 ${v.uid} 册${kind}技能">${v.skills.map(k=>skillButton(k,primary?talentState(k,v):'材料技能',other?.skills.includes(k))).join('')}</div></article>`;
  el.innerHTML=`<header tabindex="-1" autofocus>选择${kind}<button data-do="cancelmat" aria-label="${primary?'关闭主奥义选择':'关闭选材'}">×</button></header>
   <div class="ta-mat-find"><input type="search" aria-label="搜索${kind}" placeholder="书名、册号或技能名"><small>${other?'金框技能必定保留':'点技能看效果'}</small></div>
   <div class="ta-mat-scroll">${options.map(row).join('')}<p class="ta-mat-empty">${options.length?'没有匹配的'+kind+'。':primary?'暂无可选主册，请先处理感悟或取下材料。':'没有可用的材料奥义，请先获得另一册未装备的奥义。'}</p></div>
   <footer>${!primary&&material?button('clearmat','取下'):''}${act('usemat','确定',true)}${button('cancelmat','取消')}</footer>`;
  picker={el,options,choice:selected,primary};ui.querySelector('.ta-studio').append(el);
  // A dialog opening or its list scrolling under a stationary mouse must not cover the new rows.
  el.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||floating?.pinned)return;
   const b=e.target.closest('[data-booktip],.ta-skill');
   if(!b||floating?.anchor===b||b.closest('.ta-float'))return;
   if(b.dataset.booktip)bookTip(b,false);else hint(b.dataset.do.slice(5),b)
  });
  el.addEventListener('input',()=>{hideFusionTip();markMaterial(picker.choice);el.querySelector('.ta-mat-scroll').scrollTop=0});
  markMaterial(selected);el.showModal();
  el.querySelector('.ta-selected')?.scrollIntoView({block:'nearest'})
 }
 function pickerAction(op,uid){
  if(op==='markmat'){markMaterial(uid);return}
  if(op==='cancelmat'){closeMaterials();return}
  if(!['usemat','clearmat'].includes(op))return;
  const {primary,choice}=picker;
  const pair=choice&&candidates(primary).find(([,v])=>v.uid===choice);
  if(op==='usemat'&&!pair)return;
  if(primary){
   if(op!=='usemat')return;
   if(choice===copyID){closeMaterials();return}
   const keep=material;
   chooseBook(pair[0],choice);sub='fusion';
   if(keep&&candidates().some(([,v])=>v.uid===keep))material=keep
  }else material=op==='usemat'?choice:'';
  closeMaterials();merge=null;status='';focusSkill='';render();ui.scrollTop=0
 }
 function match55(c,pair){
  const shared=(mergeReceipt&&!mergeReceipt.review?mergeReceipt.common:null)||c.skills.filter(k=>pair?.[1].skills.includes(k)),cost=feeFor(c);
  const risk=riskText(c,protect),enough=!protect||!!cost&&qty(state.costs['7504'])>=cost;
  const column=(v,donor)=>`<div class="ta-bookskills"><div class="ta-skilltray" tabindex="0" aria-label="${donor?'材料':'主'}奥义技能">${v?skillStrip(v.skills,v,false,donor?'材料技能':false,shared):''}</div><div class="ta-rail"><button data-do="rise" aria-label="向上查看${donor?'材料':'主册'}技能">⬆</button><i></i><button data-do="fall" aria-label="向下查看${donor?'材料':'主册'}技能">⬇</button></div></div>`;
  return `<div class="ta-combine">
   <div class="ta-guide">融合后材料奥义消失，两者携带技能融合，同时<b>获得材料超出的全部经验和超出的90%感悟值</b>。两本奥义携带的相同技能<b>必定保留</b>。<span class="gain">（当前奥义拥有 <em>${c.skills.length}</em> 个技能，${risk}）</span></div>
   <div class="ta-well">
    <div class="ta-bookrow"><div><button data-do="choose" class="ta-bookslot" data-booktip="${c.uid}" aria-label="选择主奥义">${artIcon(bookId)}</button><button type="button" class="ta-change" data-do="choose" aria-label="更换主奥义">更换</button></div>
     <div><button class="ta-bookslot" data-do="${pair?'matdetail':'materials'}" ${pair?'data-booktip="'+pair[1].uid+'"':''} aria-label="${pair?'查看材料奥义详情':'选择材料奥义'}">${pair?artIcon(pair[0]):''}</button><button type="button" class="ta-change" data-do="materials" aria-label="更换材料奥义">更换</button></div>
    </div>
    <div class="ta-both">${column(c,false)}${column(pair?.[1],true)}</div>
   </div>
   <div class="ta-fusebar">${cost?button('protect',(protect?'☑':'☐')+' 保护融合',protect)+`<span>精制香墨 ${qty(state.costs['7504'])} / ${cost}</span>`:''}${act('fuse','融 合',!pair||!enough||!!c.pending)}</div>
   </div>
   ${merge&&pair?mergeView(c,pair):''}
   ${!enough?'<div class="ta-center"><span class="ta-lack">精制香墨不足。</span>'+button('manage','查看库存')+'</div>':''}
   ${!pair&&!candidates().length?'<p class="ta-sub">还需要一本未装备的材料奥义，可在上方自定义生成。</p>':''}
   ${pair&&(c.bound||pair[1].bound||books.get(bookId)[4]==='2'||books.get(pair[0])[4]==='2')?'<p class="ta-lack">含不可交易奥义，融合后仍不可交易。</p>':''}
   `
 }
 function fusionDetails(c){
  const pair=candidates().find(([,v])=>v.uid===material);
  const shared=c.skills.filter(k=>pair?.[1].skills.includes(k));
  return `${pair?`<div class="ta-inherit"><b>${esc(title(bookId))} 第 ${c.uid} 册 ＋ ${esc(title(pair[0]))} 第 ${pair[1].uid} 册</b>
    <p>必定保留　<b>${shared.map(skillName).join('、')||'无共有技能'}</b></p>
    <p>累计修炼 ${fmt(c.xp)} → ${fmt(Math.max(c.xp,pair[1].xp))}</p></div>`:''}
   ${previousMerge(c)}${ratePanel(c,pair)}`
 }
 function candidates(primary=false){
  const keys=[];
  for(const id of books.keys())for(const c of copies(id)){
   if(!c.pending&&(primary?c.uid!==material:c.uid!==copyID&&!wearing(id,c.uid)))keys.push([id,c])
  }
  return keys
 }
 function primaryTools(c){
  return `<div class="ta-row ta-select-main">${button('choose','更换主奥义 · '+esc(title(bookId))+' 第 '+c.uid+' 册')}
   ${wearing(bookId,c.uid)?button('off','卸下'):button('equip','装备')}${button('manage','录入库存')}</div>`
 }

 function reward(p){
  const {summary,result,expense,n}=receipt;
  return `<div class="ta-summary" role="status"><b>已保存到本机</b><h3>${esc(summary)}</h3>
   <p class="ta-sub">${receipt.generated?'不消耗材料':'已扣除 '+(p.train?'':esc(title(receipt.origin||bookId))+' × '+n+'、')+esc(expense)}</p>
   ${p.train?meter(p.before)+`<p>累计修炼 ${fmt(progress())}　今日用果 ${fmt(used())} 颗 · 无上限</p>`:result.map(({id,c})=>`<div class="ta-prize"><div class="ta-row ta-reward ta-grade${books.get(id)[7]}">${artIcon(id)}<span class="ta-flex">${esc(title(id))} · 第 ${c.uid} 册 · 评分 ${panelValues(c,stats(c.xp).lv).score}</span>${button('study-'+id+'-'+c.uid,'去修炼')}${button('goto-'+id+'-'+c.uid,'查看')}</div>${skillStrip(c.skills,c,true,true)}</div>`).join('')}
   ${act('again',p.train?'返回修炼':'返回合成')}</div>`
 }
 function arts(){
  if(generator)return genPanel();
  const b=books.get(bookId),p=plan(),c=current();
  if(receipt)return reward(p);
  if(draft)return `<div class="ta-summary">${artIcon(bookId)}<h3>${esc(title(bookId))} #${bookId} · ${p.train?'修炼 '+p.n+' 颗':'合成 '+p.n+' 次'}</h3>
   ${p.train?`<p>${p.before.lv} 级 → ${p.after.lv} 级　修炼 +${fmt(p.afterXP-p.xp)}</p>`:mixPanel(p)+`<p class="ta-lack">保留领悟等级与感悟值，原技能重置。${c?'先消耗第 '+c.uid+' 册。':''}</p>`}${materialTable(p)}
   <div class="ta-row">${button('cancel','取消')}${act('accept',p.train?'确认修炼':'确认合成')}</div></div>`;

  const fusion=p.train&&sub==='fusion'&&!stockOpen,duel=fusion&&c;
  return `${allTabs()}
   <div class="ta-layout ta-studio">
   ${fusion?'':library(b,p)}
   <section class="ta-work">${stockOpen?stock(p):p.train?sub==='learn'?learn55(p,c):secondary():actions(p)}</section>
   ${duel?`<details class="ta-more"><summary>主册 ${c.uid}${material?'　材料 '+material:''}<span>融合记录与概率</span></summary>${primaryTools(c)}${fusionDetails(c)}`:''}
   ${!stockOpen?`<section class="ta-below">
    ${p.train&&sub==='learn'?`<h4>${c?'可激活天赋':'天赋候选池'}</h4>${skillStrip(c?.skills||bookSlots(b),c,!c)}<div class="ta-hint" aria-live="polite">${description(focusSkill,c)}</div>`:''}
    <details><summary>查看${esc(title(bookId))}详情与天赋</summary>${card(bookId,c,false)}<p>${esc(b[2])}</p>
    ${c&&pool(b).length?`<p>本书原始候选池</p>${skillStrip(bookSlots(b),null,true)}`:''}</details>
    ${c&&!c.pending?scoreCheck(c,p.before.lv):''}
    ${p.train&&sub==='learn'?milestone(p):''}
   </section>`:''}${duel?'':'</div>'}
   ${state.practice?.last?`<details class="ta-log"><summary>上次结果</summary>${esc(state.practice.last)}</details>`:''}
   <div class="ta-back ta-row">${button('basic','基础技能')}${button('skills','心法')}</div>
   <details class="ta-log ta-help"><summary>数据来源与存档</summary>
   <p>已核对本机 0.0.4.13 版的经验、材料和合成权重。自选和随机生成按各书候选权重不放回抽取，服务器抽法待核。库存独立于装备钱庄。</p>
   <p>学习上限 50 级，每日用果不限。每十级激活当前转职方向对应的已装备技能。采用技能表分值，天赋点、属性成长和评分公式由面板反推，未改动战斗。</p>
   <p>客户端感悟说明给出 −0.12～+0.15。融合取两组原表权重，感悟取费用表及修正表。字段的触发顺序、保护和幸运判定、感悟继承单位仍待核实，不能保证与服务器逐次一致。旧版手填面板保留至本册变动，首次升级会备份原存档。</p></details>${duel?'</details></div>':''}`
 }

 let generator=false,genMode='pick',genID='',genCount=1,genChoices=[];
 function genPanel(){
  const b=books.get(genID),random=genMode==='random';
  return `<div class="ta-summary"><h3>自定义生成奥义</h3>
   <div class="ta-row">${button('gen-pick','自选奥义',!random)}${button('gen-random','随机奥义',random)}</div>
   ${random?'<p>从全部书名等概率抽取，再从该书的可选编号中随机选取一项。</p>':`<label>选择奥义 <select id="ta-genbook">${genChoices.map(b=>opt(b[0],grade(b)+' · '+b[1]+' #'+b[0],genID===b[0])).join('')}</select></label>
   <p>${artIcon(genID)}　${esc(title(genID))} · ${fixed(b).length?'固定条目，另选 #3 或 #33 可随机':'技能随机'}</p>
   ${jobHint(b)}<details><summary>查看本书技能范围</summary>${skillStrip(bookSlots(b),null,true)}</details>`}
   <div class="ta-row"><span>数量</span>${[1,5,10,20].map(n=>button('number-'+n,n+' 册',n===genCount)).join('')}</div>
   <p class="ta-sub">本机生成 · 不扣材料。按每本书的候选池独立抽取，不重复技能。固定条目按书表保留。</p>
   <div class="ta-row">${button('generate','取消')}${act('create','生成 '+genCount+' 册')}</div></div>`
 }
 function generate(){
  if(!generator||!books.has(genID)||![1,5,10,20].includes(genCount))return;
  const s=working(),result=[],groups=new Map();
  for(const [id,b]of books){
   if(!groups.has(b[1]))groups.set(b[1],[]);
   groups.get(b[1]).push(id)
  }
  for(let i=0;i<genCount;i++){
   let id=genID;
   if(genMode==='random'){
    const list=[...groups.values()][randomBelow(groups.size)];id=list[randomBelow(list.length)]
   }
   if(!valid(qty(s.owned[id])+1))throw Error('库存超出范围。');
   s.owned[id]=qty(s.owned[id])+1;
   result.push({id,c:append(s,id,{skills:freshSkills(id)})})
  }
  s.practice.last='自定义生成奥义 '+genCount+' 册 · '+result.map(({id})=>title(id)).join('、');
  remember(s,result[0].id,result[0].c);resetArt();view='arts';
  receipt={summary:'获得 '+genCount+' 册奥义胚子',result,n:0,expense:'无',generated:true}
 }
 function centerFusion(){
  const modal=ui.querySelector('dialog.ta-fused, dialog.ta-fuse-confirm');
  if(!modal)return;
  if(!modal.open)modal.showModal();
  const board=ui.querySelector('.ta-combine').getBoundingClientRect();
  const offset=(x,w,bound,pad)=>Math.max(pad,Math.min(bound-pad-w,x-w/2))+'px';
  modal.style.left=offset(board.left+board.width/2,modal.offsetWidth,innerWidth,8);
  modal.style.top=offset(board.top+board.height/2,modal.offsetHeight,innerHeight,modal.classList.contains('ta-fused')?14:8)
 }
function render(withClock=true){
  hideFusionTip();closeMaterials();

  const compact=(view==='train'||view==='arts')&&!generator&&!receipt&&!draft;
  const header='<div class="ta-top ta-scrollbar"><strong class="ta-banner">修炼</strong>'+button('tree','转职技能')+button('generate','自定义生成奥义')+'<button data-do="help" aria-label="修炼帮助">?</button><button data-do="close" aria-label="关闭">×</button></div>';
  const treeTop='<div class="ta-top ta-scrollbar ta-treebar"><strong>招式</strong>'+button('train','修炼奥义')+'<button data-do="help" aria-label="加点帮助">?</button><button data-do="close" aria-label="关闭">×</button></div>';
  ui.innerHTML=(view==='tree'&&!rankConfirm?treeTop:compact&&!rankConfirm?header:'<div class="ta-top">'+button('basic','基础技能')+button('skills','心法',view==='skills')+button('tree','转职技能',view==='tree')+button('arts',view==='skills'||view==='tree'?'奥义合成':'奥义书',view==='arts')+button('train','奥义修炼',training())+'<button type="button" data-do="close" aria-label="关闭">×</button></div>')+'<div class="ta-main"><div role="status" class="ta-note">'+esc(status)+'</div>'+(rankConfirm?forgetConfirm():view==='skills'?skills():view==='tree'?skillTree():arts())+'</div>';
  if(status)ui.scrollTop=0;
  if(mergeReceipt||merge)centerFusion();
  if(withClock)countdown()
 }
 function read(id){
  const s=ui.querySelector('#ta-'+id)?.value;
  if(!s||!/^\d+$/.test(s)||!valid(Number(s)))throw Error('请填写非负整数。');
  return Number(s)
 }

 function resetArt(){rankConfirm=null;merge=null;mergeReceipt=null;advanced=false;generator=false;protect=false;draft='';receipt=null;stockOpen=false;amount=1;focusSkill='';sub='learn';material='';goal=0}
 function chooseBook(id,uid){
  resetArt();bookId=id;copyID=uid??copies(id)[0]?.uid??'';ui.scrollTop=0
 }
 function hint(k,targetButton,tap=false){
  const donor=targetButton?.closest?.('.ta-both>div:last-child')?'材料技能':targetButton?.closest?.('.ta-lost')?'已丢失':targetButton?.closest?.('.ta-gained')?'新融入':false;
  const insideBook=targetButton?.closest?.('.ta-floatbook');
  if(insideBook){
   const panel=insideBook.querySelector('.ta-bookhint');
   if(panel&&floating?.pinned){
    const uid=floating.anchor.dataset.booktip,isDonor=!picker?.primary&&uid!==copyID;
    panel.innerHTML=description(k,tipCopy(uid)?.[1],isDonor?'材料技能':false);
    insideBook.style.top=Math.max(6,Math.min(parseFloat(insideBook.style.top),innerHeight-insideBook.offsetHeight-6))+'px';
    if(tap)insideBook.scrollTop=insideBook.scrollHeight
   }
   return
  }
  if(targetButton?.closest?.('.ta-matpick,.ta-combine,.ta-fused')){
   if(targetButton.closest('.ta-float'))return;
   const row=targetButton.closest('.ta-mat-row'),shared=targetButton.classList.contains('ta-shared');
   const copy=row?picker.options.find(([,v])=>v.uid===row.dataset.uid)?.[1]:current();
   const text=description(k,copy,row&&!picker.primary?'材料技能':donor);
   targetButton.removeAttribute('title');
   showFusionTip(targetButton,text+(shared?'<br><b>两册共有，必定保留</b>':''),tap);return
  }
  if(tap&&targetButton&&window.matchMedia?.('(max-width:700px),(max-height:480px) and (max-width:980px)').matches){
   ui.querySelector('.ta-pocket-hint')?.remove();
   const popup=document.createElement('div');popup.className='ta-pocket-hint';
   popup.setAttribute('role','status');
   const owned=donor||!!targetButton.closest('.ta-prize');
   popup.innerHTML='<button type="button" aria-label="收起技能说明" data-do="dismiss">×</button>'+description(k,targetButton.closest('details')&&!current()?.skills?.includes(k)?null:current(),owned);
   ui.append(popup);return
  }
  const el=targetButton?.closest?.('details')?null:ui.querySelector('.ta-hint');
  if(el){focusSkill=k;el.innerHTML=description(k,current(),donor)}
  else if(targetButton){
   const target=targetButton||ui.querySelector('[data-do="hint-'+k+'"]');
   const parent=target?.closest('.ta-prize,details');
   if(parent){let hint=parent.querySelector('.ta-hint2');if(!hint){hint=document.createElement('div');hint.className='ta-hint2';parent.append(hint)}hint.innerHTML=description(k,null,!!target.closest('.ta-prize'))}
  }
 }
 function handleArts(op,x,uid){
  if(op==='accept'){transact();return}

  draft='';
  if(op==='again'){resetArt();return}
  if(op==='goto'||op==='study'){
   if(books.has(x)){chooseBook(x,uid);if(op==='study')view='train'}
   return
  }
  if(receipt)return;
  if(op==='donemerge'){mergeReceipt=null;focusSkill='';ui.scrollTop=0;return}
  if(op==='replaymerge'){
   const c=current(),r=c?.lastMerge;
   if(training()&&sub==='fusion'&&!c?.pending&&!generator&&!stockOpen&&r?.automatic&&books.has(r.id)
      &&valid(r.before)&&Array.isArray(r.added)&&Array.isArray(r.lost)
      &&r.before+r.added.length-r.lost.length===c.skills.length
      &&r.added.every(k=>c.skills.includes(k))&&r.lost.every(k=>skillFields.has(k)&&!c.skills.includes(k))){
    mergeReceipt={...r,review:true};ui.scrollTop=0
   }
   return
  }
  if(['fuse','confirmmerge'].includes(op)){mergeAction(op);return}
  merge=null;mergeReceipt=null;
  if(op==='generate'){
   generator=!generator;
   if(generator){
    // Sort the picker only. Random draws and the active book use the original catalogue.
    genChoices=Array.from(books.values()).sort((a,b)=>b[7]-a[7]||a[0]-b[0]);
    genID=genChoices[0][0];genCount=1
   }
   ui.scrollTop=0;return
  }
  if(op==='gen'){genMode=x;return}
  if(op==='number'){genCount=+x;return}
  if(op==='create'){generate();return}
  if(op==='worn'){chooseBook(state.equipped,state.practice?.worn||'');return}
  if(op==='tab'){ui.scrollTop=0;focusSkill='';view=x==='mix'?'arts':'train';sub=x==='mix'?'learn':x;amount=1;stockOpen=false;protect=false}
  if(op==='protect'&&current()&&feeFor(current()))protect=!protect;
  if((op==='advanced'||op==='normal')&&!current()?.pending)advanced=op==='advanced';
  if(op==='path'&&group.branches[+x]){direction=+x;focusSkill=''}
  if(op==='manage'){stockOpen=!stockOpen;ui.scrollTop=0;return}
  if(op==='stock'&&stockOpen)saveStock();
  if(['equip','off','confirmwear','cancelwear'].includes(op)){equipAction(op);return}
  if(op==='selectrank'&&view==='tree'&&group.branches[matchPath()][1].includes(x))focusSkill=x;
  if(op==='rank')rankSkill(x,uid);
  if(op==='fruit'&&Object.hasOwn(rules.fruits,x)){fruit=x;amount=1}

  if(op==='minus')amount=Math.max(1,amount-1);
  if(op==='plus')amount=Math.min(plan().limit,amount+1);
  if(op==='max'){
   const p=plan();let n=Math.min(p.limit,p.train?Infinity:available().count);
   for(const [id,v] of p.cost)if(v)n=Math.min(n,Math.floor(qty(state.costs[id])/(v/p.n)));
   amount=Math.max(1,n)
  }
  if(['inspire','keep','drop'].includes(op))resolveWash(op);
  if(op==='preview'){
   const p=plan();

   if(p.error)throw Error(p.error);
   draft=signature(p)
  }
  if(['cancel','preview','study','goto'].includes(op))ui.scrollTop=0
 }
function handle(action){
  const [op,x,uid]=action.split('-');
  if(picker){pickerAction(op,x);return}
  if(mergeReceipt&&op!=='donemerge'||merge&&op!=='abortmerge'&&op!=='confirmmerge')return;
  if(op==='materials'||op==='choose'){openFusionPicker(op==='choose');return}
  if(op==='hint'){hint(x);return}
  const scrollY=view==='tree'&&['rank','selectrank'].includes(op)?ui.querySelector('.ta-pathgrid .ta-skilltray')?.scrollTop:0;
  status='';
  if(op==='basic'){ui.close();SG.panel('skills');return}
  if(op==='close'){ui.close();return}
  if(op!=='accept')draft='';
  try{
   if(books&&state.practice&&expireWashes()&&['drop','keep','inspire','confirmmerge','accept'].includes(op)){draft='';merge=null;render();return}
   if(['skills','tree','arts','train'].includes(op)){resetArt();view=op;ui.scrollTop=0}
   if(op==='job'&&ids.includes(x)){direction=null;state.job=x;setJob(x);persist()}
   if(op==='skill'&&group.spe.includes(x)){skillId=x;level=qty(state.levels[x])||1}
   if(op==='apply'){
    state.skills[state.job]=skillId;state.levels[skillId]=level;state.last[state.job]='skill';
    status=J[state.job]+'已选用'+findSkill(skillId)[1]+' '+level+' 级。';persist()
   }
   if(op==='branch'&&group.branches[+x]){direction=+x;
    state.branches[state.job]=group.branches[+x][0];state.last[state.job]='branch';
    status='已选择'+paths[state.job][+x]+'。';persist()
   }
   if(view!=='skills'&&!['train','arts'].includes(op))handleArts(op,x,uid);
   if(receipt||op==='goto'||op==='study'||op==='again')ui.scrollTop=0;
 }catch(e){status=e.message;draft=''}
  render();
  if(scrollY&&view==='tree'){const tray=ui.querySelector('.ta-pathgrid .ta-skilltray');if(tray)tray.scrollTop=scrollY}
  if(status||rankConfirm)ui.scrollTop=0;

 }
 async function open(which='skills'){
  mount();loadState();resetArt();const request=++token;status=unreadable?'存档无法读取，已停止写入。':'';view=which==='arts'?'arts':'skills';
  if(!ui.open){ui.innerHTML='<div class="ta-top">正在读取…<button type="button" data-do="close" aria-label="关闭">×</button></div>';ui.showModal()}
  try{
   if(!load)load=Promise.resolve(SG.data('records'));
   const r=await load;if(request!==token||!ui.open)return;
   xpTable=r.talentexp.slice(0,rules.cap).map(row=>Number(row[1]));
   direction=null;goal=0;
   if(xpTable.length!==rules.cap||xpTable.some((x,i)=>!valid(x)||(i&&x<=xpTable[i-1])))throw Error('经验表异常');
   books=new Map(lines(r.talentdata));recipes=new Map(lines(r.talentcomposite));setJob(state.job);
   if(!books.has(bookId))bookId=(books.has(state.selectedArt)&&state.selectedArt)||(books.has(state.equipped)&&state.equipped)||Array.from(books.keys()).find(k=>qty(state.owned[k]))||books.keys().next().value;
   copyID=copies(bookId).find(x=>x.uid===state.practice?.selected)?.uid||copies(bookId)[0]?.uid||"";
   try{upgradeShelf();expireWashes()}catch(e){status=e.message}
   if(current()?.pending){view='train';sub='insight'}
   render();ui.scrollTop=0
  }catch(e){
   load=null;ui.close();SG.notify('心法与奥义表载入失败，请重试。')
  }
 }
 loadState();
 return {open,active,jobs:J,job:()=>state.job,selectJob(k){if(ids.includes(k)&&k!==state.job){state.job=k;setJob(k);persist()}},close(){if(ui?.open)ui.close()}}
})();
