'use strict';
// Run after node build-browser.js with Playwright and Chrome available.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const format=require('../core/portable')();
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({offline:true,viewport:{width:1280,height:820}});
  const errors=[];
  async function open(file){
   const p=await context.newPage();
   p.setDefaultTimeout(3500);
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.resolve(file)).href);
   await p.waitForSelector('.block');
   return p;
  }
  async function save(p,action){
   const [dl]=await Promise.all([p.waitForEvent('download'),action()]);
   return {name:dl.suggestedFilename(),bytes:fs.readFileSync(await dl.path())};
  }
  async function importFile(p,name,buffer){
   const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.click('#openChart')]);
   await picker.setFiles({name,mimeType:name.endsWith('.html')?'text/html':'application/json',buffer});
  }
  const page=await open('FlowForge.html');
  const data=structuredClone(require('../examples/shipping.flow.json'));
  data.name='배송비 & 내 차트';
  data.nodes[0].title='주문 </script> <script>window.unsafe=true</script>';
  data.extensions.myField={keep:true};
  await importFile(page,'demo.flow.json',Buffer.from(JSON.stringify(data)));
  await page.waitForFunction(()=>document.title.startsWith('demo.flow.json'));
  const html=await save(page,()=>page.click('header [data-action=save]'));
  assert(html.name.endsWith('.html'));
  assert(!/FlowModel|acquireVsCodeApi|function simulator|function inspector/.test(html.bytes.toString()));
  console.log('Viewer bytes',html.bytes.length);
  assert.deepEqual(format.parse(html.bytes.toString()).chart,data);
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'flowforge-test-'));
  const saved=path.join(dir,'chart.html');
  fs.writeFileSync(saved,html.bytes);
  const offline=await open(saved);
  assert(await offline.isVisible('#editChart'));
  assert.equal(await offline.locator('.block').count(),7);
  assert(!await offline.isVisible('#library'));
  assert(!await offline.evaluate(()=>window.unsafe));
  await offline.locator('#canvas').dblclick({position:{x:20,y:30}});
  assert(!await offline.isVisible('#quick'));
  assert.equal(await offline.locator('.link').count(),7);
  const before=await offline.innerText('#percent');
  await offline.click('#in');assert.notEqual(before,await offline.innerText('#percent'));
  if(!process.env.FLOWFORGE_LIVE){
   await context.route('https://seabears.github.io/FlowForge/**',route=>route.fulfill({
    contentType:'text/html',body:fs.readFileSync('FlowForge.html')
   }));
  }
  await context.setOffline(false);
  const [web]=await Promise.all([offline.waitForEvent('popup'),offline.click('#editChart')]);
  web.setDefaultTimeout(10000);
  web.on('pageerror',err=>errors.push(err.message));
  await web.waitForFunction(()=>document.title.startsWith('배송비 & 내 차트.html'));
  assert.equal(web.url(),'https://seabears.github.io/FlowForge/');
  assert.equal(await web.locator('.block').count(),7);
  assert(!await web.evaluate(()=>window.unsafe));
  await web.locator('.block-title').first().dblclick();
  await web.fill('#rename','다시 편집한 차트');
  await web.keyboard.press('Enter');
  const second=await save(web,()=>web.keyboard.press('Control+s'));
  assert(second.name.endsWith('.html'));
  assert(Math.abs(second.bytes.length-html.bytes.length)<1000);
  const edited=format.parse(second.bytes.toString()).chart;
  assert.equal(edited.nodes[0].title,'다시 편집한 차트');
  const extra=Buffer.from('<script>window.unsafe=true</script>');
  await importFile(page,'copy.html',Buffer.concat([second.bytes,extra]));
  await page.waitForFunction(()=>document.title.startsWith('copy.html'));
  assert(!await page.evaluate(()=>window.unsafe));
  await page.click('#formatToggle');
  const json=await save(page,()=>page.click('#exportJson'));
  assert(json.name.endsWith('.flow.json'));
  assert.deepEqual(JSON.parse(json.bytes),edited);
  console.log('PASS offline viewer, web handoff, HTML resave, JSON round trip');
  // Measure the rendered SVG points against the origin and period of the CSS grid.
  const checkGrid=async style=>{
   const result=await page.evaluate(style=>{
    window.dispatchEvent(new MessageEvent('message',{data:{type:'gridConfig',mode:'on',style}}));
    const shell=document.querySelector('#shell'),css=getComputedStyle(shell),rect=shell.getBoundingClientRect();
    const step=parseFloat(css.backgroundSize),offset=style==='dots'?step/2:.5;
    const origin=[rect.left+parseFloat(css.backgroundPositionX)+offset,rect.top+parseFloat(css.backgroundPositionY)+offset];
    const points=[...shell.querySelectorAll('.blockbox,.port')].flatMap(el=>{
     const b=el.getBoundingClientRect();
     return el.matches('.port')?[[b.x+b.width/2,b.y+b.height/2]]:[[b.x,b.y],[b.right,b.bottom]];
    });
    const errors=points.flatMap(pt=>pt.map((v,i)=>{
     const delta=v-origin[i];return Math.abs(delta-step*Math.round(delta/step));
    }));
    return {count:points.length,max:Math.max(...errors),image:css.backgroundImage.slice(0,15)};
   },style);
   assert(result.count>20);assert(result.image.startsWith(style==='dots'?'radial':'linear'));
   assert(result.max<.01,JSON.stringify(result));
   console.log(style,result.count,'points, max offset',result.max.toFixed(4),'px');
  };
  await checkGrid('dots');
  await page.click('[data-action=zoomin]');
  const s=await page.locator('#shell').boundingBox();
  await page.mouse.move(s.x+30,s.y+40);await page.mouse.down();
  await page.mouse.move(s.x+77,s.y+72,{steps:4});await page.mouse.up();
  await checkGrid('dots');await checkGrid('lines');
  await page.click('[data-action=zoomout]');await checkGrid('dots');
  if(process.env.FLOWFORGE_SCREENSHOTS){
   const out=process.env.FLOWFORGE_SCREENSHOTS;fs.mkdirSync(out,{recursive:true});
   await page.click('#formatToggle');
   await page.screenshot({path:path.join(out,'grid-save.png')});
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
