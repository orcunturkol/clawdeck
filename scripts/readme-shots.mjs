// Takes the README pictures of the app with example data and writes them to docs/screenshots.
// It opens a second Clawdeck with its own empty home folder, answers every call itself and sends no prompt to Claude.
// Usage: npx vite build && node scripts/readme-shots.mjs      (add `tabs` for only the two pictures with tabs, chat and tabs; needs ImageMagick and a connection for the browser picture)
import { _electron } from 'playwright-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT=path.resolve(import.meta.dirname,'..'), OUT=ROOT+'/docs/screenshots', VERSION=JSON.parse(fs.readFileSync(ROOT+'/package.json','utf8')).version;
const S=fs.mkdtempSync(os.tmpdir()+'/clawdeck-shots-'); fs.mkdirSync(S+'/demo-shop'); fs.mkdirSync(S+'/home/.claude',{recursive:true});
const MODELS=[{value:'default',displayName:'Default'},{value:'opus',displayName:'Opus 5.6',supportsEffort:true,supportedEffortLevels:['low','medium','high','xhigh','max']},{value:'sonnet',displayName:'Sonnet 5.6'}];
const now=Date.now(), H='/home/you', CWD=H+'/Projects/demo-shop', ID='11111111-2222-4333-8444-555555555555';
const day=(i)=>{const d=new Date(now-i*864e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const five={utilization:34,resets_at:new Date(now+2.4*36e5).toISOString()}, week={utilization:21,resets_at:new Date(now+3.2*864e5).toISOString()};
const srv=(name,n,status='connected')=>({name,status,scope:'user',source:'user',target:name,transport:'stdio',tools:Array.from({length:n},(_,i)=>({name:'tool_'+i}))});
const fake={
 'app:state':{webSearch:true,chatSettings:{},layout:{},sound:null,version:VERSION,cwd:CWD,recent:[CWD],home:H,claudePath:H+'/.local/bin/claude',look:null},
 'app:updateState':null,
 'accounts:list':{auto:false,goBack:true,list:[{id:'login',name:'Claude Code login',email:'you@example.com',main:true,blocked:false,usage:{five_hour:five,seven_day:week}},{id:'work',name:'Work',email:'work@example.com',main:false,blocked:false,usageAt:now-6e5,usage:{five_hour:{...five,utilization:8},seven_day:{...week,utilization:12}}}]},
 'session:start':{sessionId:ID,cwd:CWD,live:false,settings:{model:'opus',effort:'high',ultracode:false,mode:'default',account:'login'},account:'login'},
 'session:init':{commands:[],agents:[],models:MODELS,account:{email:'you@example.com',subscriptionType:'Claude Max'},claude_code_version:'2.1.354',current_permission_mode:'default'},
 'session:context':{percentage:4,totalTokens:43800,maxTokens:1000000},
 'session:send':null,'session:close':null,'app:setLook':null,'app:setLayout':null,'settings:panelSet':null,'settings:panelGet':{open:{accounts:false}},
 'sessions:quests':[],'sessions:setQuests':null,'win:menu':null,
 'sessions:list':[{sessionId:ID,cwd:CWD,customTitle:'New session',gitBranch:'main',lastAnswer:now},{sessionId:'b',cwd:CWD,customTitle:'Add coupon codes',gitBranch:'main',lastAnswer:now-3*36e5},{sessionId:'c',cwd:CWD,customTitle:'Move the shop to Python 3.14',gitBranch:'main',lastAnswer:now-26*36e5}],
 'sessions:messages':[],'app:sounds':{own:[],packs:[],plugin:null},'app:setSound':null,'settings:bellGet':'auto',
 'running:list':[{pid:4101,sessionId:ID,cwd:CWD,name:'New session',title:'New session',entrypoint:'sdk-ts',kind:'interactive',status:'idle',startedAt:now-9e5,shells:[{pid:4160,start:'1',command:'python3 -m http.server 8000 --bind 127.0.0.1',startedAt:now-125e3,ports:[8000]}],mine:true,active:true,lastAnswer:now},
  {pid:4102,sessionId:'d',cwd:H+'/Projects/blog',name:'Write the release post',title:'Write the release post',entrypoint:'cli',kind:'interactive',status:'waiting',startedAt:now-4e6,shells:[],mine:false,lastAnswer:now-4e5},
  {pid:4103,sessionId:'e',cwd:H+'/Projects/weather-api',name:'Cache the forecasts',title:'Cache the forecasts',entrypoint:'cli',kind:'interactive',status:'shell',startedAt:now-6e6,shells:[{pid:4170,start:'2',command:'npm run dev',startedAt:now-31*6e4,ports:[5173]}],mine:false,lastAnswer:now-9e5}],
 'mcp:status':[srv('playwright',25),srv('github',41),srv('postgres',9),srv('figma',0,'needs-auth')],
 'plugins:list':[],'hooks:list':[],'memory:list':[],'git:projects':[],
 'claudecode:info':{found:true,type:'native',version:'2.1.354',error:'',path:H+'/.local/bin/claude',latest:'2.1.354',upToDate:true},
 'usage:limits':{live:true,limits:{five_hour:five,seven_day:week},plan:'max',at:now},
 'usage:daily':[4.5,54.7,5.9,0,99.9,128.3,53.9].map((m,i)=>({day:day(6-i),input:1e4,output:m*1e4,cacheRead:m*1e6,cacheWrite:m*2e4})),
};
const app=await _electron.launch({colorScheme:'dark',args:['--mute-audio','--ozone-platform=headless',ROOT,S+'/demo-shop'],cwd:ROOT,env:{...process.env,HOME:S+'/home',CLAUDE_CONFIG_DIR:S+'/home/.claude',CLAWDECK_PROFILE:S+'/profile'}});
const page=await app.firstWindow(); const log=[]; page.on('pageerror',e=>log.push('ERR '+e.message)); page.on('console',m=>m.type()==='error'&&log.push(m.text()));
await page.waitForSelector('.composer',{timeout:30000});
await app.evaluate(({ipcMain,BrowserWindow},fake)=>{
  const real=new Set(['browser:bounds','browser:hide','browser:state','browser:navigate','browser:back','browser:forward','browser:reload','browser:control']);
  for(const k of [...ipcMain._invokeHandlers.keys()]){ if(real.has(k)) continue; ipcMain.removeHandler(k); globalThis.__fake=fake; ipcMain.handle(k,()=>{ if(!(k in fake)) console.log('NOFAKE',k); return fake[k]; }); }
  const w=BrowserWindow.getAllWindows()[0], send=w.webContents.send.bind(w.webContents);
  globalThis.__send=(e)=>send('deck:event',e);
  w.webContents.send=(c,e)=>{ if(c!=='deck:event'||/^browser-/.test(e?.type)) send(c,e); };
},fake);
app.process().stdout.on('data',d=>/NOFAKE/.test(d)&&log.push(String(d).trim()));
const base=await page.evaluate(()=>devicePixelRatio);
await app.evaluate(({BrowserWindow},base)=>{const w=BrowserWindow.getAllWindows()[0],z=1.5/base;w.setMinimumSize(400,300);w.webContents.setZoomFactor(z);w.setSize(Math.round(1480*z),Math.round(920*z));},base);
await page.reload(); await page.waitForSelector('textarea:not([disabled])',{timeout:20000}); await page.waitForTimeout(3500);
const emit=(e)=>app.evaluate((_,x)=>globalThis.__send(x),{sessionId:ID,...e}); const sdk=(msg)=>emit({type:'sdk',msg});
let n=0; const text=(t)=>sdk({type:'assistant',message:{content:[{type:'text',text:t}]}});
const use=async(name,input)=>{const id='t'+(++n);await sdk({type:'assistant',message:{content:[{type:'tool_use',id,name,input}]}});return id;};
const res=(id,is_error=false)=>sdk({type:'user',message:{content:[{type:'tool_result',tool_use_id:id,content:is_error?'FAILED (failures=2)':'OK',is_error}]}});
const did=async(name,input,err)=>res(await use(name,input),err);
const ask=async(t)=>{await page.fill('.composer textarea',t);await page.keyboard.press('Enter');await emit({type:'running',running:true});};
const end=(ms,c)=>sdk({type:'result',subtype:'success',duration_ms:ms,total_cost_usd:c,num_turns:4});
const grab=async(wc)=>Buffer.from(await app.evaluate(async({BrowserWindow,webContents},u)=>(await (u?webContents.getAllWebContents().find(w=>w.getURL().startsWith(u)):BrowserWindow.getAllWindows()[0].webContents).capturePage()).toPNG().toString('base64'),wc),'base64');
const save=(name,png)=>{fs.writeFileSync(S+'/x.png',png);execFileSync('magick',[S+'/x.png','-strip',`${OUT}/${name}.png`]);console.log(name);};
const shot=async(name)=>{await page.mouse.move(700,300);await page.evaluate(()=>document.activeElement?.blur());await page.evaluate(()=>document.getAnimations().forEach(a=>{if(a.effect?.getTiming().iterations===Infinity){a.pause();a.currentTime=0;}}));await page.waitForTimeout(150);save(name,await grab());
  await page.evaluate(()=>document.getAnimations().forEach(a=>a.playState==='paused'&&a.play()));
  const t=await page.evaluate(()=>document.documentElement.innerText+[...document.querySelectorAll('[title]')].map(e=>e.title).join('\n')); if(t.includes(os.userInfo().username)||t.includes(os.homedir())) log.push('PRIVATE TEXT in '+name);};
const OLD='    return round(subtotal * discount, 2)', NEW='    return round(subtotal * (1 - discount), 2)', F=CWD+'/cart.py';
const fixed=async()=>{await text('I fixed the bug in `cart.py`, and both tests pass now.\n\n**The bug:** Line 4 multiplied the subtotal by `discount`. Thus the function returned the discount amount, not the price after the discount.\n\n- With no discount, the result was `0.0`. The correct result is `25.0`.\n- With a 10% discount on `100.0`, the result was `10.0`. The correct result is `90.0`.\n\n**The fix:** I changed one line in `cart.py:4`:\n\n```python\nreturn round(subtotal * (1 - discount), 2)\n```'); await end(25600,0.08);};
const addTest=async()=>{await ask('Add a test for a 100% discount.'); await did('Read',{file_path:CWD+'/test_cart.py'}); await text('I will add the test next to the other two.');
await use('Edit',{file_path:CWD+'/test_cart.py',old_string:'a',new_string:'b'});};
if(process.argv[2]!=='tabs'){
// 0. an empty chat: point at the robot, so that it waves
await page.hover('.greeter'); await page.waitForTimeout(800); save('hello',await grab());
await app.evaluate((_,on)=>{const f=globalThis.__fake;f['sessions:list'][0].customTitle='Cart.py bug';Object.assign(f['running:list'][0],on);},{name:'Cart.py bug',title:'Cart.py bug',status:'busy'});
await page.reload(); await page.waitForSelector('textarea:not([disabled])'); await page.waitForTimeout(2500);
// 1. approval
await ask('Find and fix the bug in cart.py, then run the tests.'); await text('I will look at the project files first.');
for (const f of ['cart.py','test_cart.py','README.md']) await did('Read',{file_path:CWD+'/'+f});
await text('The bug is on line 4. The code multiplies by `discount`, not by `(1 - discount)`. I will run the tests first to see the failure.');
await did('Bash',{command:'python -m unittest -v test_cart'},true);
await text('Both tests fail as I expected. The function returns the discount amount, not the price after the discount. I will fix line 4.');
const e=await use('Edit',{file_path:F,old_string:OLD,new_string:NEW});
await emit({type:'permission',id:'p',toolName:'Edit',input:{file_path:F,old_string:OLD,new_string:NEW},canAlwaysAllow:true}); await page.waitForTimeout(3000); await shot('approval');
await emit({type:'permission-cancel',id:'p'}); await res(e); await did('Bash',{command:'python -m unittest -v test_cart'});
await fixed();
// 2. the next turn works
await addTest(); await page.waitForTimeout(500);
await res('t'+n); await did('Bash',{command:'python -m unittest -v test_cart'}); await text('I added `test_full_discount`. All 3 tests pass.'); await end(11200,0.12);
// 3. running tab
await ask('Start a web server on port 8000 and check the shop page.'); await did('Bash',{command:'python3 -m http.server 8000 --bind 127.0.0.1',run_in_background:true}); await text('The server runs on `127.0.0.1:8000`. I will load the page now.'); await use('Bash',{command:'curl -s http://127.0.0.1:8000 | head'});
await page.locator('.rail-tabs button').nth(1).click(); await page.waitForTimeout(3800); await shot('running');
await res('t'+n); await text('The shop page loads with no errors.'); await end(7700,0.15);
await page.getByRole('button',{name:'Folder',exact:true}).click();
// 4. browser
await page.getByRole('button',{name:'Browser',exact:true}).click();
await page.evaluate(()=>window.deck.invoke('browser:navigate',{url:'https://www.iana.org/help/example-domains'})); 
await ask('Open example.com in the browser, click the Learn more link, and tell me the title of the new page.');
await did('mcp__clawdeck__browser_navigate',{url:'https://example.com'}); await use('mcp__clawdeck__browser_click',{element:'Learn more link'}); await page.waitForTimeout(3500); await app.evaluate(({webContents},z)=>webContents.getAllWebContents().find(w=>w.getURL().startsWith('https://www.iana.org')).setZoomFactor(z),1.5/base); await page.waitForTimeout(1500);
const b=await page.evaluate(()=>{const r=document.querySelector('.browser-view').getBoundingClientRect();const k=devicePixelRatio;return [r.x*k,r.y*k,r.width*k,r.height*k];});
await app.evaluate(async({ipcMain})=>{const st=await ipcMain._invokeHandlers.get('browser:state')({});globalThis.__send({type:'browser-state',state:{...st,busy:true}});}); await page.waitForTimeout(200); await shot('browser');
// The page is a view of its own, so it goes into the picture by hand.
fs.writeFileSync(S+'/view.png',await grab('https://www.iana.org')); execFileSync('magick',[OUT+'/browser.png',S+'/view.png','-geometry',`+${Math.round(b[0])}+${Math.round(b[1])}`,'-composite','-strip',OUT+'/browser.png']);
await res('t'+n); await text('The new page has the title "Example Domains", and it is at `https://www.iana.org/help/example-domains`.'); await end(14400,0.20);
await app.evaluate(()=>{globalThis.__fake['running:list'][0].status='idle';});
await app.evaluate(async({ipcMain})=>globalThis.__send({type:'browser-state',state:{...await ipcMain._invokeHandlers.get('browser:state')({}),busy:false}}));
// 5. light theme with another color
await page.getByRole('button',{name:'Panel',exact:true}).click(); await page.emulateMedia({colorScheme:'light'}); await page.waitForTimeout(500);
await page.locator('[data-testid=dock-appearance]').click(); await page.getByRole('button',{name:'Violet',exact:true}).click(); await page.waitForTimeout(800);
await page.waitForTimeout(3500); await shot('light');
}
// 6. tabs and groups, dark again: the groups come back as at a start, and a click wakes each chat
const chat=(id,title,cwd=CWD)=>({id,title,cwd});
await app.evaluate(({ipcMain},groups)=>{const f=globalThis.__fake; f['sessions:list'][0].customTitle='Cart.py bug';
  Object.assign(f['app:state'],{questDir:'/home/you/side-quests',quests:[{id:'q',cwd:'/home/you/side-quests'}],layout:{nav:'tabs',groups}});
  f['sessions:messages']=[{type:'user',message:{role:'user',content:'Find and fix the bug in cart.py, then run the tests.'}}]; // a chat without a message closes when you leave it
  f['settings:panelGet']={open:{accounts:false}};
  const start=f['session:start']; ipcMain.removeHandler('session:start'); ipcMain.handle('session:start',(_e,o)=>({...start,sessionId:o.resume||'new',cwd:o.cwd||start.cwd}));
},[{id:'g1',name:'Shop',color:'Blue',folded:false,chats:[chat(ID,'Cart.py bug'),chat('b','Add coupon codes'),chat('c','Move the shop to Python 3.14')]},
  {id:'g2',name:'Blog',color:'Green',folded:false,chats:[chat('d','Write the release post',H+'/Projects/blog'),chat('f','Fix the RSS feed',H+'/Projects/blog')]},
  {id:'g3',name:'',color:'Gray',folded:false,chats:[chat('q','Best keyboard?',H+'/side-quests')]}]);
await page.emulateMedia({colorScheme:'dark'}); await page.reload(); await page.waitForSelector('textarea:not([disabled])'); await page.waitForTimeout(1500);
for(const t of ['Add coupon','Move the','Write the','Fix the','Best','Cart.py']){await page.locator('.tab',{hasText:t}).locator('.tab-main').click();await page.waitForTimeout(250);}
await page.locator('[data-group=g3]').click({button:'right'}); await page.getByRole('button',{name:'Ungroup',exact:true}).click();
await page.locator('[data-group=g2]').click();
await emit({sessionId:'b',type:'running',running:true}); await emit({sessionId:'d',type:'permission',id:'p2',toolName:'Edit',input:{file_path:F,old_string:OLD,new_string:NEW}});
await emit({type:'running',running:true}); await did('Read',{file_path:F}); await did('Edit',{file_path:F,old_string:OLD,new_string:NEW}); await did('Bash',{command:'python -m unittest -v test_cart'});
await fixed(); await addTest(); await page.waitForTimeout(1500); await shot('chat'); // the main picture
await page.locator('[data-group=g1]').click({button:'right'}); await page.waitForTimeout(500); await shot('tabs');
execFileSync('magick',[OUT+'/tabs.png','-gravity','north','-crop','100%x46%+0+0','+repage','-strip',OUT+'/tabs.png']);
console.log(log.join('\n')); await app.close(); fs.rmSync(S,{recursive:true,force:true});
