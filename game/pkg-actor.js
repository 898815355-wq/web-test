"use strict";
// AV3 layers use the cropped frame's anchor. Render in file order and keep each frame's duration.
const PkgActor=(()=>{
 const ids=ClientRoster;
 const sheets=new Map();
 function sheet(url){
  if(sheets.has(url))return sheets.get(url);
  const promise=(async()=>{
   const res=await fetch('./pkg/'+url+'.bin');
   if(!res.ok)throw Error(url);
   const data=await new Response(res.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
   const start=new DataView(data).getUint32(0,true)+4;
   const [clips,sizes]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,start-4)));
   const size=sizes.reduce((s,[w,h])=>s+w*h,0);
   const stride=(data.byteLength-start)/size;
   if(stride!==2&&stride!==4)throw Error('图层长度异常');
   const raw=new Uint8Array(data);let pos=start;
   const hair=new Set();
   if(url.startsWith('mix/peanut-'))for(const [,frames]of Object.values(clips))for(const [,layers]of frames)for(const [i,,,slot]of layers)if(slot===0)hair.add(i);
   const images=sizes.map(([w,h],index)=>{
    const im=document.createElement('canvas');im.width=w;im.height=h;
    const cx=im.getContext('2d'),img=cx.createImageData(w,h),p=img.data;
    if(stride===4){p.set(raw.subarray(pos,pos+p.length));pos+=p.length}
    else for(let i=0;i<p.length;i+=4,pos+=2){
     const lo=raw[pos],hi=raw[pos+1];
     p[i]=(hi&15)*17;p[i+1]=(lo>>4)*17;p[i+2]=(lo&15)*17;p[i+3]=(hi>>4)*17;
    }
    if(hair.has(index))for(let i=0;i<p.length;i+=4){p[i+1]=Math.floor(p[i+1]*.898);p[i+2]=Math.floor(p[i+2]*.886)}
    cx.putImageData(img,0,0);return im
   });
   return {clips,images}
  })();
  sheets.set(url,promise);
  const clear=()=>{if(sheets.get(url)===promise)sheets.delete(url)};
  promise.then(clear,clear);
  return promise
 }
 const cache=new Map();
 const extras=new Map();
 function register(rows){for(const set of rows)extras.set(set.id,set.actions)}
 const known=id=>id==='peanut'||ids.includes(id);
 function key(id,n){return id+'/'+String(n).padStart(2,'0')}
 function load(id,n=0){
  const extra=extras.get(id);
  if(extra&&!extra.includes(+n))n=extra[0];
  const acts=id==='peanut'?[0,3,5,6,7,22,23,24,25,26,58,59]:PackedActions[id];
  if(acts&&!acts.includes(+n))n=0;
  const k=key(id,n);
  if(cache.has(k)){const r=cache.get(k);cache.delete(k);cache.set(k,r);return r}
  const rec={};
  if(typeof fetch==='undefined')return rec;
  const p=id.startsWith('ghost_')?'ghost/'+id.slice(6)+'0000':'actor/'+k;
  cache.set(k,rec);
  const ghost=id.startsWith('ghost_')&&typeof ClientSouls!=='undefined'&&ClientSouls[id.slice(6)]?.[n];
  const url=id==='peanut'&&[25,26,58,59].includes(+n)?'mix/peanut-cast':extra?'actors3/'+id+'-'+n:ghost?'souls/'+ghost[0]:acts?'mix/'+id+'-'+(+n===0?0:1):null;
  const source=url?sheet(url).then(({clips,images})=>{
   const [box,frames]=clips[ghost?0:n];
   return {images,frames,box}
  }):fetch('./pkg/'+p+'.json').then(r=>{if(!r.ok)throw new Error('无法读取 '+k);return r.json()});
  rec.ready=source.then(async d=>{
   const imgs=d.images||await Promise.all(d.png.map(s=>new Promise((ok,no)=>{
    const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src='data:image/png;base64,'+s
   })));
   rec.images=imgs;rec.frames=d.frames;rec.box=d.box;
   rec.total=d.frames.reduce((a,b)=>a+Math.max(1,b[0]),0);
   if(cache.size>48)for(const [name,cached] of cache){
    if(cache.size<=40)break;
    if(name!==k&&cached.images)cache.delete(name)
   }
   return rec
  }).catch(()=>{rec.failed=true;setTimeout(()=>{if(cache.get(k)===rec)cache.delete(k)},5000);return rec});
  return rec
 }
 function frameAt(r,ms){
  let t=Math.max(ms,0)%r.total;
  for(let i=0;i<r.frames.length;i++){t-=Math.max(1,r.frames[i][0]);if(t<0)return i}
  return 0
 }
 function show(ctx,r,index,x,y,scale,dir=1){
  ctx.save();
  // Match map sampling at fractional sizes. Keep integer magnification pixel aligned.
  const matrix=ctx.getTransform?.(),sx=scale*(matrix?.a||1),sy=scale*(matrix?.d||1);
  ctx.imageSmoothingEnabled=scale<1||Math.abs(sx-Math.round(sx))>.004||Math.abs(sy-Math.round(sy))>.004;
  ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale*dir,scale);
  for(const [im,dx,dy] of r.frames[index][1])ctx.drawImage(r.images[im],dx,dy);
  ctx.restore()
 }
 function name(id){return (id.startsWith('male')?'男':'女')+' · '+id.split('_')[1]}
 return {ids,known,load,show,frameAt,name,register}
})();
