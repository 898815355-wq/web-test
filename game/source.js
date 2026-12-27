"use strict";
const $=s=>document.querySelector(s),content=$('#content');
const names={actor:'角色动作',parts:'角色图层',skills:'技能心法',equip:'装备打造',sets:'套装灵魄',ghost:'元神外观',soul:'元神配置',beast:'灵兽',arts:'转职奥义',mix:'副职配方',quests:'任务',icons:'界面图像',maps:'地图',more:'其他原表'};
const types={player:'角色',mon:'怪物',npc:'NPC'};
const subtitles={0:'站立',2:'行走',3:'跑动',5:'跳跃',6:'攀爬',7:'受击',8:'倒地',9:'倒地',10:'防御'};
const labels=['','武器','头部','上装','护手','下装','鞋','首饰','材料','面具','打造卷'];
const root='./pkg/',pathOf=n=>root+'ui/'+n+'.png';
let actors,tables,ui,minis,mapFiles,tab,epoch=0,raf=0;
const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const heading=(s,d='')=>'<div class="row"><h2>'+esc(s)+'</h2><small>'+esc(d)+'</small></div>';
const options=items=>items.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('');
function talk(ids){return '<article class="board notes"><h3>客户端对话</h3>'+ids.map(id=>'<p><b>'+id+'</b>'+esc(tables.talk[id]).replace(/\/C48(.*?)\/C45/g,'<strong>$1</strong>')+'</p>').join('')+'<div class="file">res/txt/event/talkmessage.txt</div></article>'}
function label(id){
 if(PkgActor.known(id))return PkgActor.name(id);
 const [key,v]=id.split('_');
 return ({female:'女',male:'男',mon:'怪物',npc:'NPC',ghost:'元神'})[key]+' '+v
}
function stage(){
 return '<div class="split"><section class="board"><div class="stage"><canvas id="screen" aria-label="逐帧预览"></canvas><span id="identity"></span></div><div class="controls"><div class="line"><select id="action" aria-label="动作编号"></select><button id="pause">暂停</button><button id="step">下一帧</button></div><div class="row" style="margin:0"><span id="status"></span><a id="try" class="btn" hidden>试穿</a></div></div></section><div id="choices"><div class="line" id="kinds"></div><input type="search" id="lookfor" autocomplete="off" placeholder="输入编号筛选" aria-label="筛选编号"><div id="picks"></div><div id="browse"><button id="earlier">上一页</button><span id="numbers"></span><button id="later">下一页</button></div></div></div><div class="file" id="origin"></div>'
}
function drawFit(canvas,r,i,b){
 const ratio=Math.min(3,window.devicePixelRatio||1),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
 if(w<1||h<1)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);
 const large=canvas.id==='screen';
 let f=Math.min(w*.92/b[2],h*(large?.78:.94)/b[3],ratio*(large?3:1));
 if(f>1.3)f=Math.floor(f);
 PkgActor.show(ctx,r,i,w/2-f*(b[0]+b[2]/2),h*(large?.54:.5)-f*(b[1]+b[3]/2),f)
}
function gallery(ghost=false){
 const here=epoch,picks=$('#picks'),screen=$('#screen'),sel=$('#action'),pause=$('#pause'),step=$('#step'),status=$('#status');
 const source=ghost?Object.entries(ui.ghosts).map(([n,actions])=>({id:'ghost_'+n,kind:'ghost',actions})):actors.sets;
 let selected,playing=!matchMedia('(prefers-reduced-motion:reduce)').matches,request=0,start=0,frame=0,record;
 function render(t){
  if(here!==epoch||!record)return;
  if(playing)frame=PkgActor.frameAt(record,t-start);
  drawFit(screen,record,frame,record.box);
  const line='第 '+(frame+1)+' / '+record.frames.length+' 帧　'+record.frames[frame][0]+' ms';
  if(status.textContent!==line)status.textContent=line;
  if(playing)raf=requestAnimationFrame(render)
 }
 function toggle(){
  if(!record)return;
  playing=!playing;pause.textContent=playing?'暂停':'播放';cancelAnimationFrame(raf);
  start=performance.now()-record.frames.slice(0,frame).reduce((s,r)=>s+r[0],0);
  render(performance.now())
 }
 pause.onclick=toggle;
 step.onclick=()=>{if(!record)return;if(playing)toggle();frame=(frame+1)%record.frames.length;render(0)};
 async function play(){
  const req=++request,a=+sel.value;
  cancelAnimationFrame(raf);record=null;screen.getContext('2d').clearRect(0,0,screen.width,screen.height);
  status.textContent='正在载入…';pause.textContent=playing?'暂停':'播放';
  const n=selected.id;
  $('#origin').textContent=ghost?'res/ghost/'+n.slice(6)+'000'+a+'.gso　·　ghostavator.txt　'+tables.ghost.find(r=>r[0]===n.slice(6)).join(' '):'avatar/prority/'+n+'.av3　·　'+(selected.facePackage?'objects2.pkg 面部 1015　·　':'')+Object.keys(selected.parts).map(k=>actors.partNames[k]).join(' / ');
  if(ghost&&ClientSouls[n.slice(6)]){
   const src=ClientSouls[n.slice(6)][a][1];
   $('#origin').textContent=src+'.pkg　·　'+$('#origin').textContent.replace(n.slice(6)+'000',n.slice(6).padStart(4,'0')+'000')
  }else if(!ghost&&selected.av3){
   const [k,file]=selected.av3;
   $('#origin').textContent=(k==='combo'?'combineUpdate0':k)+'.pkg　·　'+file+'　·　'+Object.keys(selected.parts).map(k=>actors.partNames[k]||k).join(' / ')
  }
  if(selected.paths?.[a]){
   const [k,file]=selected.paths[a];
   $('#origin').textContent+='　·　'+(k==='combo'?'combineUpdate0':k)+'.pkg　·　'+file
  }
  const rec=await PkgActor.load(n,a).ready;
  if(req!==request||here!==epoch)return;
  if(!rec?.images){status.textContent='加载失败，请重新选择';return}
  record=rec;frame=0;start=performance.now();render(start)
 }
 sel.onchange=play;
 function choose(set){
  const old=sel.value;
  selected=set;
  for(const button of picks.children)button.setAttribute('aria-pressed',String(set.id===button.dataset.id));
  sel.innerHTML=options(set.actions.map(n=>[n,(ghost?'图像 ':'动作 ')+String(n).padStart(2,'0')+'　'+(ghost?'':subtitles[n]||actors.actionNames[n]||'')]));
  if(old&&set.actions.includes(+old))sel.value=old;
  $('#identity').textContent=label(set.id);$('#try').hidden=!PkgActor.known(set.id);$('#try').href='./#wardrobe/'+set.id;
  play()
 }
 let active='',page=0;
 const query=$('#lookfor'),prev=$('#earlier'),next=$('#later');
 query.oninput=()=>group(active);
 prev.onclick=()=>group(active,page-1);next.onclick=()=>group(active,page+1);
 function group(g,num=0){
  if(g!==active)query.value='';
  active=g;const find=query.value.trim().toLowerCase();

  const list=source.filter(s=>g==='player'?PkgActor.known(s.id):s.kind===g);
  if(g==='player')list.sort((a,b)=>PkgActor.ids.indexOf(a.id)-PkgActor.ids.indexOf(b.id));
  for(const el of $('#kinds').children)el.setAttribute('aria-pressed',String(el.value===g));
  picks.replaceChildren();
  const match=list.filter(s=>!find||s.id.includes(find)||label(s.id).includes(find));
  const max=Math.max(1,Math.ceil(match.length/12));page=Math.max(0,Math.min(max-1,num));
  const visible=match.slice(page*12,page*12+12);
  prev.disabled=page===0;next.disabled=page===max-1;
  $('#numbers').textContent=match.length+' 组　'+(page+1)+' / '+max;
  if(!visible.length){
   cancelAnimationFrame(raf);request++;record=null;
   screen.getContext('2d').clearRect(0,0,screen.width,screen.height);
   $('#identity').textContent='';$('#origin').textContent='';$('#try').hidden=true;
   sel.replaceChildren();status.textContent='没有匹配的编号';return
  }
  visible.forEach(set=>{
   const btn=document.createElement('button');btn.className='thumb';btn.dataset.id=set.id;
   btn.innerHTML='<canvas aria-hidden="true"></canvas><span>'+esc(label(set.id))+'</span>';picks.append(btn);
   btn.onclick=()=>choose(set);
  });
  choose(visible[0]);
  const queue=Array.from(picks.children);
  async function fill(){
   while(queue.length&&here===epoch){
    const btn=queue.shift();if(!btn.isConnected)break;
    const r=await PkgActor.load(btn.dataset.id,0).ready;
    if(r.images&&btn.isConnected)drawFit(btn.firstChild,r,Math.max(0,r.frames.findIndex(f=>f[1].length)),r.box)
   }
  }
  for(let i=0;i<3;i++)fill()
 }
 if(!ghost)for(const [key,name] of Object.entries(types)){
  const btn=document.createElement('button');btn.value=key;btn.textContent=name;btn.onclick=()=>group(key);$('#kinds').append(btn)
 }
 group(ghost?'ghost':'player');
 window.onresize=()=>{if(!playing&&here===epoch&&record)render(0)}
}
function searchPage(fields,filter){
 content.insertAdjacentHTML('beforeend','<div class="line" id="searchbar">'+fields+'<input type="search" aria-label="搜索名称或编号" placeholder="搜索名称或编号" id="key"></div><div id="results"></div><div class="row"><button id="back">上一页</button><span id="count"></span><button id="next">下一页</button></div>');
 let pg=0;
 const render=()=>{
  const [s,file,img]=filter($('#key').value.trim().toLowerCase()),limit=img?36:15,total=Math.max(1,Math.ceil(s.length/limit));pg=Math.max(0,Math.min(pg,total-1));
  const slice=s.slice(pg*limit,(pg+1)*limit);
  $('#count').textContent=s.length+' 条　'+(pg+1)+' / '+total;
  $('#back').disabled=pg===0;$('#next').disabled=pg+1===total;
  const body=img?slice.map(([r,i])=>'<button class="icon" data-i="'+i+'"><img loading="lazy" src="'+pathOf(i+'-0')+'" alt=""><span>'+esc(r[0].split('/').pop().split('.')[0])+'</span></button>').join(''):slice.map(detailsRow).join('');
  $('#results').innerHTML=(img?'<div id="images">':'<div class="board">')+(body||'<p class="notes">没有匹配的记录</p>')+'</div><div class="file">'+esc(file)+'</div>';
  if(img)for(const b of document.querySelectorAll('button.icon'))b.onclick=()=>{
   const i=+b.dataset.i,[path,w,h,n]=ui.icons[i];
   $('#iname').textContent=w+' × '+h+' px　'+n+' 帧';$('#ipath').textContent=path;
   $('.frames').innerHTML=Array.from({length:n},(_,k)=>'<img alt="第 '+(k+1)+' 帧" src="'+pathOf(i+'-'+k)+'">').join('');
   $('#viewer').showModal()
  }
 };
 $('#searchbar').oninput=()=>{pg=0;render()};
 for(const [id,delta] of [['#back',-1],['#next',1]])$(id).onclick=()=>{pg+=delta;render();$('#searchbar').scrollIntoView({block:'start'})};
 render()
}
function select(id,items,label){return '<select aria-label="'+label+'" id="'+id+'">'+options(items)+'</select>'}

