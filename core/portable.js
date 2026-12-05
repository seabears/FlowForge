'use strict';

// HTML is a transport envelope. Import only its inert JSON, never its markup.
function portableFormat(){
 const marker='<script id="flowforge-document" type="application/json">';
 const end='</'+'script>';
 function encode(chart,view=false,theme='dark'){
  const data=JSON.stringify({format:'flowforge/1',view,theme,chart});
  return marker+data.replace(/</g,'\\u003c')+end;
 }
 function parse(text){
  const start=text.indexOf(marker);
  const stop=text.indexOf(end,start+marker.length);
  if(start<0||stop<0)throw Error('FlowForge에서 저장한 HTML을 선택하세요.');
  const payload=JSON.parse(text.slice(start+marker.length,stop));
  if(payload?.format!=='flowforge/1'||payload.chart?.schemaVersion!==2||
     !Array.isArray(payload.chart.nodes)||!Array.isArray(payload.chart.edges)){
   throw Error('차트 데이터가 없거나 지원하지 않는 형식입니다.');
  }
  return payload;
 }
 return {encode,parse};
}
module.exports=portableFormat;
