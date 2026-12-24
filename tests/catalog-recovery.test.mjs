import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
const source=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert(a>=0&&b>a);return html.slice(a,b)};
const loader=source('(async function loadFundedDestructionCatalog()', '</script>');
const historyCode=source('/* Shareable, navigable investigations.', '</script>');
function harness({fail=false,active='trace',requested='walmart',current='walmart',rows=[{name:'Walmart',slug:'walmart',approved_records:1,approved_relationships:1}]}={}){
 const initial='https://preview.example.test/follow-the-money/?company='+requested+'&view=trace&ref=reader#main';
 let currentUrl=new URL(initial);let view=active;const pushes=[],renders=[],restored=[];let window;
 const profile={name:current,slug:current};const context=vm.createContext({URL,AbortSignal,companies:[profile],activeCompany:profile,remoteProfile:{company:profile},profileRequest:0,currentTab:'Financial disclosures',fetch:async()=>fail?{ok:false}:{ok:true,json:async()=>({companies:rows})},document:{getElementById:id=>({addEventListener(){},classList:{contains:c=>c==='active'&&view===id}})},navigate(v,opts){view=v;renders.push([v,opts?.moveFocus]);return true},renderCompanies(){},renderWatch(){},renderProfile(){},syncProfileControls(){},resetVerifiedProfile(){context.remoteProfile=null;restored.push(true)},notify(){}});
 window={get location(){return currentUrl},history:{pushState(_state,_title,url){pushes.push(url);currentUrl=new URL(url,currentUrl)}},addEventListener(){},fdCatalogLoaded:false};context.window=window;vm.runInContext(historyCode,context);
 // Deep link hook is wired from the exact production history script above.
 return {context,window,pushes,renders,restored,initial,get url(){return currentUrl.href},get view(){return view},run:()=>vm.runInContext(loader,context)};
}
test('catalog outage closes the research view but retains exact investigation URL and clears evidence',async()=>{
 const h=harness({fail:true});await h.run();assert.equal(h.view,'home');assert.equal(h.url,h.initial);assert.deepEqual(h.pushes,[]);assert.equal(h.context.remoteProfile,null);assert.equal(h.context.companies.length,0);assert.equal(h.window.fdCatalogLoaded,false);assert.equal(h.window.fdCatalogUnavailable,true);assert.deepEqual(h.renders,[['home',false]]);
});
test('reloading the retained investigation restores requested verified company and view',async()=>{
 const h=harness({active:'home',current:'',requested:'walmart'});await h.run();assert.equal(h.view,'trace');assert.equal(h.url,h.initial);assert.deepEqual(h.pushes,[]);assert.equal(h.context.activeCompany.slug,'walmart');assert.equal(h.window.fdCatalogLoaded,true);assert.equal(h.restored.length,1);
});
test('catalog refresh with a different current company does not discard the requested known investigation',async()=>{
 const h=harness({current:'withdrawn',requested:'walmart'});await h.run();assert.equal(h.view,'trace');assert.equal(h.url,h.initial);assert.equal(h.context.activeCompany.slug,'walmart');assert.deepEqual(h.pushes,[]);
});
test('withdrawn requested investigation stays closed without falling back to the wrong profile',async()=>{
 const h=harness({current:'withdrawn',requested:'withdrawn'});await h.run();assert.equal(h.view,'home');assert.equal(h.url,h.initial);assert.deepEqual(h.pushes,[]);assert.equal(h.context.remoteProfile,null);assert.equal(h.restored.length,0);
});
test('deliberate Discover navigation still clears investigation parameters',async()=>{
 const h=harness({fail:true});await h.run();h.context.navigate('home');assert.equal(h.pushes.length,1);const url=new URL(h.url);assert.equal(url.searchParams.has('company'),false);assert.equal(url.searchParams.has('view'),false);assert.equal(url.searchParams.get('ref'),'reader');assert.equal(url.hash,'#main');
});
