
'use strict';
// Run with Playwright available through NODE_PATH or the developer's node_modules.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const M=require('../core/model');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1360,height:820}});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.setDefaultTimeout(2500);
 await page.setContent('<!doctype html><html lang="ko"><body><div id="app"></div></body></html>');
 await page.evaluate(()=>{window.messages=[];window.acquireVsCodeApi=()=>({postMessage:m=>messages.push(structuredClone(m))})});
 await page.addStyleTag({path:'media/editor.css'});
 for(const file of ['media/model.js','core/features.js','media/editor.js'])await page.addScriptTag({path:file});
 const post=data=>page.evaluate(data=>window.dispatchEvent(new MessageEvent('message',{data})),data);
 const load=(document,theme='dark')=>post({type:'load',theme,document,filename:'control.flow.json'});
 const latest=()=>page.evaluate(()=>messages.filter(m=>m.type==='dirty').at(-1).document);
 const count=selector=>page.locator(selector).count();
 const click=selector=>page.locator(selector).first().click();
 const box=selector=>page.locator(selector).first().boundingBox();
 const shot=async name=>{
  if(!process.env.FLOWFORGE_SCREENSHOTS)return;
  fs.mkdirSync(process.env.FLOWFORGE_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:path.join(process.env.FLOWFORGE_SCREENSHOTS,name+'.png')});
 };

 // Render every block together, including the two VS Code theme variants.
 const palette=M.empty();
 const labels=['시작','종료','처리','조건','입출력','함수 호출','반복','하위 차트','자료형 변환'];
 const details=['흐름 시작','흐름 종료','total = total + 1','speed > 100','센서 값 읽기','update(value)','i < 10','초기화','i32 → f32'];
 const order=['start','end','process','condition','io','function','loop','subflow','conversion'];
 order.forEach((type,i)=>M.addNode(palette,type,2+(i%3)*10+(i<2?1:0),2+Math.floor(i/3)*6,{title:labels[i],description:details[i]}));
 for(const theme of ['dark','midnight','light','vscode','vscode-light']){
  await page.evaluate(light=>document.body.classList.toggle('vscode-light',light),theme==='vscode-light');
  await load(palette,theme==='vscode-light'?'vscode':theme);
  const colors=await page.evaluate(()=>[...document.querySelectorAll('.block')].map(block=>{
   const paint=sel=>getComputedStyle(block.querySelector(sel)).fill;
   const luminance=color=>{
    const [r,g,b]=color.match(/\d+/g).map(value=>value/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
   };
   const band=paint('.type-band'),ink=paint('.block-title');
   const [low,high]=[luminance(band),luminance(ink)].sort((a,b)=>a-b);
   return {band,contrast:(high+.05)/(low+.05)};
  }));
  assert.equal(new Set(colors.map(c=>c.band)).size,9);
  const min=Math.min(...colors.map(c=>c.contrast));
  console.log(theme,'minimum title contrast',min.toFixed(2));
  assert(min>=4.5);
  if(process.env.FLOWFORGE_SCREENSHOTS&&['dark','light'].includes(theme)){
   fs.mkdirSync(process.env.FLOWFORGE_SCREENSHOTS,{recursive:true});
   await page.locator('#blocks').screenshot({path:path.join(process.env.FLOWFORGE_SCREENSHOTS,'palette-'+theme+'.png')});
  }
 }
 await page.evaluate(()=>document.body.classList.remove('vscode-light'));

 await load(M.normalize(require('../examples/motor-current-v2.flow.json')).document);
 await shot('editor');
 // The handles must stay next to the canvas even when a sidebar scrolls.
 for(const left of [true,false]){
  const panel=left?'#library':'#props',rail=panel+'Rail';
  const r=await box(rail),p=await box(panel);
  assert(r.width<=18 && r.height>=44);
  assert(Math.abs(left?r.x-p.x-p.width:p.x-r.x-r.width)<1);
  assert(Math.abs(r.y+r.height/2-p.y-p.height/2)<1);
  await click(rail);
  assert.equal(await page.textContent(rail),left?'›':'‹');
  await click(rail);
  assert.equal(await page.textContent(rail),left?'‹':'›');
 }
 await page.waitForFunction(()=>document.querySelector('#props').offsetWidth===258);
 await page.locator('.link').first().locator('path').nth(1).dispatchEvent('pointerdown',{button:0,pointerId:1,clientX:310,clientY:300});
 const handle=await page.locator('[data-segment]').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()).sort((a,b)=>b.width+b.height-a.width-a.height)[0]);
 assert(handle);
 const hx=handle.x+handle.width/2,hy=handle.y+handle.height/2;
 const vertical=handle.width<handle.height;
 await page.mouse.move(hx,hy);await page.mouse.down();
 await page.mouse.move(hx+(vertical?44:0),hy+(vertical?0:44),{steps:7});await page.mouse.up();
 const route=Object.values((await latest()).layout.edges).find(e=>e.manualPath)?.manualPath;
 assert(route?.length>=5);
 assert.deepEqual(Object.values(M.normalize(await latest()).document.layout.edges).find(e=>e.manualPath).manualPath,route);
 assert(route.every((p,i)=>Number.isInteger(p.x)&&Number.isInteger(p.y)&&(!i||p.x===route[i-1].x||p.y===route[i-1].y)));
 await post({type:'canvasCommand',command:'toggleLock'});
 assert.equal(await count('.link.selected.locked'),1);
 assert.equal(await count('.link.selected [data-segment]'),0);
 await post({type:'canvasCommand',command:'toggleLock'});
 assert.equal(await count('.link.selected.editable'),1);
 const doc=M.empty();
 const start=M.addNode(doc,'start',6,1,{title:'시작'});
 const end=M.addNode(doc,'end',6,20,{title:'종료'});
 const edge={id:'original',kind:'flow',source:{nodeId:start.id,portId:'next'},target:{nodeId:end.id,portId:'in'},label:'시작 경로'};
 doc.edges.push(edge);
 await load(doc);
 const plus=page.locator('circle.add-edge');
 await plus.hover({force:true});
 const pos=await plus.boundingBox();
 await page.mouse.move(pos.x+10,pos.y+10);
 await page.mouse.click(pos.x+pos.width/2,pos.y+pos.height/2);
 assert.equal(await count('[data-quick=start],[data-quick=end]'),0);
 await click('[data-quick=process]');
 const edited=await latest();
 assert.equal(edited.edges.length,2);assert.equal(edited.nodes.length,3);
 assert.equal(edited.edges[0].label,edge.label);
 await click('header [data-action=undo]');assert.deepEqual((await latest()).edges,doc.edges);
 await click('header [data-action=redo]');assert.equal((await latest()).nodes.length,3);
 await load({...doc,edges:[{...edge,locked:true}]});assert.equal(await count('.add-edge'),0);
 await load({...doc,edges:[]});
 const port=await box('.port.output'),shell=await box('#shell');
 const drag=async()=>{
  await page.mouse.move(port.x+port.width/2,port.y+port.height/2);await page.mouse.down();
  await page.mouse.move(shell.x+shell.width*.68,shell.y+shell.height*.46,{steps:8});await page.mouse.up();
 };
 await drag();await page.waitForSelector('#quick:visible');await shot('connect');
 await page.keyboard.press('Escape');assert.equal(await count('.block'),2);
 await drag();await page.fill('#quickSearch','조건');await page.keyboard.press('Enter');
 const connected=await latest();
 assert.equal(connected.nodes.at(-1).type,'condition');assert.equal(connected.edges[0].source.nodeId,start.id);
 assert.equal(connected.edges[0].target.nodeId,connected.nodes.at(-1).id);
 assert.ok(Number.isInteger(connected.layout.nodes[connected.nodes.at(-1).id].x));
 await click('header [data-action=undo]');assert.equal((await latest()).edges.length,0);
 await click('header [data-action=redo]');await click('header [data-action=save]');
 const saved=await page.evaluate(()=>messages.filter(m=>m.type==='save').at(-1).document);
 await load(saved);assert.equal(await count('.block'),3);
 saved.edges.push(edge);
 await load(saved);
 const issues=M.problems(saved);
 assert.equal(issues.find(i=>i.edgeIds)?.nodeId,start.id);
 await post({type:'validated',issues});await click('#issueRows button:not([disabled])');
 assert.equal(await count('.link.selected'),2);assert.equal(await count('.block.selected'),1);
 await shot('diagnostics');
 await click('#closeIssues');
 await page.keyboard.press('F2');await page.fill('#rename','새 이름');await page.keyboard.press('Enter');
 assert.equal((await latest()).nodes[0].title,'새 이름');
 await load(M.empty(),'light');
 await page.locator('#canvas').dblclick({position:{x:140,y:140}});
 await click('[data-quick=process]');await page.fill('#rename','입력 확인');await page.keyboard.press('Enter');
 assert.equal((await latest()).nodes[0].title,'입력 확인');
 await page.locator('.block-title').dblclick();
 await page.waitForSelector('#rename');
 await page.keyboard.press('Escape');
 assert.equal(await count('#quick:visible'),0);
 await page.keyboard.press('Escape');
 await page.locator('[data-tool=condition]').click();
 assert.equal(await count('.block'),2);
 await page.locator('header [data-action=undo]').click();
 assert.equal(await count('.block'),1);
 for(const width of [600,760,1024]){
  await page.setViewportSize({width,height:720});
  assert(await page.evaluate(()=>document.querySelector('header').scrollWidth<=innerWidth));
  if(width<=760){
   for(const panel of ['#library','#props']){
    await click(panel+'Rail');
    assert(await page.isVisible(panel));
    await click(panel+'Rail');
    assert(!await page.isVisible(panel));
   }
   await click('#leftToggle');assert(await page.isVisible('#library'));
   await click('#rightToggle');assert(!await page.isVisible('#library'));assert(await page.isVisible('#props'));
   await click('#rightToggle');assert(!await page.isVisible('#props'));
  }
 }
 await shot('light');assert.deepEqual(errors,[]);
 console.log('PASS editor interactions, history, validation, save/load, narrow layouts');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
