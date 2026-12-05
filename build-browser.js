'use strict';
// Bundle the existing editor into one offline file. No build dependencies.
const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const sample=JSON.parse(read('examples/shipping.flow.json'));
const editor=read('media/editor.js')
 .replace('if(!conflict&&!saved)save()','/* Browser exports are manual. */')
 .replace('<span id="filename"', '<button id="newChart">새 차트</button><button id="openChart">열기</button><span id="filename"')
 .replace('>저장</button>','>파일 저장</button>')
 .replace('✓ 저장됨','✓ 열림').replace('✓ 저장됨','↓ 다운로드 요청됨')
 .replace("window.addEventListener('message',e=>{const m=e.data;","window.addEventListener('message',e=>{if(e.source)return;const m=e.data;");

// Fail the build if a webview change breaks the standalone file controls.
if(!editor.includes('id="openChart"')||!editor.includes('id="newChart"')||
   editor.includes('if(!conflict&&!saved)save()')){
 throw new Error('Check the browser toolbar and manual save integration.');
}

function browserHost(example){
 const model=window.FlowModel;
 let current,filename,dirty=false;
 const post=data=>window.dispatchEvent(new MessageEvent('message',{data}));
 const notice=message=>post({type:'notice',message});
 function load(raw,name){
  const data=model.normalize(raw).document;
  model.problems(data);
  current=data;filename=name;dirty=false;
  post({type:'load',filename,document:data,theme:document.documentElement.dataset.theme||'dark',history:{past:[],future:[]}});
  document.title=filename+' · FlowForge';
 }
 const canSwitch=()=>!dirty||confirm('저장하지 않은 변경 내용을 버리고 다른 차트를 열까요?');
 function ready(){
  const picker=document.createElement('input');
  picker.type='file';picker.accept='.json';
  picker.onchange=async()=>{
   const file=picker.files[0];if(!file)return;
   try{
    const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
    if(!Array.isArray(raw?.nodes)||!Array.isArray(raw?.edges))throw Error('nodes와 edges가 필요합니다.');
    if(canSwitch())load(raw,file.name);
   }catch(error){notice('파일을 열 수 없습니다. '+error.message)}
  };
  document.querySelector('#openChart').onclick=()=>{picker.value='';picker.click()};
  document.querySelector('#newChart').onclick=()=>{if(canSwitch())load(model.empty(),'new.flow.json')};
  load(example,'shipping.flow.json');
 }
 function download(chart){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(chart,null,2)],{type:'application/json'}));
  link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  dirty=false;post({type:'saved',document:chart});notice('다운로드 폴더에서 파일을 확인하세요.');
 }
 window.acquireVsCodeApi=()=>({postMessage(m){
  switch(m.type){
   case 'ready':queueMicrotask(ready);break;
   case 'dirty':current=m.document;dirty=true;break;
   case 'save':download(m.document);break;
   case 'validate':post({type:'validated',issues:model.problems(m.document)});break;
   case 'canvasFocus':case 'updateGridSettings':case 'updateThemeSetting':case 'updatePanelSettings':break;
   default:notice('이 기능은 VS Code 확장에서 사용할 수 있습니다.');
  }
 }});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 document.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&key==='s'){e.preventDefault();download(current);return}
  if(ctrl&&key==='o'){e.preventDefault();document.querySelector('#openChart').click();return}
  if(!e.target.closest('#shell'))return;
  const command=ctrl?({z:e.shiftKey?'redo':'undo',y:'redo',c:'copy',v:'paste',d:'duplicate',g:e.shiftKey?'ungroup':'group'})[key]:({delete:'delete',escape:'escape',q:'toggleLock'})[key];
  if(command){e.preventDefault();post({type:'canvasCommand',command})}
 });
}
const script=code=>`<script nonce="ff-local">(()=>{${code.replace(/<\/script/gi,'<\\/script')}\n})();</script>`;
fs.writeFileSync('FlowForge.html',`<!doctype html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-ff-local'; base-uri 'none'; form-action 'none'">
<title>FlowForge</title><style>${read('media/editor.css')}
[data-action="compare"],[data-action="text"],[data-action="openSource"],[data-action="link"],[data-action="createSubflow"],[data-action="openVSCodeSettings"],[data-action="openKeybindings"]{display:none!important}
@media(max-width:790px){header .brand,header i{display:none}}
@media(max-width:570px){header{overflow-x:auto}#more div{position:fixed;top:48px;right:5px}}
</style></head><body><div id="app"></div>
${script('const module={exports:{}};\n'+read('core/model.js')+'\nwindow.FlowModel=module.exports;')}
${script(read('core/features.js'))}
${script('('+browserHost.toString()+')('+JSON.stringify(sample)+');')}
${script(editor)}</body></html>`);