function skillPage(){
 const data=ClientSkills,byNumber=new Map(data.dhtalentskilldata.map(r=>[r[1],r[2]]));
 const rows=new Map(data.spe_skilldata.map(r=>[r[0],r]));
 const jobs=[['1','剑侍'],['3','阴阳士']];
 content.innerHTML=heading('技能心法','心法与转职奥义');
 searchPage(select('career',jobs,'职业')+select('branch',[[0,'心法'],[1,'奥义'],[2,'心法等级原表']],'类别'),q=>{
  const group=data.groups.find(g=>g.job===($('#career').value||'1'));
  const mode=+$('#branch').value;
  const src=k=>data.sources[k].pkg+'　'+data.sources[k].path;
  const selected=data.spe_indexdata.filter(r=>group.spe.includes(r[0]));
  const filter=rs=>rs.filter(r=>r.flat(2).join(' ').toLowerCase().includes(q));
  if(mode===1){
   const rr=group.branches.flatMap(([branch,ids])=>ids.map(id=>[id,byNumber.get(id)||('#'+id),branch,[branch,id]]));
   return [filter(rr),src('talentlayout')+'　'+src('dhtalentskilldata')]
  }
  if(mode===2){
   const rr=selected.flatMap(r=>r.slice(7).filter(n=>+n&&rows.has(n)).map(n=>[n,r[1],'#'+r[0],rows.get(n)]));
   return [filter(rr),src('spe_skilldata')]
  }
  return [filter(selected.map(r=>[r[0],r[1],'心法',r,{lines:[r[2]]}])),src('spe_indexdata')]
 })
}
function run(){
 cancelAnimationFrame(raf);window.onresize=null;epoch++;
 const key=location.hash.slice(1);tab=Object.hasOwn(names,key)?key:'actor';
 $('#nav').innerHTML=Object.entries(names).map(([k,v])=>'<a href="#'+k+'" '+(k===tab?'class="on" aria-current="page"':'')+'>'+v+'</a>').join('');
 window.scrollTo(0,0);
 if(tab==='skills'){skillPage();return}
 if(originalPage(tab))return;
 if(tab==='actor'){
  content.innerHTML=heading('角色动作',actors.sets.length+' 组资源 · '+actors.summary.actions+' 个动作')+stage();gallery()
 }else if(tab==='parts'){ObjectLayers.mount()
 }else if(tab==='ghost'){
  content.innerHTML=heading('元神外观',Object.keys(ui.ghosts).length+' 个编号 · '+Object.values(ui.ghosts).reduce((v,r)=>v+r.length,0)+' 组图像')+stage()+talk([4115,4116,4124,5273]);gallery(true)
 }else if(tab==='equip'){
  content.innerHTML=heading('装备打造',tables.equip.length.toLocaleString('en-US')+' 条记录 · 点开查看原始字段');
  const material=new Map(tables.equip.filter(r=>r[20]==='5'&&r[21]!=='0').map(r=>[r[21],r[5]]));
  const craft=r=>{
   const lines=r[20]==='8'?[10,12,14,16].filter(i=>+r[i]&&+r[i+1]).map(i=>(material.get(r[i])||'材料 #'+r[i])+' × '+r[i+1]):[];
   if(r[20]==='8'&&material.get(r[23]))lines.push('打造卷　'+material.get(r[23]));
   return [r[0],r[5],(labels[r[2]]||r[2])+(+r[4]&&+r[2]<7?' · '+r[4]+' 级':''),r,{lines}]
  };
  searchPage(select('item',labels.map((t,i)=>[i,t||'全部类别']),'类别')+select('level',[[0,'全部档位'],...[...new Set(tables.equip.map(r=>+r[4]))].filter(x=>x>0).sort((a,b)=>a-b).map(x=>[x,x+' 级'])],'档位'),q=>{
   const part=+$('#item').value,level=+$('#level').value;
   return [tables.equip.filter(r=>(!part||+r[2]===part)&&(!level||+r[4]===level)&&(r[5].includes(q)||r[0].includes(q)||r[21]===q)).map(craft),'res/txt/public/item/ecskilldata.txt']
  })
 }else if(tab==='icons'){
  content.innerHTML=heading('界面图像',ui.icons.length+' 个图像文件');
  searchPage(select('kind',[['/showitemimage/','炫装大图'],['/icon/item/','物品'],['/main/target/','目标头像'],['/avatarbg/','角色背景'],['/newtalk/','对话图片'],['','全部']],'资源目录'),q=>[ui.icons.map((r,i)=>[r,i]).filter(([r])=>r[0].includes($('#kind').value)&&r[0].toLowerCase().includes(q)),'res/uires/version04',true])
 }else if(tab==='maps'){
  content.innerHTML=heading('地图索引','1,571 条记录 · '+Object.keys(minis).length+' 个文件名附小地图');
  searchPage(select('has',[[0,'全部地图'],[2,'有小地图'],[1,'有地图文件']],'地图文件'),q=>{
   const list=[];
   for(const r of tables.maps){
    const file=r[1].toLowerCase(),mini=minis[file],has=mapFiles[file],mode=+$('#has').value;
    if(mode===1&&!has||mode===2&&!mini||!r.slice(0,4).join(' ').toLowerCase().includes(q))continue;
    list.push([r[0],r[2],r[6]+' × '+r[7]+(mini?' · 图':''),[r[1],has||'未找到地图文件',r[3]==='0'?'':r[3]],mini?{photo:'./pkg/minis/'+mini[0],lines:[mini[3]+'　'+mini[1]+' × '+mini[2]]}:undefined])
   }
   return [list,'res/txt/mapdata.txt']
  })
 }else{
  content.innerHTML=heading('其他原表','点开查看原始字段');
  const keys={magic:'anima/animamagicatt',random:'item/equiprandattdata',ghost:'assistant/ghostavator',misc:'general/jobtransfermisc'};
  searchPage(select('data',Object.keys(keys).map(k=>[k,keys[k].split('/')[1]+'.txt']),'配置表'),q=>{
   const key=$('#data').value;return [tables[key].filter(r=>r.join(' ').includes(q)).map(r=>[r[0],key==='magic'?r[1]:r.slice(1,4).join('　'),key==='magic'?r[2]:r.length+' 列',r]),'res/txt/public/'+keys[key]+'.txt']
  })
 }
}
Promise.all(['mix/roster','tables','ui','minis/index','minis/maps','actors3/index','records'].map(k=>{
 const binary=k==='tables'||k==='records';
 return fetch(root+k+(binary?'.bin':'.json')).then(r=>binary?readSG(r):r.json())
})).then(all=>{[actors,tables,ui,minis,mapFiles]=all;
 initRecords(all[6]);const extra=all[5];
 PkgActor.register(extra.sets);
 actors.sets.push(...extra.sets);
 actors.summary.actions+=extra.summary.actions;actors.summary.frames+=extra.summary.frames;
 for(const [id,actions] of Object.entries(ClientSouls))ui.ghosts[id]=Object.keys(actions).map(Number);
 window.addEventListener('hashchange',run);run()}).catch(()=>{content.textContent='资料暂时无法载入，请刷新页面重试。'})
