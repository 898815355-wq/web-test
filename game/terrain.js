"use strict";
// Coordinates and segment types come from the .map files. Movement timing is local.
const Terrain=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function height(l,x){
  const [x0,y0,x1,y1]=l;
  return x0===x1||x<Math.min(x0,x1)||x>Math.max(x0,x1)?Infinity:y0+(x-x0)*(y1-y0)/(x1-x0)
 }
 const floors=(m,x)=>m.lines.filter(l=>l[4]===2||l[4]===4).map(l=>[height(l,x),l]).filter(([y])=>Number.isFinite(y));
 function near(m,x,y){
  return floors(m,x).sort(([a],[b])=>Math.abs(a-y)-Math.abs(b-y))[0]
 }
 function place(m,from,saved){
  const gate=m.gates.find(g=>g.target===from);
  let [x,y]=saved||(gate?gate.foot||[gate.x+gate.w/2,gate.y+gate.h/2]:m.mapRef[0]===m.id?m.mapRef.slice(1):[m.w/2,m.h]);
  x=clamp(x,5,m.w-10);
  const land=near(m,x,y);
  if(!land&&saved)return place(m,from);
  if(!land)throw Error('找不到地面');
  return {x,y:land[0],floor:land[1],vy:0,dir:1,climb:null,drop:0,run:false}
 }
 function door(m,p){
  return m.gates.find(g=>p.x>=g.x&&p.x<=g.x+g.w&&p.y>=g.y-5&&p.y<=g.y+g.h+5)
 }
 function ladder(m,p,dy){
  return m.lines.find(l=>l[4]===8&&Math.abs(p.x-l[0])<=20&&p.y>=Math.min(l[1],l[3])-(dy>0?22:-1)&&p.y<=Math.max(l[1],l[3])+(dy<0?38:-1))
 }
 function jump(p){
  if(!p.floor&&!p.climb)return;
  p.vy=-755;p.climb=p.floor=null;p.drop=0
 }
 function step(m,p,dx,dy,dt){
  if(dx)p.dir=dx;
  p.run=false;
  if(p.climb&&dx){p.climb=null;p.vy=0}
  if(!p.climb&&dy&&!dx&&p.vy>=0)p.climb=ladder(m,p,dy);
  if(p.climb){
   const l=p.climb,top=Math.min(l[1],l[3]),bottom=Math.max(l[1],l[3]);
   p.x=l[0];p.floor=null;p.vy=0;
   p.y=clamp(p.y+dy*208*dt,top,bottom);
   if((dy<0&&p.y===top)||(dy>0&&p.y===bottom)){
    const f=near(m,p.x,p.y);p.climb=null;
    if(f&&Math.abs(f[0]-p.y)<45){p.floor=f[1];p.y=f[0]}
   }
   return
  }
  if(p.floor&&dy>0&&p.drop===0&&floors(m,p.x).some(([y])=>y>p.y+12)){
   p.floor=null;p.vy=36;p.drop=.24;p.y+=3
  }
  p.drop=Math.max(0,p.drop-dt);
  if(p.floor&&!dx)return;
  const last=p.x;
  p.x=clamp(last+dx*285*dt,5,m.w-10);
  const ground=floors(m,p.x);
  if(p.floor){
   p.run=p.x!==last;
   let y=height(p.floor,p.x);
   if(Number.isFinite(y)){
    // Slopes meet the main floor above its baseline on several maps.
    const ramp=ground.find(([h,l])=>l[4]===4&&h<y&&y-h<=62&&
     ((dx>0&&l[1]>l[3]&&last<=l[0])||(dx<0&&l[1]<l[3]&&last>=l[2])));
    if(ramp&&dy>=0){p.y=ramp[0];p.floor=ramp[1]}else p.y=y;
    return
   }
   const f=near(m,p.x,p.y);
   if(f&&Math.abs(f[0]-p.y)<9){p.y=f[0];p.floor=f[1];return}
   p.floor=null;p.vy=0
  }
  p.vy=Math.min(p.vy+1520*dt,970);
  const y=p.y+p.vy*dt;
  if(p.vy>=0){
   const hit=ground.filter(([h,l])=>h>=p.y-(l[4]===4?5:.1)&&h<=y).sort(([a],[b])=>a-b)[0];
   if(hit){p.floor=hit[1];p.y=hit[0];p.vy=0;return}
  }
  p.y=y;
  if(p.y>m.h+120)Object.assign(p,place(m))
 }
 return {place,step,jump,door,ladder,near,clamp}
})();
