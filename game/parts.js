"use strict";
// objects2.pkg through objects4.pkg store independent zlib payloads. No scripts are interpreted.
async function readSG(response){
 if(!response.ok)throw Error('资源文件读取失败');
 const data=await response.arrayBuffer();
 const magic=new Uint8Array(data,0,2);
 if(magic[0]!==31||magic[1]!==139)return JSON.parse(new TextDecoder().decode(data));
 return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
function absoluteOffsets(rows){
 let end=0;
 for(const row of rows)for(const clip of row[7]){
  clip[1]+=end;end=clip[1]+clip[2]
 }
 return rows
}
const ObjectLayers=(()=>{
 const fourth={lhair:'发型 lhair',jawel:'饰物 jawel',ojawel:'饰物 ojawel',lhand:'左手',rhand:'右手',lweapon:'左手武器',rweapon:'右手武器'};
 const titles={body:'身体',hair:'发型',face:'脸部',back:'背部',dbody:'下装',foot:'鞋',...fourth},kinds=['男','女','怪物','NPC','A'];
 const chunks=new Map(),indexes=new Map(),local=new Map();
 const source=cat=>cat==='body'?'objects3':Object.prototype.hasOwnProperty.call(fourth,cat)?'objects4':'objects2';
 const connected=cat=>local.has(source(cat));
 function resource(cat,name,bin=false){
  const compact=!bin&&name===cat+'.json';
  const key='./pkg/'+source(cat)+'/'+(compact?cat+'.bin':name);
  const m=bin?chunks:indexes;
  if(!m.has(key)){
   if(m.size>=12)m.delete(m.keys().next().value);
   m.set(key,fetch(key).then(r=>{
    if(!r.ok)throw new Error('文件读取失败');
    return bin?r.arrayBuffer():compact?readSG(r).then(absoluteOffsets):r.json()
   }).catch(e=>{m.delete(key);throw e}))
  }
  return m.get(key)
 }
 async function register(cat,file){
  const idx=await resource(cat,'index.json'),name=source(cat);
  if(file.size!==idx.pkgSize)throw Error('文件大小与本版 '+name+'.pkg 不符');
  const directory=await file.slice(idx.offset).arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',directory)),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==idx.directoryHash)throw Error('目录校验不符，请选择原来的 '+name+'.pkg');
  local.set(name,file)
 }
 // Two original names use the literal '0' instead of '00'. Do not normalize them.
 const actionName=a=>typeof a==='string'?a:String(a).padStart(2,'0');
 function path(r,a){return r[3]+actionName(r[7][a][0])+r[2]+'.gsn'}
 function pixels(bytes,firstOnly=false){
  const dv=new DataView(bytes),u=n=>dv.getUint32(n,true),i=n=>dv.getInt32(n,true);
  if(bytes.byteLength<64||u(0)!==0x1a465151||u(4)!==0x474d4944||u(8)!==65541||u(20)!==1)throw Error('图像头不匹配');
  const n=u(16),cw=u(24),ch=u(28);
  if(!cw&&!ch&&bytes.byteLength===64+n*36)return null;
  if(!(n>0&&n<=4096&&cw>0&&ch>0&&cw<=16384&&ch<=16384))throw Error('图像尺寸异常');
  let p=56,images=[],frames=[],total=0,left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(let j=0;j<n;j++){
   const x=u(p),y=u(p+4),w=u(p+8),h=u(p+12),pitch=u(p+16),fmt=u(p+20);
   p+=24;const end=p+h*pitch,dx=-i(end),dy=-i(end+4),ms=u(end+8);
   let layers=[];
   if(w&&h){
    if(fmt!==1||w+x>cw||y+h>ch||w*2!==pitch||w*h>2000000||end+12>bytes.byteLength)throw Error('帧数据异常');
    const img=document.createElement('canvas');img.width=w;img.height=h;
    const ctx=img.getContext('2d'),out=ctx.createImageData(w,h),dest=out.data;
    for(let k=p,jj=0;k<end;k+=2){
     const p16=dv.getUint16(k,true);
     dest[jj++]=((p16>>8)&15)*17;dest[jj++]=((p16>>4)&15)*17;dest[jj++]=(p16&15)*17;dest[jj++]=(p16>>12)*17
    }
    ctx.putImageData(out,0,0);layers=[[images.length,dx,dy,0]];images.push(img);
    left=Math.min(left,dx);top=Math.min(top,dy);right=Math.max(right,dx+w);bottom=Math.max(bottom,dy+h)
   }
   frames.push([ms,layers]);total+=ms;p=end+12;
   if(firstOnly&&layers.length)break
  }
  if(!firstOnly&&(p+12!==bytes.byteLength||u(p)!==n))throw Error('帧数不匹配');
  if(!images.length)return null;
  return {images,frames,box:[left,top,right-left,bottom-top],total}
 }
 async function getImage(cat,row,index,thumb=false){
  const [,offset,z,len]=row[7][index],file=local.get(source(cat));let buf;
  if(index===row[4]&&row[5]>=0){
   const pack=await resource(cat,cat+'-'+row[5]+'.bin',true);
   buf=pack.slice(row[6],row[6]+z)
  }else if(file)buf=await file.slice(offset,offset+z).arrayBuffer();
  else throw Error('请先选择本机的 '+source(cat)+'.pkg');
  if(buf.byteLength!==z||len<=0||len>67108864)throw Error('资源长度异常');
  if(typeof DecompressionStream!=='function')throw Error('请使用支持解压的新版浏览器');
  const reader=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const out=new Uint8Array(len);let pos=0;
  while(true){
   const {value,done}=await reader.read();if(done)break;
   if(pos+value.length>len){await reader.cancel();throw Error('数据长度不符')}
   out.set(value,pos);pos+=value.length
  }
  if(pos!==len)throw Error('资源未完整载入');
  return pixels(out.buffer,thumb)
 }
 function mount(){
  const gen=epoch;
  content.innerHTML=heading('角色图层','29,012 组 · 876,971 个文件')+
   '<div class="line partsbar">'+select('partCat',Object.entries(titles),'部位')+
   select('partSex',[],'人物类型')+
   '<input id="partQuery" type="search" placeholder="查找图层编号" aria-label="图层编号"></div>'+stage()+
   '<div class="line localbar"><label id="partLabel" class="btn" for="partFile" tabindex="0">读取其他动作</label><input id="partFile" type="file" accept=".pkg" hidden><small id="partMsg"></small></div>';
  $('#lookfor')?.remove();$('#browse')?.remove();
  const screen=$('#screen'),picks=$('#picks'),status=$('#status'),identity=$('#identity'),origin=$('#origin'),sel=$('#action'),pause=$('#pause'),step=$('#step'),msg=$('#partMsg');
  $('#choices').insertAdjacentHTML('beforeend','<div class="row"><button id="partPrev">上一页</button><small id="partCount"></small><button id="partNext">下一页</button></div>');
  const prev=$('#partPrev'),next=$('#partNext'),query=$('#partQuery'),sex=$('#partSex'),category=$('#partCat');
  let page=0,batch=0,req=0,cat='',records=[],chosen=null,rec=null,start=0,frame=0,playing=!matchMedia('(prefers-reduced-motion:reduce)').matches;
  const active=()=>epoch===gen;
  const describe=r=>kinds[r[0]]+' '+r[1]+r[2]+(r[9]||'');
  const linked=()=>connected(cat);
  const available=r=>r[5]>=0||linked();
  function message(){
   const name=source(cat)+'.pkg';
   $('#partLabel').textContent=(linked()?'重新选择 ':'选择 ')+name;
   msg.textContent=linked()?'已连接本机 '+name+'，可按编号切换动作。':
    (cat==='body'?'男、女、A 可直接预览。查看怪物、NPC 或其他动作需选择本机 '+name+'。':'每组可直接看一个动作。选择本机 '+name+' 可查看其余动作。')+'文件只在浏览器中读取。'
  }
  function clear(){
   cancelAnimationFrame(raf);rec=null;req++;screen.getContext('2d').clearRect(0,0,screen.width,screen.height);
   pause.disabled=step.disabled=true
  }
  function paint(t){
   if(!rec||!active())return;
   if(playing)frame=PkgActor.frameAt(rec,t-start);
   drawFit(screen,rec,frame,rec.box);
   const title='第 '+(frame+1)+' / '+rec.frames.length+' 帧　'+rec.frames[frame][0]+' ms';
   if(status.textContent!==title)status.textContent=title;
   if(playing&&rec.frames.length>1)raf=requestAnimationFrame(paint)
  }
  async function play(){
   clear();if(!chosen)return;
   const row=chosen,j=+sel.value,seq=req;
   origin.textContent=source(cat)+'.pkg　·　'+path(row,j)+(row[8].length?'　·　haridefine.txt 表编号 '+row[8].join('、'):'');
   if(!available(row)){status.textContent='请选择本机 '+source(cat)+'.pkg 预览';return}
   status.textContent='正在载入…';
   try{
    const img=await getImage(cat,row,j);
    if(!active()||seq!==req)return;
    if(!img){status.textContent='原文件无图像';return}
    rec=img;frame=0;start=performance.now();pause.disabled=step.disabled=rec.frames.length<=1;
    pause.textContent=playing?'暂停':'播放';paint(start)
   }catch(e){if(seq===req)status.textContent='无法显示图层，'+e.message}
  }
  function choose(row){
   chosen=row;identity.textContent=titles[cat]+' · '+describe(row);
   for(const el of picks.children)el.setAttribute('aria-pressed',String(el._row===row));
   const a=row[7],indices=linked()?a.map((_,j)=>j):[row[4]];
   sel.innerHTML=options(indices.map(j=>[j,'动作 '+actionName(a[j][0])]));
   sel.value=String(row[4]);sel.disabled=indices.length===1;
   play()
  }
  function list(preferred){
   const id=++batch,q=query.value.trim().toLowerCase(),code=sex.value;
   const rows=records.filter(r=>(!code||r[0]===+code)&&(!q||describe(r).toLowerCase().includes(q)));
   const n=Math.max(1,Math.ceil(rows.length/12));page=Math.max(0,Math.min(page,n-1));const group=rows.slice(page*12,page*12+12);
   prev.disabled=page===0;next.disabled=page===n-1;
   $('#partCount').textContent=rows.length+' 组　'+(page+1)+' / '+n;
   picks.replaceChildren();
   const initial=group.includes(preferred)&&available(preferred)?preferred:group.find(available);
   if(!initial){
    clear();chosen=null;origin.textContent='';sel.replaceChildren();sel.disabled=true;identity.textContent=titles[cat];
    status.textContent=group.length?'请选择本机 '+source(cat)+'.pkg 预览':'没有匹配的编号'
   }
   for(const row of group){
    const el=document.createElement('button');el.className='thumb';el._row=row;
    el.innerHTML=(available(row)?'<canvas aria-hidden="true"></canvas>':'<small>需本机包</small>')+'<span>'+esc(describe(row))+'</span>';el.onclick=()=>choose(row);picks.append(el)
   }
   if(initial)choose(initial);
   const queue=Array.from(picks.children).filter(el=>available(el._row));
   async function fill(){
    while(queue.length&&active()&&id===batch){
     const el=queue.shift(),r=el._row;
     try{
      const img=await getImage(cat,r,r[4],true);
      if(el.isConnected&&img)drawFit(el.firstChild,img,img.frames.length-1,img.box)
     }catch{el.title='图像暂时无法读取'}
    }
   }
   for(let i=0;i<3;i++)fill()
  }
  async function open(){
   const target=category.value;clear();batch++;records=[];cat=target;chosen=null;page=0;
   sex.innerHTML=options([['','全部']]);sex.disabled=true;
   identity.textContent=titles[cat];origin.textContent='';sel.replaceChildren();sel.disabled=true;message();
   picks.replaceChildren();status.textContent='正在载入目录…';
   try{
    const rows=await resource(target,target+'.json');
    if(active()&&target===cat){
     const types=new Set(rows.map(r=>r[0]));
     sex.innerHTML=options([['','全部'],...kinds.map((s,i)=>[i,s]).filter(([i])=>types.has(i))]);
     sex.disabled=types.size<2;records=rows;list()
    }
   }
   catch{if(active()&&target===cat)status.textContent='图层目录暂时无法读取'}
  }
  $('#partFile').onchange=async e=>{
   const file=e.target.files[0],target=cat;if(!file)return;
   try{await register(target,file);if(!active()||source(target)!==source(cat))return;message();list(chosen)}
   catch(err){if(active()&&source(target)===source(cat))msg.textContent=err.message}finally{e.target.value=''}
  };
  document.querySelector('.localbar label').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#partFile').click()}};
  sel.onchange=play;category.onchange=()=>{query.value='';sex.value='';open()};
  prev.onclick=()=>{page--;list()};next.onclick=()=>{page++;list()};
  query.oninput=sex.onchange=()=>{page=0;list()};
  pause.onclick=()=>{if(!rec)return;cancelAnimationFrame(raf);playing=!playing;pause.textContent=playing?'暂停':'播放';start=performance.now()-rec.frames.slice(0,frame).reduce((v,x)=>v+x[0],0);paint(performance.now())};
  step.onclick=()=>{if(!rec)return;playing=false;cancelAnimationFrame(raf);pause.textContent='播放';frame=(frame+1)%rec.frames.length;paint(0)};
  window.onresize=()=>{if(!playing)paint(0)};
  open()
 }
 return {mount,pixels,register,getImage,path,resource,source,connected}
})();
