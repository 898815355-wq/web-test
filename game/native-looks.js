"use strict";
// One AV3 timeline references the exact, independently decoded package layers.
// Only the idle pages are available without local archives. The other actions
// use the matching directory-verified files; no selected file is sent out.
const NativeLooks=(()=>{
 const required=['hair','body','lhair']; // objects2, objects3, objects4
 const entries=new Map(),pending=new Map(),pages=new Map();
 let manifest,opening,ids;
 const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 const has=id=>!!manifest&&owns(manifest.sets,id);
 const connected=()=>required.every(cat=>ObjectLayers.connected(cat));
 const ready=id=>has(id)&&connected();
 const actions=id=>has(id)?Object.keys(manifest.sets[id][2]).map(Number):[];
 function info(id){
  if(!has(id))return null;
  const [av3,refs]=manifest.sets[id];
  const parts=Object.fromEntries(Object.entries(refs).map(([k,ref])=>[k,manifest.layers[ref][1]]));
  return {id,kind:id.split('_')[0],actions:actions(id),parts,av3}
 }
 async function bytes(name){
  const r=await fetch('./pkg/'+name+'.bin');
  if(!r.ok)throw Error('无法读取造型索引');
  const b=await r.arrayBuffer(),head=new Uint8Array(b,0,Math.min(2,b.byteLength));
  if(head[0]!==31||head[1]!==139)return b;
  if(typeof DecompressionStream!=='function')throw Error('请使用支持解压的新版浏览器');
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }
 function init(){
  if(!opening){
   opening=bytes('native-looks').then(data=>{
    const m=JSON.parse(new TextDecoder().decode(data));
    if(!Array.isArray(m.layers)||!Array.isArray(m.poses)||!m.sets)throw Error('造型索引无效');
    manifest=m;ids=Object.keys(m.sets);return ids.slice()
   }).catch(e=>{opening=null;throw e})
  }
  return opening
 }
 async function connect(files){
  const selected=Array.from(files||[]);
  const packages=await Promise.all(required.map(async cat=>{
   const idx=await ObjectLayers.resource(cat,'index.json');
   return [idx.pkgSize,cat]
  }));
  const bySize=new Map(packages),items=new Map();
  for(const file of selected){
   const cat=bySize.get(file.size);
   if(!cat)throw Error('请选择对应版本的 objects2.pkg、objects3.pkg 或 objects4.pkg');
   if(items.has(cat))throw Error('重复的 '+ObjectLayers.source(cat)+'.pkg');
   items.set(cat,file)
  }
  for(const [cat,file] of items)await ObjectLayers.register(cat,file);
  return required.filter(cat=>ObjectLayers.connected(cat)).map(cat=>ObjectLayers.source(cat)+'.pkg')
 }
 function page(id){
  if(pages.has(id)){
   const p=pages.get(id);pages.delete(id);pages.set(id,p);return p
  }
  // Each page covers 512 source layers. Entries are little-endian <BIII>.
  const task=bytes('native-clips/'+id).then(buf=>new DataView(buf));
  pages.set(id,task);
  if(pages.size>12)pages.delete(pages.keys().next().value);
  task.catch(()=>{if(pages.get(id)===task)pages.delete(id)});
  return task
 }
 async function decode(ref,a){
  const [cat,sid,pg,off,start,count,z,len]=manifest.layers[ref];
  const row=[0,sid,'','',0,pg,off,[[0,0,z,len]]];
  if(a===0)return ObjectLayers.getImage(cat,row,0);
  const view=await page(Math.floor(ref/512));
  for(let p=start;p<start+count*13;p+=13){
   if(view.getUint8(p)!==a)continue;
   row[7].push([a,view.getUint32(p+1,true),view.getUint32(p+5,true),view.getUint32(p+9,true)]);
   return ObjectLayers.getImage(cat,row,1)
  }
  throw Error('动作图层缺失')
 }
 function layer(ref,a){
  const key=ref+'/'+a;
  if(!pending.has(key)){
   const work=decode(ref,a);pending.set(key,work);
   const close=()=>pending.delete(key);work.then(close,close)
  }
  return pending.get(key)
 }
 async function compose(id,a){
  const [,refs,poses]=manifest.sets[id],timeline=manifest.poses[poses[a]];
  const parts=Object.entries(refs),pieces=await Promise.all(parts.map(([,ref])=>layer(ref,a)));
  const images=[],index=new Map();
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,total=0;
  for(let k=0;k<parts.length;k++){
   const slot=+parts[k][0],item=pieces[k];
   if(!item||item.frames.length!==timeline.length)throw Error('图层帧数不匹配');
   const [x,y,w,h]=item.box;
   left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x+w);bottom=Math.max(bottom,y+h);
   index.set(slot,[images.length,item]);images.push(...item.images)
  }
  const frames=timeline.map(([ms,order],i)=>{
   total+=ms;
   return [ms,order.map(slot=>{
    const [offset,item]=index.get(slot),[im,x,y]=item.frames[i][1][0];
    return [offset+im,x,y,slot]
   })]
  });
  return {images,frames,total,box:[left,top,right-left,bottom-top]}
 }
 function load(id,action=0){
  if(!has(id)){
   const absent={failed:true};absent.ready=Promise.resolve(absent);return absent
  }
  const a=+action&&ready(id)&&owns(manifest.sets[id][2],+action)?+action:0;
  const key=id+'/'+a;
  if(entries.has(key)){
   const rec=entries.get(key);
   if(!rec.failed||rec.retryAt>Date.now()){entries.delete(key);entries.set(key,rec);return rec}
  }
  const rec={};
  entries.set(key,rec);
  if(entries.size>48)entries.delete(entries.keys().next().value);
  rec.ready=compose(id,a).then(data=>Object.assign(rec,data)).catch(e=>{
   rec.failed=true;rec.retryAt=Date.now()+5000;rec.error=e.message;return rec
  });
  return rec
 }
 return {init,has,info,actions,load,connect,connected,ready}
})();
