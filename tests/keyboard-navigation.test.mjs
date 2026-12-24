import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const homepage=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const money=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
const chunk=(html,start,end)=>{
 const a=html.indexOf(start),b=html.indexOf(end,a);
 assert(a>=0&&b>a,'Missing source boundaries');
 return html.slice(a,b);
};
function element(doc,id,tag='DIV',data={}){
 const classes=new Set(),attrs={};
 return {id,tagName:tag,dataset:data,inert:false,isConnected:true,disabled:false,tabIndex:0,attrs,
   classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x),toggle(x,v){v?classes.add(x):classes.delete(x);}},
   setAttribute(k,v){attrs[k]=v;},focus(){doc.activeElement=this;},getClientRects(){return [1];}};
}
function modalHarness(){
 const listeners={};const doc={body:{style:{overflow:'scroll'}}};
 const background=element(doc,'main','MAIN'),menu=element(doc,'menu','HEADER'),preInert=element(doc,'previous','DIV'),script=element(doc,'script','SCRIPT');
 preInert.inert=true;
 const trigger=element(doc,'open-case','BUTTON'),close=element(doc,'close','BUTTON'),source=element(doc,'source','A'),modal=element(doc,'modal'),contents=element(doc,'modalContents');
 modal.querySelector=()=>close;
 modal.querySelectorAll=()=>[close,source];
 modal.contains=e=>e===close||e===source;
 modal.addEventListener=(k,v)=>listeners[k]=v;
 doc.body.children=[background,menu,preInert,modal,script];doc.activeElement=trigger;
 const fields={modal,modalContents:contents,main:background};
 doc.getElementById=k=>fields[k];doc.addEventListener=(k,v)=>listeners[k]=v;
 const context=vm.createContext({document:doc,cases:[{category:'Industry & resources',title:'Example & case',location:'Somewhere',period:'2020',description:'Evidence fixture',sources:[['Source','https://example.org/']]}]});
 vm.runInContext(chunk(homepage,'function esc(','function renderCases(')+chunk(homepage,'/* Accessible modal controls. */','async function submitReport'),context);
 function key(key,shiftKey=false){let prevented=false;listeners.keydown({key,shiftKey,preventDefault(){prevented=true;}});return prevented;}
 return {doc,context,trigger,close,source,background,menu,preInert,modal,contents,key,listeners,script};
}
test('case dialog populates its accessible title before focusing and inerts background',()=>{
 const m=modalHarness();m.context.openCase(0,m.trigger);
 assert(m.modal.classList.contains('open'));assert.match(m.contents.innerHTML,/<h2 id="modalTitle">Example &amp; case<\/h2>/);
 assert.equal(m.doc.activeElement,m.close);assert.equal(m.doc.body.style.overflow,'hidden');
 assert(m.background.inert&&m.menu.inert&&m.preInert.inert);assert(!m.script.inert);
});
test('dialog loops both forward and backward and recovers stray focus',()=>{
 const m=modalHarness();m.context.openCase(0,m.trigger);
 assert.equal(m.key('Tab'),false);
 m.source.focus();assert(m.key('Tab'));assert.equal(m.doc.activeElement,m.close);
 assert(m.key('Tab',true));assert.equal(m.doc.activeElement,m.source);
 m.trigger.focus();assert(m.key('Tab'));assert.equal(m.doc.activeElement,m.close);
});
test('Escape, close button and backdrop restore initiating focus and existing inert/overflow state',()=>{
 for(const dismissal of ['escape','close','backdrop']){
   const m=modalHarness();m.context.openCase(0,m.trigger);
   if(dismissal==='escape'){assert(m.key('Escape'));}
   else if(dismissal==='close')m.context.closeModal();
   else m.listeners.click({target:m.modal});
   assert(!m.modal.classList.contains('open'));assert.equal(m.doc.activeElement,m.trigger);
   assert(!m.background.inert&&!m.menu.inert&&m.preInert.inert);
   assert.equal(m.doc.body.style.overflow,'scroll');assert.equal(m.key('Escape'),false);
 }
});
test('dialog restoration falls back to main if its triggering button has been removed',()=>{
 const m=modalHarness();m.context.openCase(0,m.trigger);m.trigger.isConnected=false;
 m.context.closeModal();assert.equal(m.doc.activeElement,m.background);
});
test('homepage main includes educational content; search control labels name each case',()=>{
 assert.match(homepage,/<main id="main" tabindex="-1">/);
 assert(homepage.indexOf('id="education"')<homepage.indexOf('</main>'));
 assert.match(homepage,/aria-label="Open case and sources: \$\{esc\(c.title\)\}"/);
 assert.match(homepage,/aria-expanded','false'/);
});
function appHarness(available=true){
 const doc={};const views=['home','profile','trace','watch','sources'].map(id=>{
  const el=element(doc,id);el.classList.add('view');el.heading=element(doc,id+'-heading','H2');el.querySelector=()=>el.heading;return el;
 });
 views[0].classList.add('active');
 const nav=['home','trace','watch','sources','home','trace','watch','sources'].map(v=>element(doc,'nav-'+v,'BUTTON',{view:v}));
 const tabs=['Financial disclosures','Environmental records','Political spending'].map(v=>element(doc,v,'BUTTON',{tab:v}));
 const crumb=element(doc,'crumb');doc.querySelectorAll=q=>q==='.view'?views:q==='[data-view]'?nav:tabs;
 const fields=Object.fromEntries([...views,crumb].map(v=>[v.id,v]));
 const scrolls=[],notices=[];
 const ctx=vm.createContext({document:doc,$:k=>fields[k],companies:available?[{name:'Example'}]:[],activeCompany:{slug:'example'},currentTab:'Financial disclosures',notify:m=>notices.push(m),window:{fdCatalogLoaded:available,scrollTo:o=>scrolls.push(o)},renderWatch(){},renderTrace(){},traceData:()=>true,loadVerifiedProfile(){}});
 vm.runInContext(chunk(money,'function navigate(view,','document.querySelectorAll(\'[data-view]\').forEach(el=>el.addEventListener'),ctx);
 return {doc,ctx,views,nav,tabs,crumb,scrolls,notices};
}
test('research view navigation focuses the destination heading and reports selected navigation',()=>{
 const a=appHarness();assert(a.ctx.navigate('profile'));assert.equal(a.doc.activeElement,a.views[1].heading);
 assert.equal(a.crumb.textContent,'Company profile');assert(a.nav.every(x=>x.attrs['aria-pressed']==='false'));
 assert(a.ctx.navigate('trace'));assert.equal(a.doc.activeElement,a.views[2].heading);
 assert(a.nav.filter(x=>x.dataset.view==='trace').every(x=>x.attrs['aria-pressed']==='true'));
 assert(a.nav.filter(x=>x.dataset.view!=='trace').every(x=>x.attrs['aria-pressed']==='false'));
 assert(a.scrolls.length===2);
});
test('initial deep link does not steal focus; blocked and unknown views return failure',()=>{
 const a=appHarness();assert(a.ctx.navigate('trace',{moveFocus:false}));assert.equal(a.doc.activeElement,undefined);
 assert.equal(a.ctx.navigate('unknown'),false);assert.equal(a.crumb.textContent,'Trace My Dollar');
 const b=appHarness(false);assert.equal(b.ctx.navigate('profile'),false);assert(b.views[0].classList.contains('active'));assert.equal(b.notices.length,1);
 assert.match(money,/if\(succeeded&&!restoring&&recognized.has\(view\)\)/);
 assert.match(money,/window.addEventListener\('popstate',\(\)=>restoreInvestigation\(\{moveFocus:true\}\)\)/);
});
test('profile filters expose selected state after changes and reset',()=>{
 const a=appHarness();a.ctx.syncProfileControls();assert.equal(a.tabs[0].attrs['aria-pressed'],'true');
 vm.runInContext("currentTab='Environmental records';syncProfileControls()",a.ctx);
 assert.equal(a.tabs[0].attrs['aria-pressed'],'false');assert.equal(a.tabs[1].attrs['aria-pressed'],'true');
 assert.match(money,/id="profile-tabs" role="group" aria-label="Profile research categories"/);
});
test('research app has a skip destination, names for compact sidebar and company buttons, and labeled pressed filters',()=>{
 assert.match(money,/<body>\s*<a class="skip-link" href="#app-main">Skip to content<\/a>/);
 assert.match(money,/<main class="main" id="app-main" tabindex="-1">/);
 for(const view of ['home','trace','watch','sources']){
  const controls=[...money.matchAll(new RegExp('<button[^>]*data-view="'+view+'"[^>]*>','g'))];
  assert.equal(controls.length,2);controls.forEach(([el])=>{assert.match(el,/aria-label="[^"]+"/);assert.match(el,/aria-pressed="(true|false)"/);});
 }
 assert.match(money,/aria-label="Explore \$\{escapeHtml\(c.name\)\}"/);
 assert.match(money,/id="profile-panel" aria-live="polite"/);
});
test('all inline scripts can parse without syntax errors',()=>{
 for(const html of [homepage,money]){
   for(const [,code] of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) if(code.trim()) new vm.Script(code);
 }
});
