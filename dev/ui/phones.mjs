import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import { workshop } from './chrome.mjs';
const {browser,base,stop}=await workshop();
// node dev/ui/phones.mjs [output folder] [comma-separated scenes] [comma-separated device names]      SCALE=1.3 for the biggest “Size of everything”, HAND=left for one hand
const dir=process.argv[2]??'/tmp/bl-phones';mkdirSync(dir,{recursive:true});
// Device, width, height, top, horizontal and bottom safe areas, then height with browser bars open.
const devices=[
['se',375,667,0,0,0,548],['se-wide',667,375,0,0,0,290],['15',393,852,59,0,34,684],['15-wide',852,393,0,59,21,320],
['small',320,568,0,0,0,486],['small-wide',568,320,0,0,0,268],['android',360,640,24,0,18,560],['android-wide',640,360,0,25,16,314],
['pad',768,1024,24,0,20,944],['pad-wide',1024,768,24,0,20,690]];
const screens=(process.argv[3]??'talk-longest,ride-kit,title,saves,map,settings,pause,hut,credits,receipt').split(',');
try {
  const ctx=await browser.newContext({viewport:{width:375,height:667},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const page=await ctx.newPage();page.on('pageerror',e=>console.log('ERROR',e.message.slice(0,150)));const cdp=await ctx.newCDPSession(page);
  await page.goto(base+'/dev/ui.html?s=looking&touch=1&bare=1'+(process.env.HAND?'&hands=one&hand='+process.env.HAND:''));await page.waitForFunction(()=>window.__bl?.ready);await page.evaluate(()=>document.fonts.ready);
  const tiny=new Set(), noLabel=new Set();let failures=0;
  for(const [id,width,height,top,left,bottom,short] of devices) {
   if(process.argv[4]&&!process.argv[4].split(',').includes(id))continue;
   const files=[];
   await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left,right:left}});
   for(const h of [height,short]){
    await page.setViewportSize({width,height:h});
    for(const screen of (h===height?screens:screens.filter(s=>['talk-longest','ride-kit','title','saves'].includes(s)))) {
     await page.evaluate(([s,scale,hand])=>{const {settings}=window.ui.state;return window.show(s,'night','xl').then(()=>{settings.value={...settings.peek(),scale,thumbs:hand}})},[screen,Number(process.env.SCALE??1),process.env.HAND??'two']);await page.waitForTimeout(screen==='title'?1050:screen==='map'?900:460);
     const path=dir+'/'+id+'-'+h+'-'+screen+'.jpg';await page.screenshot({path,quality:85});files.push(path);
     const result=await page.evaluate(({top,left,bottom})=>{
       const issues=[],small=[],names=[];
       const box=node=>node?.getBoundingClientRect();
       const seen=e=>e?.checkVisibility({opacityProperty:true,visibilityProperty:true})&&!e.closest('[inert],.sr,style,svg');
       const classOf=e=>e.classList[0]||e.parentNode.classList[0]+' '+e.localName;
       const visible=e=>{const b=box(e);return b.width&&b.height&&b.top<innerHeight&&b.bottom>0&&b.left<innerWidth&&b.right>0&&seen(e)};
       const fits=r=>r.top>=top-1&&r.bottom<=innerHeight-bottom+1&&r.left>=left-1&&r.right<=innerWidth-left+1;
       for(const e of document.querySelectorAll('button:enabled,[role=button]')) {
         if(!visible(e))continue;
         if(!(e.getAttribute('aria-label')?.trim()||e.textContent.trim()||e.getAttribute('aria-labelledby'))) names.push(classOf(e));
         if(e.closest('.hud,.bl-touch')&&!fits(box(e)))issues.push('edge '+(e.getAttribute('aria-label')||classOf(e)));
         const r=box(e);
         if(e.closest('.hud,.bl-touch')&&getComputedStyle(e).pointerEvents!=='none'&&!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push('blocked '+(e.getAttribute('aria-label')||classOf(e)));
       }
       for(const e of document.querySelectorAll('.bl *, .bl-touch button')) {
        if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!visible(e))continue;
        const size=parseFloat(getComputedStyle(e).fontSize);if(size>0&&size<13.99)small.push([e.parentElement.classList[0],classOf(e),size.toFixed(1)].join('.'));
       }
       if(visualViewport.scale!==1||scrollX||scrollY||document.scrollingElement.scrollWidth>innerWidth) issues.push('zoom or scroll');
       const sub=document.querySelector('.sub'),answers=document.querySelector('.asking');
       if(answers&&sub&&box(sub).bottom>box(answers).top)issues.push('words overlap '+Math.ceil(box(sub).bottom-box(answers).top));
       return {issues,small,names}
     },{top,left,bottom});
     for(const s of result.small)tiny.add(s);for(const s of result.names)noLabel.add(s);
     if(result.issues.length){failures++;console.log(id,h,screen,[...new Set(result.issues)].join(', '))}
    }
   }
   execFileSync('magick',['montage',...files,'-tile',width>height?'2x':'4x','-geometry',width>height?'580x390>+2+2':'340x600>+2+2','-background','#292929',dir+'/'+id+'.jpg']);
  }
  console.log('tiny',...tiny,'\nlabels',...noLabel,'issues',failures);
  if (failures || noLabel.size || tiny.size) process.exitCode = 1;
} finally { await stop(); }
