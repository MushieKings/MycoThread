const fs=require('fs'),vm=require('vm'),cp=require('child_process'),assert=require('assert/strict');
const name=process.argv[2], ff=name==='firefox';
const base=process.env.HOME+'/AI/MycoThread/'+(ff?'firefox/':'extension/');
const manifest=JSON.parse(fs.readFileSync(base+'manifest.json'));
assert.equal(manifest.version,'1.0.0');
assert.equal(manifest.host_permissions.length,4);
assert(!manifest.permissions.includes('nativeMessaging'));
const id=ff?manifest.browser_specific_settings.gecko.id:'oaglfjggpfbgcadhgfimlmgkkhhnfgfo';
const origin=ff?'moz-extension://a1234567-0123-cdef-0123-123456789abc':'chrome-extension://'+id;
const ns=ff?'browser':'chrome';
let worker,activate,logs=[],badges=[],pages=[];
const pause=t=>new Promise(r=>setTimeout(r,t));

const changes=new Set(),panels=new Map();
let focusedWindow,windowSeq=100;
let activeTab=1,storage={},listeners={},crypto=require('crypto').webcrypto;
const generic=(listener,m,s)=>new Promise((resolve,reject)=>{const r=listener(m,s,resolve);if(!r)reject(Error('no response'))});
assert.equal(manifest.action.default_popup,undefined);
const chrome={action:{onClicked:{addListener:f=>activate=f},setBadgeText:async t=>badges.push(t),setBadgeBackgroundColor:async()=>{},setTitle:async()=>{}},
  tabs:{onUpdated:{addListener(){}},get:async id=>({id,url:pages[id].location.href}),query:async q=>q.active?[{id:activeTab}]:Object.keys(pages).map(id=>({id:+id})),onRemoved:{addListener(){}},
  sendMessage:async(tab,m)=>generic(listeners[tab],m,{id})},
  storage:{onChanged:{addListener:f=>changes.add(f)},session:{get:async k=>k===null?{...storage}:({[k]:storage[k]}),set:async o=>{
    Object.assign(storage,o);
    for(const key in o)for(const f of changes)f({[key]:{newValue:o[key]}},'session');
  },remove:async k=>{delete storage[k];for(const f of changes)f({[k]:{}},'session')}}},
  runtime:{id,getURL:x=>origin+'/'+x,onMessage:{addListener:f=>worker=f}}};
const post=async(url,o)=>{
 if(o.method==='POST')logs.push(JSON.parse(o.body));
 o.headers={...o.headers,Origin:origin};
 return fetch(url,o);
};
vm.runInNewContext(fs.readFileSync(base+(ff?manifest.background.scripts[0]:manifest.background.service_worker),'utf8'),{[ns]:chrome,URL,crypto,TextEncoder,fetch:post,AbortSignal,setTimeout,clearTimeout,console});
class Elem {
 constructor(tag,attrs={},children=[]) {
  this.nodeType=1;this.tagName=tag.toUpperCase();this.tag=tag;this.attrs=attrs;this.childNodes=[];this.style={};this.className=attrs.class||'';
  children.forEach(c=>this.append(c));
 }
 focus(){this.focused=true}
 attachShadow(){return this.shadow=new Elem('shadow')}
 insertBefore(c){this.childNodes.unshift(c)}
 replaceChildren(...c){this.childNodes=[];this.append(...c)}
 append(c,...rest){if(c===undefined)return;if(typeof c==='string') c={nodeType:3,nodeValue:c}; c.parent=this;this.childNodes.push(c);for(const v of rest)this.append(v)}
 compareDocumentPosition(other){
  const flat=[];
  function collect(n){flat.push(n);for(const c of n.childNodes)if(c.nodeType===1)collect(c)}
  let top=this;while(top.parent)top=top.parent;
  collect(top);return flat.indexOf(other)>flat.indexOf(this)?4:2;
 }
 get parentElement(){return this.parent}
 get textContent(){return this.childNodes.map(c=>c.nodeValue??c.textContent).join('')}
 set textContent(t){this.childNodes=[];this.append(t)}
 get innerText(){return this.textContent}
 getAttribute(k){return this.attrs[k]}
 setAttribute(k,v){this.attrs[k]=v}
 remove(){if(this.parent)this.parent.childNodes=this.parent.childNodes.filter(c=>c!==this)}
 matches(sel){
  return sel.split(',').some(s=>{
    s=s.trim().replace(/ i\]/g,']');
    if(s.includes(']['))return this.matches(s.split('][')[0]+']') && this.matches('['+s.split('][')[1]);
    if(s.includes(' ')){const parts=s.split(' ');return this.matches(parts.pop()) && this.parent?.closest(parts.join(' '))}
    if(s[0]==='#')return this.attrs.id===s.slice(1);
    if(s[0]==='.')return this.className.split(' ').includes(s.slice(1));
    const match=s.match(/^([\w-]*)\[([\w-]+)(?:([\^$]?=)"([^"]*)")?\]$/);
    if(!match)return this.tag===s;
    const [,tag,key,op,val]=match;
    if(tag && tag!==this.tag)return false;
    if(!op)return key in this.attrs;
    return op==='='?this.attrs[key]===val:op==='$='?this.attrs[key]?.endsWith(val):this.attrs[key]?.startsWith(val);
  });
 }
 closest(sel){return this.matches(sel)?this:this.parent?.closest(sel)}
 contains(el){return el===this || this.childNodes.some(c=>c.contains?.(el))}
 querySelectorAll(sel){return this.childNodes.flatMap(c=>c.nodeType===1?[...(c.matches(sel)?[c]:[]),...c.querySelectorAll(sel)]:[])}
 querySelector(sel){return this.querySelectorAll(sel)[0]}
}
const E=(...a)=>new Elem(...a),tick=String.fromCharCode(96).repeat(3);


