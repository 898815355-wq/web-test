"use strict";
// Visuals only. The field, class, book and quest data remain owned by their original modules.
const Scene58=(()=>{
 const by=id=>document.getElementById(id);
 let lastMap=null,lastQuery='',lastPlace='',refreshAt=-1,viewWidth=0,viewHeight=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const crisp=n=>Math.abs(n-Math.round(n))<.004;
 const small=()=>window.innerWidth<560;
 const text=(el,s)=>{if(el&&el.textContent!==s)el.textContent=s};
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 function view(w,h,d,m){
  viewWidth=w;viewHeight=h;
  const minZoom=m?Math.max(w/m.w,h/m.h):0;
  let z=w<h?clamp(w/388,.78,1):clamp(h/805,.77,1.55);
  if(w>=h&&h>=463&&h<=852)z=1;
  if(w<h&&w>=365)z=clamp(w/570,1,1.25);
  // Use integral source pixels when possible. Preserve enough field on short screens.
  const grid=Math.max(1,Math.round(z*d))/d;
  if(Math.abs(z-grid)<.075&&h/grid>403&&w/grid>=350)z=grid;
  z=Math.max(minZoom,z);
  return [Math.min(m?.w||Infinity,Math.round(w/z)),Math.min(m?.h||Infinity,Math.round(h/z))]
 }
 function framing(){
  const folded=by('rail').hidden;
  return [viewWidth<560&&viewHeight>viewWidth&&!folded ? .399 : .50,
   viewHeight<=465 ? .625 : viewWidth<560 ? .61 : .656]
 }
 function refresh(m,p,t){
  const place=Math.round(p.x)+', '+Math.round(p.y);
  if(place!==lastPlace){lastPlace=place;text(by('coords58'),place)}
  if(lastMap===m&&t<refreshAt)return;
  refreshAt=t+350;
  const role=Talent.active();
  text(by('job58'),[role.job,role.style].filter(Boolean).join(' · '));
  text(by('book58'),role.book||'未装备');
  by('outfit').title=['角色外观',role.job,role.style,role.book].filter(Boolean).join(' · ');
  const mark=Tasks.pin();
  const query=mark?.map===m.id?mark.name:'';
  if(lastMap===m&&lastQuery===query)return;
  lastQuery=query;lastMap=m;
  by('area').classList.toggle?.('long58',by('mapName').textContent.length>4);
  const group=by('landmarks58');
  if(!group?.replaceChildren)return;
  group.replaceChildren();
  for(const u of Field.actors){
   const el=document.createElement('i');el.className=u.name===query?'goal58':'';
   el.style.left=(100*u.x/m.w)+'%';el.style.top=(100*u.y/m.h)+'%';
   group.append(el)
  }
 }
 function shade(c,x,y,r){
  if(!c.createRadialGradient)return;
  c.save();c.translate(Math.round(x),Math.round(y)-1);c.scale(1,.235);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,'#190f0aba');g.addColorStop(.5,'#25110968');g.addColorStop(1,'#34220e00');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
 }
 const family='"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
 function label(c,s,x,y,ink,px,bg='#10202a'){
  c.font='900 '+px+'px '+family;c.textAlign='center';c.lineJoin='round';c.lineWidth=3;
  c.strokeStyle=bg;c.fillStyle=ink;c.strokeText(s,x,y);c.fillText(s,x,y)
 }
 function plaque(c,sx,sy,hero,name,dy){
  if(!c.createLinearGradient)return false;
  c.save();c.translate(sx,sy);
  const enamel=(x,y,w,h,a,b,rim)=>{
   const fill=c.createLinearGradient(0,y,0,y+h);fill.addColorStop(0,a);fill.addColorStop(1,b);
   c.fillStyle='#120d0bd4';c.fillRect(x-1,y-1,w+2,h+2);c.fillStyle=fill;c.fillRect(x,y,w,h);
   c.strokeStyle=rim;c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-1)
  };
  if(hero==='peanut'){
   const y=dy-27;
   const g=c.createLinearGradient(-56,0,56,0);
   for(const [at,col] of [[0,'#fff1b300'],[.20,'#f8ce6596'],[.5,'#fff6caed'],[.8,'#f8ce6596'],[1,'#fff1b300']])g.addColorStop(at,col);
   c.fillStyle=g;c.fillRect(-56,y-14,112,20);
   for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.fillStyle='#8f4f10';c.fillRect(30,y-5,14,2);
    c.translate(39,y-4);c.rotate(Math.PI/4);c.fillRect(-3,-3,6,6);
    c.fillStyle='#ffe16c';c.fillRect(-2,-2,4,4);c.restore()
   }
   label(c,'盖世无双',0,y+1,'#fffbde',14,'#422113')
  }
  const py=small()?9:11;
  enamel(-51,py,102,20,'#5d8984d9','#183335e6','#9adfc4');
  enamel(-52,py-1,22,22,'#136199','#142544','#f1c469');
  label(c,'蜀',-41,py+15,'#ffe16b',14,'#151231');
  label(c,name,10,py+15,'#fffef4',14,'#061520');
  c.restore();return true
 }
 // Draw labels in front of sprites. Reserve the player's titles before laying out other actors.
 function tags(c,items,p,x,y,w,h,t,head){
  const mx=Math.round(p.x-x),my=Math.round(p.y-y);
  const taken=[[mx-53,my+6,mx+53,my+35],[mx-46,my+head-46,mx+46,my+head-17],[mx-24,my+head-7,mx+24,my-6]];
  const topEdge=(viewHeight<425?14:16);
  for(const item of items){
   const {name,sx,sy,mark,npc,focus}=item;
   const px=npc?15:13,half=Math.ceil((name.length*px)/2)+4;
   const cx=clamp(sx,half,w-half);
   let bottom=Math.round(sy);
   if(sx<-half||sx>w+half||sy<-6||sy>h+55)continue;
   for(let k=0;k<5;k++){
    const clash=taken.find(([l,top,r,b])=>cx+half>=l&&cx-half<=r&&bottom>=top&&bottom-px-2<=b);
    if(!clash)break;
    bottom=clash[1]-5
   }
   bottom=Math.max(topEdge,bottom);
   taken.push([cx-half,bottom-px-1,cx+half,bottom+3]);
   label(c,name,cx,bottom,npc?'#8dff9e':focus?'#fff175':'#ffe0ac',px,npc?'#0c281a':'#221515');
   if(mark&&bottom>=33){
    const dy=reduced?.matches?0:Math.round(Math.sin(t/310)*2);
    label(c,mark,cx,bottom-21+dy,mark==='?'?'#96f4ff':'#ffea33',25,'#41230c')
   }
  }
 }
 return {view,framing,refresh,shade,plaque,tags,crisp}
})();
