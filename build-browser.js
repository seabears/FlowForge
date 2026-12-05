'use strict';
// Bundle the existing editor into one offline file. No build dependencies.
const fs=require('node:fs');
const portableFormat=require('./core/portable');
const {viewer,makeViewer}=require('./media/viewer');
const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
const sample=JSON.parse(read('examples/shipping.flow.json'));
const editor=read('media/editor.js')
 .replace('if(!conflict&&!saved)save()','/* Browser exports are manual. */')
 .replace('<span id="filename"', '<button id="newChart">새 차트</button><button id="openChart">열기</button><span id="filename"')
 .replace(/<button class="primary" data-action="save".*?<\/button>/,`
  <div id="exportControls">
   <button class="primary" data-action="save" title="오프라인 보기 · 웹에서 편집 (Ctrl+S)">HTML 저장</button>
   <button id="formatToggle" aria-expanded="false" aria-controls="formats" aria-label="다른 형식으로 저장">▾</button>
   <div id="formats" hidden>
    <button id="exportHtml">HTML 저장 <small>오프라인 보기 · 웹 편집</small></button>
    <button id="exportJson">JSON 저장 <small>차트 데이터 · .flow.json</small></button>
   </div>
  </div>
`)
 .replace('✓ 저장됨','✓ 열림').replace('✓ 저장됨','↓ 다운로드 요청됨')
 .replace("window.addEventListener('message',e=>{const m=e.data;","window.addEventListener('message',e=>{if(e.source)return;const m=e.data;");

// Fail the build if a webview change breaks the standalone file controls.
if(!editor.includes('id="openChart"')||!editor.includes('id="newChart"')||!editor.includes('id="exportJson"')||
   editor.includes('if(!conflict&&!saved)save()')){
 throw new Error('Check the browser toolbar and manual save integration.');
}

function browserHost(format,makeViewer,viewer){
 const model=window.FlowModel;
 const initial=JSON.parse(document.getElementById('flowforge-document').textContent);

 let current,filename,dirty=false;
 const post=data=>window.dispatchEvent(new MessageEvent('message',{data}));
 const notice=message=>post({type:'notice',message});
 function load(raw,name){
  const data=model.normalize(raw).document;
  model.problems(data);
  current=data;filename=name;dirty=false;
  post({type:'load',filename,document:data,theme:document.documentElement.dataset.theme||initial.theme||'dark',history:{past:[],future:[]}});
  document.title=filename+' · FlowForge';
 }
 const canSwitch=()=>!dirty||confirm('저장하지 않은 변경 내용을 버리고 다른 차트를 열까요?');
 function ready(){
  const picker=document.createElement('input');
  picker.type='file';picker.accept='.html,.htm,.json';
  picker.onchange=async()=>{
   const file=picker.files[0];if(!file)return;
   try{
    const text=(await file.text()).replace(/^\uFEFF/,'');
    const raw=/\.html?$/i.test(file.name)?format.parse(text).chart:JSON.parse(text);
    if(!Array.isArray(raw?.nodes)||!Array.isArray(raw?.edges))throw Error('nodes와 edges가 필요합니다.');
    if(canSwitch())load(raw,file.name);
   }catch(error){notice('파일을 열 수 없습니다. '+error.message)}
  };
  document.querySelector('#openChart').onclick=()=>{picker.value='';picker.click()};
  document.querySelector('#newChart').onclick=()=>{if(canSwitch())load(model.empty(),'new.flow.json')};
  const menu=document.querySelector('#formats'),toggle=document.querySelector('#formatToggle');
  function showFormats(open){
   menu.hidden=!open;
   toggle.setAttribute('aria-expanded',String(open));
  }
  toggle.onclick=()=>showFormats(menu.hidden);
  document.addEventListener('click',e=>{if(!toggle.contains(e.target))showFormats(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){showFormats(false);toggle.focus()}});
  document.querySelector('#exportHtml').onclick=()=>download(current);
  document.querySelector('#exportJson').onclick=()=>download(current,'json');
  load(initial.chart,'shipping.flow.json');
  // A one-shot channel binds a new editor tab to the viewer that opened it.
  const token=new URL(location.href).searchParams.get('open');
  if(window.opener&&/^[0-9a-f-]{36}$/.test(token)){
   const channel=new MessageChannel();
   const port=channel.port1;
   const timer=setTimeout(()=>{port.close();notice('파일을 받지 못했습니다. 열기에서 HTML을 선택하세요.')},15000);
   port.onmessage=event=>{
    clearTimeout(timer);
    try{
     const chart=event.data;
     if(dirty||chart?.schemaVersion!==2||!Array.isArray(chart.nodes)||!Array.isArray(chart.edges))throw Error('차트를 열 수 없습니다.');
     load(chart,(chart.name||'FlowForge')+'.html');
     port.postMessage('loaded');
    }catch(error){notice(error.message);port.postMessage('failed')}
    finally{port.close()}
   };
   // file:// has an opaque origin. This greeting contains no chart data.
   window.opener.postMessage({type:'flowforge-ready',token},'*',[channel.port2]);
   window.opener=null;
   history.replaceState(null,'',location.pathname);
  }
 }
 function download(chart,kind='html'){
  const html=kind==='html';
  const data=html?makeViewer(format.encode(chart,true,document.documentElement.dataset.theme),viewer):JSON.stringify(chart,null,2);
  const stem=(chart.name||filename||'FlowForge').replace(/(?:\.flow)?\.(json|html?)$/i,'')
   .replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().slice(0,100)||'FlowForge';
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type:html?'text/html;charset=utf-8':'application/json'}));
  link.download=stem+(html?'.html':'.flow.json');link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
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
// Only the full web app includes the editor engine.
function makePage(css,code,data){
 return `<!doctype html><html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-ff-local'; base-uri 'none'; form-action 'none'">
<title>FlowForge</title><style id="editorStyle">${css}</style></head><body><div id="app"></div>
${data}
<script nonce="ff-local">${code}</${'script'}></body></html>`;
}
const css=`${read('media/editor.css')}
[data-action="compare"],[data-action="text"],[data-action="openSource"],[data-action="link"],[data-action="createSubflow"],[data-action="openVSCodeSettings"],[data-action="openKeybindings"]{display:none!important}
@media(max-width:790px){header .brand,header i{display:none}}
@media(max-width:570px){header{overflow-x:auto}#more div{position:fixed;top:48px;right:5px}}
#exportControls{display:flex;position:relative}
#exportControls .primary{border-radius:6px 0 0 6px;padding-inline:10px}
#formatToggle{border-radius:0 6px 6px 0;border-left:1px solid #ffffff55;background:#2664cd;color:white;padding-inline:6px}
#formats{position:absolute;right:0;top:calc(100% + 5px);background:var(--popup-bg);padding:5px;border:1px solid var(--line);border-radius:9px;box-shadow:0 10px 24px #0004}
#formats button{display:block;width:100%;text-align:left}
#formats small{display:block;color:var(--muted);font-weight:400}
@media(max-width:570px){#formats{position:fixed;top:48px;right:6px}}

`;
const wrap=source=>'(()=>{'+source+'\n})();';
const code=[
 wrap('const module={exports:{}};\n'+read('core/model.js')+'\nwindow.FlowModel=module.exports;'),
 wrap(read('core/features.js')),
 '('+browserHost.toString()+')(('+portableFormat.toString()+')(),'+makeViewer.toString()+','+viewer.toString()+');',
 wrap(editor)
].join('\n').replace(/<\/script/gi,'<\\/script');
fs.writeFileSync('FlowForge.html',makePage(css,code,portableFormat().encode(sample)));