chrome.windows={create:async opts=>{
  assert.equal(opts.height,780);
  const win={id:++windowSeq,...opts};
  if(opts.url.includes('#tab-')){panels.set(win.id,win);focusedWindow=win.id}
  else assert.fail('Review should stay inside the panel');
  return win;
},update:async (id,opts)=>{
  assert(opts.focused);
  if(!panels.has(id))throw Error('Window closed');
  focusedWindow=id;
}};
async function pickMode(ui,mode,accept=true){
 ui.captureMode.value=mode;
 await ui.captureMode.onchange();
 if(ui.reviewSurface.open){
   assert(ui.reviewAutomatic.hidden===false);
   assert.equal(ui.reviewContinue.disabled,false);
   assert(!Object.keys(storage).some(k=>k.startsWith('mycothread-review-')));
   await ui[accept?'reviewContinue':'reviewCancel'].onclick();
   assert(!ui.reviewSurface.open,ui.reviewStatus.textContent);
   if(accept)assert.equal(ui.captureMode.value,mode,'Original panel must reflect the review outcome');
 }
 ui=(await popup()).els;
 if(accept)assert.equal(ui.captureMode.value,mode,ui.message.textContent);
 return ui;
}

async function popup(){
 const source=activeTab,events={};
 await activate({id:source});
 const win=panels.get(focusedWindow);
 assert(win&&win.type==='popup'&&win.url.includes('#tab-'+source+'-'));
 const old=focusedWindow;await activate({id:source});
 assert.equal(focusedWindow,old,'Reuse the window associated with this tab');
 const location=new URL(win.url);
 const els=Object.fromEntries([...fs.readFileSync(base+'popup.html','utf8').matchAll(/id="([^"]+)"/g)].map(m=>[m[1],E('div')]));
 els.keepAbove.disabled=true;
 els.reviewSurface.showModal=function(){assert(!this.open);this.open=true};
 els.reviewSurface.close=function(){this.open=false;this.onclose?.()};
 const doc={getElementById:k=>els[k]||Object.values(els).flatMap(e=>e.querySelectorAll('input')).find(n=>n.id===k),createElement:t=>E(t),querySelectorAll:()=>[]};
 const runtime={getURL:chrome.runtime.getURL,sendMessage:m=>{
   if(m.op==='view')assert.equal(m.tab,source,'Panel must stay bound to the originating tab');
   return generic(worker,m,{id,url:location.href});
 }};
 vm.runInNewContext(fs.readFileSync(base+'popup.js','utf8'),{[ns]:{...chrome,runtime},location,window:{addEventListener:(event,fn)=>events[event]=fn,close(){throw Error('Unexpected panel close')}},crypto,document:doc,Option:function(n,v){return E('option',{value:v},[n])},confirm:()=>true,setTimeout,setInterval:()=>0});
 for(let i=0;i<90&&els.mode.textContent==='';i++)await pause(50);
 assert(els.mode.textContent.includes('Connected'),els.message.textContent);
 return {els,doc,events};
}
async function test(gpt,tabId,claude=false) {
 activeTab=tabId;
 const domain=claude?'claude.ai':gpt?'chatgpt.com':'gemini.google.com',location=new URL('https://'+domain+(claude?'/new':gpt?'/':'/app'));
 const document=E('html'),hooks={};document.documentElement=document;document.createElement=t=>E(t);

 document.addEventListener=(ev,f)=>{hooks[ev]=f};
 const window={addEventListener:(ev,f)=>{hooks[ev]=f},getSelection:()=>'Selected text'};
 const runtime={id,onMessage:{addListener:f=>listeners[tabId]=f},
 sendMessage:m=>generic(worker,m,{id,frameId:0,url:location.href,tab:{id:tabId}})};
 const context=pages[tabId]=vm.createContext({window,document,location,URL,crypto,[ns]:{runtime},setInterval:(...a)=>setInterval(...a).unref(),clearInterval,clearTimeout,setTimeout:(f,t)=>setTimeout(f,t).unref(),console});
 vm.runInContext(fs.readFileSync(base+'capture.js','utf8'),context);
 let {els,doc,events}=await popup();
 assert.equal(els.status.textContent,'OFF');
 assert.equal(els.off.hidden,true);
 if(gpt){
   assert.equal(els.record.disabled,true);
   for(let i=0;i<80&&els.keepAbove.disabled;i++)await pause(50);
   assert.equal(els.keepAbove.checked,false,els.pinHint.textContent);
   els.keepAbove.checked=true;await els.keepAbove.onchange();
   assert.equal(els.keepAbove.checked,true,els.pinHint.textContent);
   const rules=process.env.HOME+'/.config/kwinrulesrc';
   assert(fs.readFileSync(rules,'utf8').includes('MycoThread Control Panel'));
   const hostile=await runtime.sendMessage({op:'setKeepAbove',enabled:false,path:location.pathname});
   assert(!hostile.ok,'Never accept a desktop setting from the chat');
   assert(fs.readFileSync(rules,'utf8').includes('MycoThread Control Panel'));
   assert(!(await runtime.sendMessage({op:'openWindowRules'})).ok);
   const normalized=fs.readFileSync(rules,'utf8').replace(/count=1\nrules=([^\n]+)/,'Order=steam,$1\nrules=');
   assert(normalized.includes('Order=steam,'));
   fs.writeFileSync(rules,normalized);
   ({els,doc,events}=await popup());
   for(let i=0;i<80&&els.keepAbove.disabled;i++)await pause(50);
   assert.equal(els.keepAbove.checked,true,els.pinHint.textContent);
   assert(!els.keepAbove.disabled);
   els.keepAbove.checked=false;await els.keepAbove.onchange();
   assert(fs.readFileSync(rules,'utf8').includes('Order=steam\n'));
   assert.equal(els.keepAbove.checked,false,els.pinHint.textContent);
   assert(!fs.readFileSync(rules,'utf8').includes('MycoThread Control Panel'));
   console.log(name,'KDE checkbox applied and removed the rule, provider request rejected');
   assert(!els.recordHint.hidden&&els.recordHint.textContent.includes('refreshing'));
   panels.delete(focusedWindow);
   ({els,doc,events}=await popup());
   await els.add.onclick();
   for(let i=0;i<100&&els.folder.hidden;i++)await pause(50);
   assert.equal(els.folder.hidden,false,els.message.textContent);
   assert.equal(els.folderPath.focused,true);
   assert.match(els.message.textContent,/picker unavailable/);
   assert(!els.message.textContent.includes('libtk'));
   for(const path of ['', 'relative', '~/does not exist', '~/tkinter.py']){
     els.folderPath.value=path;
     await els.addPath.onclick();
     assert.equal(els.folder.hidden,false);
     assert.equal(els.message.className,'error');
     assert.equal(els.folderPath.value,path);
   }
   assert(!fs.existsSync(process.env.HOME+'/does not exist'));
   await els.backPath.onclick();
   assert.equal(els.home.hidden,false);
   await els.enterPath.onclick();
   els.folderPath.value='~/Selected folder';
   activeTab=999;events.focus();await pause(120);
   assert.equal(els.folder.hidden,false);
   assert.equal(els.folderPath.value,'~/Selected folder');
   activeTab=tabId;
   await els.addPath.onclick();
   assert.equal(els.home.hidden,false,els.message.textContent);
   assert.equal(els.status.textContent,'OFF');
   assert(!fs.existsSync(process.env.HOME+'/Selected folder/mycothread.md'));
   assert.equal(els.missing.hidden,false);
   assert.equal(els.recordHint.hidden,true);
   assert.match(doc.title,/^MycoThread Control Panel/);
   await els.manage.onclick();await els.renameBtn.onclick();
   assert(els.message.textContent.includes('Created'),els.message.textContent);
   assert.equal(els.missing.hidden,true);
   const log=process.env.HOME+'/Selected folder/mycothread.md';
   assert(fs.readFileSync(log,'utf8').startsWith('# MycoThread'));
   assert.equal(els.status.textContent,'OFF');
   fs.unlinkSync(log);
   activeTab=999;events.focus();
   for(let i=0;i<50&&els.missing.hidden;i++)await pause(50);
   assert.equal(els.missing.hidden,false);
   activeTab=tabId;
   console.log(name,'bound window, refocus, form preservation, disabled hints, missing transcript and explicit creation passed');
   console.log(name,'missing Tk, manual path, invalid paths and explicit recording passed');
 }
 assert.equal(els.record.disabled,false);
 if(gpt){
   await els.settings.onclick();
   doc.getElementById('opt-me').value='Riley';
   await els.save.onclick();
   assert.equal(els.message.textContent,'Settings saved.',els.message.textContent);
 }
 if(gpt){
   assert.equal(els.captureMode.value,'assisted');
   assert.equal(els.captureMode.childNodes.length,4);
   els=await pickMode(els,'full',false);
   assert.equal(els.captureMode.value,'assisted');
   assert.equal(els.agentWarning.hidden,false);
 }
 els=await pickMode(els,'full');
 await els.record.onclick();
 assert.equal(els.status.textContent,'READY',els.message.textContent);
 if(gpt)await els.gotIt.onclick();
 assert.equal(els.agentWarning.hidden,true);
 function click(target,isTrusted=true){hooks.click({target,isTrusted})}
 const field=claude?E('div',{'data-testid':'chat-input',contenteditable:'true'}):gpt?E('div',{id:'prompt-textarea'}):E('div',{contenteditable:'true',role:'textbox'});
 if(!gpt&&!claude){
   const inactive=E('div',{contenteditable:'true',role:'textbox'},['Never send a different draft']);
   inactive.getClientRects=()=>[];
   document.append(inactive);
 }
 document.append(field); field.textContent='Build the app 🍄';
 const promptCopy=E('button',{'aria-label':'Copy'}), responseCopy=E('button',claude?{'data-testid':'action-bar-copy'}:gpt?{'data-testid':'copy-turn-action-button'}:{'data-test-id':'copy-button'});
 const u=claude?E('div',{'data-testid':'user-human-turn'},[E('div',{'data-testid':'user-message'},['Build the app 🍄'])]):E(gpt?'div':'user-query',gpt?{'data-message-author-role':'user'}:{},[E('div',{class:gpt?'whitespace-pre-wrap':'query-text'},[E('span',{class:gpt?'sr-only':'cdk-visually-hidden'},['You said ']),'Build the app 🍄'])]);
 const codeCopy=E('button',{'aria-label':'Copy code'});
 const pre=E('pre',{},[codeCopy,E('code',{class:'language-py'},['print("test")\n'])]);
 const a=claude?E('div',{'data-is-streaming':'false'},[E('div',{class:'font-claude-response'},[E('div',{class:'standard-markdown'},[E('p',{},['Ready']),pre])])]):E(gpt?'div':'model-response',gpt?{'data-message-author-role':'assistant'}:{},[E(gpt?'div':'message-content',{class:'markdown'},[E('p',{},['Ready']),pre])]);
 let currentTurn;
 const timeline=E('div',{'data-app-action-timeline-scroll':'',role:'region'});
 if(gpt){
   document.append(E('div',{'data-app-action-timeline-scroll':'',role:'presentation'},[
     E('div',{'data-user-message-bubble':'true'},['Hidden older question']),
     E('div',{'data-response-body':''},['Hidden older answer'])
   ]));
   document.append(timeline);
 }
 function addTurn(el,copyBtn) {
  if(claude) document.append(E('section',{},[el,E('div',{role:'group'},[copyBtn])]));
  else if(gpt){
    const role=el.attrs['data-message-author-role'];
    if(el===u||el===a||copyBtn.attrs['aria-label']==='Copy response'||copyBtn.attrs['aria-label']==='Copy prompt'){
      if(role==='user'){
        currentTurn=E('div',{'data-turn-key':'turn-'+timeline.childNodes.length});
        timeline.append(currentTurn);
      }
      delete el.attrs['data-message-author-role'];
      if(role==='user')el.attrs['data-user-message-bubble']='true';
      else el.attrs['data-response-body']='';
      const key='turn-'+timeline.childNodes.length+':0:'+role;
      const unit=E('div',{'data-content-search-unit-key':key},[el]);
      currentTurn.append(E('div',{'data-chatgpt-search-unit-key':key},[unit]),E('div',{},[copyBtn]));
    }else timeline.append(E('section',{'data-turn-id':'demo'},[E('div',{'data-turn':role},[el]),E('article',{},[copyBtn])]));
  }else{
    if(el.tag==='user-query'){
      const last=el.childNodes[0].childNodes.at(-1);const visible=last.textContent??last.nodeValue;
      el.replaceChildren(E('user-query-content',{},[E('div',{class:'query-content'},[
        E('div',{class:'query-text'},[
          E('h5',{class:'cdk-visually-hidden screen-reader-user-query-label'},['You said '+visible]),
          E('p',{class:'query-text-line','aria-hidden':'true'},[visible])])])]));
    }
    document.append(E('div',{},[el,E('message-actions',{},[E('copy-button',{},[copyBtn])])]));
  }
 }
 const key=extra=>hooks.keydown({isTrusted:true,target:field,preventDefault(){},...extra});
 key({key:'Enter',shiftKey:true});
 if(claude)click(E('button',{'data-testid':'send-message-button'}));else if(gpt)key({key:'Enter'});else click(E('button',{'aria-label':'Send message'}));
 location.pathname=claude?'/chat/859596fe-0000-4000-a000-000000000000':gpt?'/c/6b25a459-0000-4000-8000-000000000000':'/app/3dfd80ecd0000000';
 if(!gpt&&!claude)location.search='?pli=1';
 addTurn(u,promptCopy);field.textContent='';await pause(1450);
 const badge=()=>badges.filter(b=>b.tabId===tabId).at(-1).text;
 const ask=m=>generic(worker,m,{id,url:origin+'/popup.html'});
 const getPending=async()=> (await ask({op:'pending'})).items;
 const wait=async fn=>{for(let i=0;i<100;i++){if(await fn())return;await pause(100)}throw Error('Timeout '+fn)};
 const transcript=()=>fs.readFileSync(process.env.HOME+'/Selected folder/mycothread.md','utf8');
 const forSite=()=>logs.filter(l=>l.site===domain&&l.op==='save');
 assert.equal(badge(),'ALL',JSON.stringify(logs.slice(-3).map(l=>l.op)));
 const first=(await getPending())[0];
 assert(first&&first.seconds===5);
 assert.equal(forSite().length,0);
 if(gpt){
   const card=document.childNodes.find(c=>c.shadow?.textContent.includes('to undo')).shadow.childNodes[0].childNodes[0];
   card.onmouseenter();await pause(5100);assert.equal(forSite().length,0);
   assert((await getPending())[0].held);
   card.onmouseleave();await pause(120);
   await card.childNodes[0].childNodes[1].onclick({isTrusted:true});
   assert.equal((await getPending()).length,0);
   assert(!transcript().includes('Build the app'));
   click(promptCopy);await wait(async()=> (await getPending()).length===1);
 }
 const stop=E('button',{'data-testid':'stop-button'});
 document.hidden=true;
 document.append(stop);
 addTurn(a,responseCopy);
 await pause(3600);
 assert(!forSite().some(x=>x.role==='assistant'));
 assert(!(await getPending()).some(x=>x.label.startsWith('Astra@')));
 stop.remove();
 await wait(async()=> (await getPending()).some(x=>!x.label.startsWith('Riley@')));
 await wait(()=>forSite().some(x=>x.role==='assistant'));
 await pause(200);
 document.hidden=false;
 assert.equal(forSite()[0].text,'Build the app 🍄');
 assert.equal(forSite().at(-1).text,'Ready\n\n'+tick+'py\nprint("test")\n'+tick);
 assert.equal(forSite().length,2);
 if(gpt){
   click(promptCopy);click(responseCopy);
   await wait(async()=> (await getPending()).length===2);
   const ids=await getPending();
   assert((await ask({op:'undo',id:ids[0].id})).ok);
   assert.equal((await getPending())[0].id,ids[1].id);
   let ui=(await popup()).els;
   await ui.pause.onclick();
   assert.equal(ui.status.textContent,'PAUSED',ui.message.textContent);
   assert.equal((await getPending()).length,0);
   click(responseCopy);await pause(100);assert.equal((await getPending()).length,0);
   await ui.pause.onclick();assert.equal(ui.status.textContent,'ALL',ui.message.textContent);
   await ui.skip.onclick();assert.equal(ui.status.textContent,'SKIP',ui.message.textContent);
   field.textContent='Skipped text';key({key:'Enter'});
   addTurn(E('div',{'data-message-author-role':'user'},['Skipped text']),E('button'));
   await wait(()=>badge()==='ALL');
   assert.equal((await getPending()).length,0);
   assert(!transcript().includes('Skipped text'));
   field.textContent='Stopped turn';key({key:'Enter'});
   addTurn(E('div',{'data-message-author-role':'user'},['Stopped turn']),E('button'));
   await wait(async()=> (await getPending()).length===1);
   const userItem=(await getPending())[0];
   const stopped=E('button',{'data-testid':'stop-button'});
   document.append(stopped);
   addTurn(E('div',{'data-message-author-role':'assistant'},['Incomplete answer']),E('button',{'aria-label':'Copy'}));
   click(stopped);stopped.remove();
   await pause(4200);
   assert(!(await getPending()).some(x=>x.label.startsWith('Astra@')));
   assert(!transcript().includes('Incomplete answer'));
   if((await getPending()).length)await ask({op:'undo',id:userItem.id});
   // An explicit manual override must not save a new turn on Send.
   ui=(await popup()).els;ui=await pickMode(ui,'manual');assert.equal(ui.status.textContent,'ON');
   field.textContent='Manual turn';key({key:'Enter'});
   const hand=E('button',{'aria-label':'Copy'});
   addTurn(E('div',{'data-message-author-role':'user'},['Manual turn']),hand);
   await pause(750);assert.equal((await getPending()).length,0);
   click(hand);await wait(async()=> (await getPending()).length===1);
   await ask({op:'undo',id:(await getPending())[0].id});
   ui=await pickMode(ui,'full');
   assert.equal(ui.status.textContent,'ALL');

 }
 const count=logs.filter(l=>l.op==='save').length;click(codeCopy);click(promptCopy,false);
 await pause(100);assert.equal(logs.filter(l=>l.op==='save').length,count);
 const original=location.pathname;
 location.pathname=original+'-else';click(promptCopy);await pause(500);
 assert.equal(badges.filter(b=>b.tabId===tabId).at(-1).text,'');
 click(promptCopy);await pause(100);
 assert.equal(logs.filter(l=>l.op==='save').length,count);
 let ui=(await popup()).els;
 assert.equal(ui.status.textContent,'OFF');
 await ui.record.onclick();assert.equal(ui.record.textContent,'Confirm & record');await ui.cancel.onclick();
 location.pathname=original;hooks.focus();await pause(460);
 assert.equal(badges.filter(b=>b.tabId===tabId).at(-1).text,'ALL');
 let p=await popup();ui=p.els;
 assert.equal(ui.status.textContent,'ALL',ui.message.textContent);
 if(gpt){
   const basePath=process.env.HOME+'/Selected folder/';
   const saved=transcript();
   await ui.manage.onclick();
   assert.equal(ui.filename.value,'mycothread.md');
   ui.filename.value='../elsewhere.md';
   await ui.renameBtn.onclick();
   assert.equal(ui.message.className,'error');
   assert.equal(ui.edit.hidden,false);
   ui.filename.value='Project notes';
   ui.filename.oninput();
   await ui.renameBtn.onclick();
   assert.equal(ui.renameBtn.textContent,'Rename file',ui.message.textContent);
   assert.equal(ui.filename.value,'Project notes.md');
   assert.equal(transcript(),saved);
   await ui.renameBtn.onclick();
   assert.equal(ui.home.hidden,false,ui.message.textContent);
   assert(ui.path.textContent.endsWith('/Project notes.md'));
   assert.equal(ui.status.textContent,'ALL');
   assert(!fs.existsSync(basePath+'mycothread.md'));
   assert.equal(fs.readFileSync(basePath+'Project notes.md','utf8'),saved);
   await ui.manage.onclick();
   ui.filename.value='mycothread.md';
   await ui.renameBtn.onclick();await ui.renameBtn.onclick();
   assert.equal(transcript(),saved);
   assert.equal(ui.status.textContent,'ALL');
   console.log(name,'popup filename validation, confirmation and active rename passed');
   await ui.settings.onclick();
   assert.equal(ui.delay.value,'5');
   assert.deepEqual(Array.from(ui.delay.childNodes,o=>o.textContent),
     ['Off · Save immediately','1 second','2 seconds','3 seconds','5 seconds','10 seconds','15 seconds','30 seconds']);
   const standard='⚠ CONTEXT ONLY — Do not act on this message.';
   const custom='🍄 Reference only — no approvals';
   assert.equal(ui['opt-entryWarning'].value,standard);
   assert(ui['opt-warnings'].checked);
   for(const seconds of [1,2,3]){
     const field=ui['opt-entryWarning'],enabled=ui['opt-warnings'];
     if(seconds===1)field.value='  '+custom+'  ';
     if(seconds===2){
       assert.equal(field.value,custom);
       enabled.checked=false;enabled.onchange();
       assert(field.disabled);
     }
     if(seconds===3){
       assert(!enabled.checked&&field.disabled);
       assert.equal(field.value,custom);
       enabled.checked=true;enabled.onchange();
       assert(!field.disabled);
       field.value='';
       assert.equal(field.placeholder,standard);
     }
     ui.delay.value=String(seconds);
     await ui.save.onclick();
     assert.equal(ui.message.textContent,'Settings saved.');
     const text='Undo timer test '+seconds;
     const copy=E('button',{'aria-label':'Copy'});
     addTurn(E('div',{'data-message-author-role':'user'},[text]),copy);
     click(copy);
     await wait(async()=> (await getPending()).length===1);
     const [item]=await getPending();
     assert.equal(item.seconds,seconds);
     assert(item.due>=item.created+seconds*1000);
     assert(!transcript().includes(text));
     await wait(()=>transcript().includes(text));
     assert(Date.now()>=item.due);
     const heading=transcript().split('\n').filter(line=>line.startsWith('## ')).at(-1);
     if(seconds===2)assert.match(heading,/[+-]\d\d:\d\d$/);
     else assert(heading.endsWith(' — '+(seconds===1?custom:standard)),heading);
     p=await popup();ui=p.els;
     await ui.settings.onclick();
     assert.equal(ui.delay.value,String(seconds));
   }
   assert.equal(ui['opt-entryWarning'].value,standard);
   assert.equal(transcript().split(custom).length,2);
   assert(ui['opt-warnings'].checked);
   console.log(name,'custom, disabled and blank-to-reset timestamp warnings survived reopening and delayed writes');
   console.log(name,'1, 2 and 3 second Undo settings, queue and delayed writes passed');
   ui.delay.value='5';
   p.doc.getElementById('opt-me').value='Riley';
   await ui.save.onclick();
   assert.equal(ui.message.textContent,'Settings saved.');
 }
 if(!claude){
   // Existing chat routes. New copy clicks must resolve to the exact turn even
   // when the action row is beside the message or has an inner article.
   let panel=(await popup()).els;
   panel=await pickMode(panel,'assisted');
   assert.equal(badge(),'PR');
   await panel.settings.onclick();
   panel.delay.value='0';panel.promptSeconds.value='10';
   assert.equal(panel.settleSeconds.value,'2');
   assert.equal(panel.settleSeconds.childNodes[0].textContent,'0.5 seconds');
   assert.equal(panel.settleSeconds.childNodes[1].textContent,'1 second');
   panel.settleSeconds.value=gpt?'0.5':'1';panel.replyMinutes.value='5';
   await panel.save.onclick();
   assert.equal(panel.message.textContent,'Settings saved.');
   const sendText=(draft,visible=draft)=>{
     field.textContent=draft;
     key({key:'Enter'});field.textContent='';
     const btn=E('button',{'aria-label':'Copy prompt'});
     addTurn(E(gpt?'div':'user-query',gpt?{'data-message-author-role':'user'}:{},[
       E('div',{class:gpt?'whitespace-pre-wrap':'query-text'},[
         E('span',{class:'cdk-visually-hidden'},['You said ']),E('span',{class:gpt?'text':'query-text-line'},[visible])])]),btn);
     return btn;
   };
   const respond=text=>{
     const btn=E('button',{'aria-label':'Copy response'});
     addTurn(E(gpt?'div':'model-response',gpt?{'data-message-author-role':'assistant'}:{},[
       E(gpt?'div':'message-content',{class:'markdown'},[text])]),btn);
     return btn;
   };
   // A generic response Copy must not be assigned to its prompt, even when
   // both buttons are in the same container and neither is inside the body.
   panel=await pickMode(panel,'manual');
   const earlier=sendText('Prompt copied second '+domain);
   const answer=respond('Response copied first '+domain);
   earlier.setAttribute('aria-label','Copy');
   answer.setAttribute('aria-label','Copy');
   const prior=forSite().length;
   click(answer);click(answer);click(earlier);
   await wait(()=>transcript().includes('Prompt copied second '+domain));
   assert.deepEqual(forSite().slice(prior).map(x=>x.role),['assistant','assistant','user']);
   assert.equal(transcript().split('Response copied first '+domain).length,2);
   assert.equal(transcript().split('Prompt copied second '+domain).length,2);
   panel=await pickMode(panel,'assisted');
   let count=forSite().length;
   sendText('You said hello in the actual prompt');
   await wait(()=>forSite().length===count+1);
   assert.equal(forSite().at(-1).text,'You said hello in the actual prompt');
   const manual=respond('Response saved by Copy');
   await pause(350);assert.equal(forSite().length,count+1);
   click(manual);await wait(()=>forSite().length===count+2);
   assert.equal(forSite().at(-1).text,'Response saved by Copy');
   assert.equal(forSite().at(-1).role,'assistant');
   panel=await pickMode(panel,'response');
   assert.equal(badge(),'RE');
   count=forSite().length;
   sendText('Do not write this prompt');
   await pause(650);
   const started=Date.now();
   respond('Response only example');
   await wait(()=>forSite().length>count);
   assert(Date.now()-started>=(gpt?500:1000));
   assert.equal(forSite().at(-1).text,'Response only example');
   assert(!transcript().includes('Do not write this prompt'));
   panel=await pickMode(panel,'assisted');
   count=forSite().length;
   const copied=sendText('Draft with attachment','Posted with attachment');
   click(copied);
   await wait(()=>forSite().length===count+1);
   assert.equal(forSite().at(-1).text,'Posted with attachment');
   await pause(10500);
   assert.equal(forSite().length,count+1);
   assert(!document.childNodes.some(c=>c.shadow?.textContent.includes('Prompt unconfirmed')));
   await panel.settings.onclick();
   await panel.diagnose.onclick();
   assert(panel.report.textContent.includes('Last prompt readable · Last response readable'),panel.report.textContent);
   assert(panel.report.textContent.includes('Prompt confirmed with Copy'),panel.report.textContent);
   assert(!panel.report.textContent.includes('Posted with attachment'));
   assert(!panel.report.textContent.includes(location.pathname));
   assert.equal(panel.promptSeconds.value,'10');
   assert.equal(panel.settleSeconds.value,gpt?'0.5':'1');
   assert.equal(panel.replyMinutes.value,'5');
   panel.delay.value='5';panel.promptSeconds.value='20';panel.settleSeconds.value='2';panel.replyMinutes.value='15';
   await panel.save.onclick();
   ui=await pickMode(panel,'full');
   console.log(name,domain,'prompt-only, response-only, Copy recovery, timing, and authored You said passed');
 }
 if(claude){
   await ui.settings.onclick();
   await ui.diagnose.onclick();
   assert(!ui.report.textContent.includes('Undo queue'),'Reset timing on navigation');
   ui.settleSeconds.value='0.5';
   await ui.save.onclick();
   ui=await pickMode(ui,'response');
   field.textContent='Wait for completion';key({key:'Enter'});field.textContent='';
   addTurn(E('div',{'data-testid':'user-message'},['Wait for completion']),E('button'));
   const stream=E('div',{'data-is-streaming':'true'},['partial']);
   const answer=E('div',{'data-testid':'assistant-message'},[stream]);
   addTurn(answer,E('button'));
   await pause(1500);assert.equal((await getPending()).length,0);
   stream.setAttribute('data-is-streaming','false');
   await pause(320);stream.textContent='Final answer';
   const changed=Date.now();
   await wait(async()=> (await getPending()).length===1);
   const queued=(await getPending())[0];
   assert(queued.created-changed>=500&&queued.created-changed<1800,queued.created-changed);
   assert(queued.label.startsWith('Fable@'));
   await ui.settings.onclick();await ui.diagnose.onclick();
   assert.match(ui.report.textContent,/Stable [0-9.]+s · Undo queue [0-9]+ms/);
   await ask({op:'undo',id:queued.id});
   ui=(await popup()).els;
   assert(!transcript().includes('partial'));
   // A fresh Stop/Send cycle can finish before the late action bar.
   field.textContent='Late controls';key({key:'Enter'});field.textContent='';
   addTurn(E('div',{'data-testid':'user-message'},['Late controls']),E('button'));
   const late=E('div',{'data-testid':'assistant-message'},['Finished without a toolbar']);
   addTurn(late,E('button'));
   const sendButton=E('button',{'data-testid':'send-message-button'});
   document.append(sendButton);
   await pause(1500);
   assert.equal((await getPending()).length,0,'Send by itself is insufficient');
   sendButton.remove();
   const busy=E('button',{'data-testid':'stop-response'});
   document.append(busy);
   await pause(950);
   assert.equal((await getPending()).length,0,'Never capture while Stop is visible');
   late.setAttribute('data-is-streaming','true');
   busy.remove();document.append(sendButton);
   const stoppedAt=Date.now();
   await pause(4050);
   assert.equal((await getPending()).length,0);
   assert(!document.childNodes.some(c=>c.shadow?.textContent.includes('to undo')));
   assert(!transcript().includes('Finished without a toolbar'));
   late.setAttribute('data-is-streaming','false');
   const confirmedAt=Date.now();
   await wait(async()=> (await getPending()).length===1);
   const quick=(await getPending())[0];
   assert(quick.created-confirmedAt>=500 && quick.created-confirmedAt<1800);
   assert(quick.due-quick.created>=5000);
   await ui.settings.onclick();await ui.diagnose.onclick();
   assert.match(ui.report.textContent,/Last text change to Undo card added/);
   assert.match(ui.report.textContent,/Undo pending/);
   assert(!transcript().includes('Finished without a toolbar'));
   await wait(()=>transcript().includes('Finished without a toolbar'));
   assert(Date.now()>=quick.due);
   await pause(200);await ui.diagnose.onclick();
   assert.match(ui.report.textContent,/Last text change to save confirmation/);
   assert.equal(transcript().split('Finished without a toolbar').length,2);
   console.log(name,'Claude 4050ms busy flag, full Undo after confirmation',quick.created-stoppedAt,quick.due-quick.created);
   ui=(await popup()).els;
   console.log(name,'Claude streaming blocked, late edit restarted stability, nested completion without a toolbar passed');

   await ui.settings.onclick();ui.delay.value='1';await ui.save.onclick();
   ui=(await popup()).els;
   async function startBusyTurn(prompt,text){
     field.textContent=prompt;key({key:'Enter'});field.textContent='';
     addTurn(E('div',{'data-testid':'user-message'},[prompt]),E('button',{'aria-label':'Copy'}));
     const stop=E('button',{'data-testid':'stop-response'});
     const root=E('div',{'data-is-streaming':'true'},[E('div',{class:'standard-markdown'},[text])]);
     const actions=E('div',{role:'group'});
     document.append(stop,E('section',{},[root,actions]));
     return {stop,root,actions,body:root.childNodes[0]};
   }
   const fast=await startBusyTurn('Quick reply','Whole response captured promptly');
   await pause(950);
   fast.stop.remove();
   const available=Date.now();
   fast.actions.append(E('button',{'data-testid':'action-bar-copy'}));
   await wait(async()=> (await getPending()).length===1);
   const item=(await getPending())[0];
   assert(item.created-available>=500&&item.created-available<1700,item.created-available);
   assert.equal(item.seconds,1);assert(item.due-item.created>=1000);
   assert(!transcript().includes('Whole response captured promptly'));
   await wait(()=>transcript().includes('Whole response captured promptly'));
   assert(Date.now()>=item.due&&Date.now()-available<3700);
   assert.equal(fast.root.getAttribute('data-is-streaming'),'true');
   await pause(200);await ui.settings.onclick();await ui.diagnose.onclick();
   assert.match(ui.report.textContent,/Ready · Claude reply Copy at/);
   assert.match(ui.report.textContent,/Last text change to save confirmation/);
   console.log(name,'Claude fresh Copy to queue and receipt',item.created-available,ui.report.textContent.split('Last text change to save confirmation ')[1].split('\n')[0]);
   fast.root.setAttribute('data-is-streaming','false');
   ui=(await popup()).els;

   const guarded=await startBusyTurn('Action safeguards','Provisional answer');
   await pause(950);guarded.stop.remove();
   const action=E('button',{'aria-label':'Copy'});action.disabled=true;
   guarded.actions.append(action,E('button',{'aria-label':'Copy code'}),E('button',{'aria-label':'Copy prompt'}),
     E('button',{'aria-label':'Copy','aria-hidden':'true'}),E('button',{'aria-label':'Copy',hidden:''}));
   guarded.body.append(E('pre',{},[E('button',{'aria-label':'Copy'})]));
   await pause(1000);assert.equal((await getPending()).length,0);
   action.disabled=false;
   await pause(330);action.setAttribute('aria-disabled','true');
   await pause(750);assert.equal((await getPending()).length,0);
   action.setAttribute('aria-disabled','false');
   await pause(330);guarded.body.textContent='Corrected reply';
   const edited=Date.now();
   await wait(async()=> (await getPending()).length===1);
   const fixed=(await getPending())[0];
   assert(fixed.created-edited>=500);
   await ask({op:'undo',id:fixed.id});
   guarded.root.setAttribute('data-is-streaming','false');
   await pause(1200);
   assert(!transcript().includes('Provisional answer')&&!transcript().includes('Corrected reply'));
   assert.equal(transcript().split('Whole response captured promptly').length,2);

   const stale=await startBusyTurn('Old controls','Not complete yet');
   stale.actions.append(E('button',{'data-testid':'action-bar-copy'}));
   await pause(1100);stale.stop.remove();await pause(1100);
   assert.equal((await getPending()).length,0,'Copy present during streaming cannot override busy');
   stale.root.setAttribute('data-is-streaming','false');
   await wait(async()=> (await getPending()).length===1);
   await ask({op:'undo',id:(await getPending())[0].id});
   console.log(name,'Claude stale, disabled, hidden, unrelated and code controls, late edit and Undo passed');
 }
 await ui.off.onclick();
 assert.equal(ui.status.textContent,'OFF',ui.message.textContent);
 assert.equal(badges.filter(b=>b.tabId===tabId).at(-1).text,'');
 console.log(name,domain,'popup, prompt + response, delayed queue, navigation, resume and forget passed');
}
(async()=>{
 await test(true,1);await test(false,2);await test(false,3,true);
 const txt=fs.readFileSync(process.env.HOME+'/Selected folder/mycothread.md','utf8');
 for(const ai of ['Astra','Fable','Neon']){
  assert(txt.includes('Riley@'+ai+':')&&txt.includes(ai+'@Riley:'),txt);
 }
 assert.equal(txt.split('Build the app 🍄').length,4);
 assert.equal(txt.split('print("test")').length,4);
})().catch(e=>{console.error(e);process.exit(1)});
