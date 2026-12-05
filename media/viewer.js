'use strict';

// This function is the only executable code included in a downloaded chart.
function viewer(){
 const $=id=>document.getElementById(id);
 const data=JSON.parse($('flowforge-document').textContent);
 document.title=$('title').textContent=data.chart.name||'FlowForge';
 const svg=$('canvas'),layer=$('sheet'),bounds=layer.getBBox();
 let x=0,y=0,scale=1,start;
 function paint(){
  layer.setAttribute('transform',`translate(${x} ${y}) scale(${scale})`);
  $('percent').textContent=Math.round(scale*100)+'%';
 }
 function fit(){
  scale=Math.min(1.6,Math.max(1,svg.clientWidth-64)/Math.max(1,bounds.width),
   Math.max(1,svg.clientHeight-64)/Math.max(1,bounds.height));
  x=svg.clientWidth/2-(bounds.x+bounds.width/2)*scale;
  y=svg.clientHeight/2-(bounds.y+bounds.height/2)*scale;
  paint();
 }
 function zoom(by,cx=svg.clientWidth/2,cy=svg.clientHeight/2){
  const next=Math.max(.01,Math.min(6,scale*by));
  x=cx-(cx-x)*next/scale;y=cy-(cy-y)*next/scale;scale=next;paint();
 }
 $('fit').onclick=fit;$('in').onclick=()=>zoom(1.2);$('out').onclick=()=>zoom(1/1.2);
 svg.onpointerdown=e=>{
  if(e.button!==0)return;
  svg.setPointerCapture(e.pointerId);start={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
 };
 svg.onpointermove=e=>{
  if(start?.id!==e.pointerId)return;
  x=e.clientX-start.x;y=e.clientY-start.y;paint();
 };
 svg.onlostpointercapture=()=>{start=null};
 svg.addEventListener('wheel',e=>{
  e.preventDefault();const r=svg.getBoundingClientRect();
  zoom(e.deltaY>0?.9:1.1,e.clientX-r.left,e.clientY-r.top);
 },{passive:false});
 window.addEventListener('resize',fit);fit();

 // Only the newly opened, exact Pages origin may claim this transfer.
 const url=new URL('https://seabears.github.io/FlowForge/');
 const fallback='웹 FlowForge의 열기에서 이 HTML 파일을 선택하세요.';
 let child,token,timeout;
 const status=$('status');
 $('editChart').onclick=()=>{
  clearTimeout(timeout);
  token=crypto.randomUUID();
  url.searchParams.set('open',token);
  child=window.open(url.href,'_blank');
  status.textContent=child?'웹 편집기에 연결 중…':'팝업이 차단되었습니다. '+fallback;
  if(child)timeout=setTimeout(()=>{status.textContent='연결을 확인하세요. '+fallback},12000);
 };
 window.addEventListener('message',e=>{
  if(!child||e.origin!==url.origin||e.source!==child||e.data?.token!==token||
     e.data.type!=='flowforge-ready'||!e.ports[0])return;
  child=null;
  const port=e.ports[0],request=token;
  port.onmessage=answer=>{
   if(request!==token)return;
   clearTimeout(timeout);
   status.textContent=answer.data==='loaded'?'웹 편집기에서 열었습니다.':fallback;
   port.close();
  };
  port.postMessage(data.chart);
 });
}

// Build a static SVG snapshot using only drawing primitives and presentation
// attributes. Editor controls, event handlers, URLs and live selections stay out.
function makeViewer(data,viewer){
 const canvas=document.querySelector('#canvas');
 const allowed=new Set('g svg rect circle text title path line defs marker'.split(' '));
 const attrs=new Set('x y x1 y1 x2 y2 width height rx ry r cx cy d transform fill stroke stroke-width stroke-linejoin stroke-linecap stroke-dasharray font-size font-weight text-anchor paint-order viewBox refX refY markerWidth markerHeight orient'.split(' '));
 function copy(el){
  if(!allowed.has(el.localName)||el.matches('.port,.port-hit,.resize,.block-hitbox,.add-edge,.segment-drag-handle,.grip,[data-waypoint],.link path[stroke="transparent"],.block>rect[opacity=".65"]'))return '';
  const out=document.createElementNS('http://www.w3.org/2000/svg',el.localName);
  if(el.matches('.block,.link,.block-title'))out.setAttribute('class',el.classList[0]);
  if(el.id==='tip')out.id='tip';
  for(const {name,value} of el.attributes){
   if(!attrs.has(name)||/url\s*\(/i.test(value))continue;
   const val=value.startsWith('var(')?getComputedStyle(el).getPropertyValue(name):value;
   if(!/url\s*\(/i.test(val))out.setAttribute(name,val);
  }
  if(el.getAttribute('marker-end')==='url(#tip)')out.setAttribute('marker-end','url(#tip)');
  if(el.matches('text,title'))out.textContent=el.textContent;
  else for(const child of el.children){const item=copy(child);if(item)out.append(item)}
  return out;
 }
 const drawing=['defs','#groups','#links','#blocks'].map(q=>copy(canvas.querySelector(q)).outerHTML).join('');
 const bg=getComputedStyle(document.querySelector('#shell')).backgroundColor;
 const ink=getComputedStyle(document.body).color;
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-ff-view'; base-uri 'none'; form-action 'none'">
<title>FlowForge</title><style>
*{box-sizing:border-box}body{background:${bg};color:${ink};font:14px system-ui,sans-serif;display:flex;flex-direction:column;margin:0;height:100dvh}
header,nav{display:flex;gap:12px;align-items:center;padding:10px 18px;border-bottom:1px solid #8795aa55}
#title{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}button{cursor:pointer;color:inherit;background:transparent;font:inherit;border:0;border-radius:6px;padding:8px 12px}
button:hover{background:#7898bb40}#editChart{color:white;background:#2762c9;white-space:nowrap}
#canvas{flex:1;min-height:0;width:100%;touch-action:none;cursor:grab;user-select:none}#canvas:active{cursor:grabbing}
nav{justify-content:center;gap:4px;border-top:1px solid #8795aa55}#percent{min-width:54px;text-align:center}
#status:not(:empty){text-align:center;padding:6px;font-size:13px}@media(max-width:480px){header b{display:none}}
</style></head><body>
<header><b>◇ FlowForge</b><span id="title"></span><button id="editChart" title="온라인 FlowForge에서 편집">편집하기 ↗</button></header>
<div id="status" role="status"></div>
<svg id="canvas" xmlns="http://www.w3.org/2000/svg"><g id="sheet">${drawing}</g></svg>
<nav><button id="fit">전체 맞춤</button><button id="out" aria-label="축소">−</button><span id="percent"></span><button id="in" aria-label="확대">＋</button></nav>
${data}
<script nonce="ff-view">(${viewer.toString()})();</${'script'}></body></html>`;
}
module.exports={viewer,makeViewer};
