import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const money=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
const cut=(a,b)=>{const i=money.indexOf(a),j=money.indexOf(b,i);assert(i>=0&&j>i);return money.slice(i,j)};
const synthetic={name:'Fixture',slug:'fixture',approved_records:1,approved_relationships:0};
const response=(status,data,type='application/json')=>({status,ok:status>=200&&status<300,headers:{get:()=>type},json:async()=>data});
const record={source_url:'https://example.test/source',category:'Company financial context',description:'Synthetic source'};
const valid={approved_only:true,company:{slug:'fixture'},records:[record],relationships:[]};

test('initial directory contains no static company examples or legacy pilot requests',()=>{
 assert.match(money,/const companies=\[\];let activeCompany=\{slug:'',name:'No approved company'\}/);
 assert.doesNotMatch(money,/pilot-mcdonalds\.json|mcdonalds-research-lenses\.json|refreshApprovedResearch/);
});
function catalogHarness(fetch){
 const company={...synthetic};const fields={'company-grid':{},companycount:{},'company-search':{value:''},'watch-items':{}};
 const companies=[company],window={fdCatalogLoaded:true};
 const context=vm.createContext({companies,activeCompany:company,remoteProfile:valid,profileRequest:0,watch:[company.name],window,fetch,AbortSignal,
 document:{getElementById:id=>fields[id]??null,querySelectorAll:()=>[]},$:id=>fields[id],navigate(){},renderProfile(){},escapeHtml:String});
 vm.runInContext(cut('function matchingCompanies(', "$('company-research-filter')?.addEventListener"),context);
 vm.runInContext(cut('function renderWatch()','function renderTrace()'),context);
 return {context,fields,companies,window,run:()=>vm.runInContext(cut('(async function loadFundedDestructionCatalog()', '</script>'),context)};
}
test('loading UI does not show company cards or local watchlist names',()=>{
 const h=catalogHarness(async()=>response(200,{companies:[]}));h.window.fdCatalogLoaded=false;
 vm.runInContext('renderCompanies(); renderWatch()',h.context);
 assert.match(h.fields['company-grid'].innerHTML,/Loading approved company profiles/);
 assert.doesNotMatch(h.fields['company-grid'].innerHTML,/Fixture|Explore ↗/);
 assert.doesNotMatch(h.fields['watch-items'].innerHTML,/Fixture/);
});
for(const [label,fetch] of [
 ['503',async()=>response(503,{error:'unavailable'})],
 ['network rejection',async()=>{throw Error('offline')}],
 ['malformed payload',async()=>response(200,{companies:null})],
 ['invalid JSON',async()=>({...response(200,null),json:async()=>{throw Error('parse')}})]
])test('catalog '+label+' clears prior names, preserves local watchlist and shows an explicit outage',async()=>{
 const h=catalogHarness(fetch);await h.run();
 assert.equal(h.companies.length,0);assert.equal(h.context.remoteProfile,null);
 assert.equal(h.window.fdCatalogLoaded,false);assert.equal(h.window.fdCatalogUnavailable,true);
 assert.equal(h.context.watch.length,1);
 assert.match(h.fields['company-grid'].innerHTML,/Research temporarily unavailable/);
 assert.doesNotMatch(h.fields['company-grid'].innerHTML,/Fixture|Explore ↗/);
 assert.match(h.fields['watch-items'].innerHTML,/watchlist has not been changed/);
});
test('a valid empty catalog is distinct from an unavailable catalog',async()=>{
 const h=catalogHarness(async()=>response(200,{companies:[]}));await h.run();
 assert.equal(h.window.fdCatalogLoaded,true);assert.equal(h.window.fdCatalogUnavailable,false);
 assert.match(h.fields['company-grid'].innerHTML,/No matching companies/);
 assert.doesNotMatch(h.fields['company-grid'].innerHTML,/temporarily unavailable/);
});
function profileHarness(fetch){
 const status=[];const company={...synthetic};
 const ctx=vm.createContext({window:{fdCatalogLoaded:true},companies:[company],activeCompany:company,
 fetch,AbortSignal,URL,escapeHtml:String,$:()=>({set innerHTML(x){status.push(x)}}),
 document:{getElementById:()=>({classList:{contains:()=>false}})},renderProfile(){},renderTrace(){},originalProfileRender(){},displayVerifiedRecords:data=>status.push(data)});
 vm.runInContext(cut('let remoteProfile = null;','function toMoney('),ctx);
 vm.runInContext(cut('async function loadVerifiedProfile(){','function traceCurrency('),ctx);
 return {ctx,status,load:()=>vm.runInContext('loadVerifiedProfile()',ctx),state:()=>vm.runInContext('({profileStatus,remoteProfile,trace:traceData()})',ctx)};
}
test('successful live approved response with source URL is displayed',async()=>{
 const h=profileHarness(async()=>response(200,valid));await h.load();
 assert.equal(h.state().profileStatus,'ready');assert.equal(h.state().trace,valid);
 assert.equal(h.status.at(-1),valid);
});
for(const [label,fetch,expected] of [
 ['503',async()=>response(503,{}),'error'],
 ['withdrawal',async()=>response(404,{}),'withdrawn'],
 ['network rejection',async()=>{throw Error('offline')},'error'],
 ['non-JSON',async()=>response(200,valid,'text/html'),'error'],
 ['unapproved',async()=>response(200,{...valid,approved_only:false}),'error'],
 ['mismatched slug',async()=>response(200,{...valid,company:{slug:'other'}}),'error'],
 ['missing source',async()=>response(200,{...valid,records:[{}]}),'error'],
 ['empty approval',async()=>response(200,{...valid,records:[]}),'error']
])test('profile '+label+' clears prior evidence without exposing a pilot',async()=>{
 const h=profileHarness(fetch);vm.runInContext('remoteProfile={company:{slug:"fixture"}}',h.ctx);
 await h.load();assert.equal(h.state().profileStatus,expected);
 assert.equal(h.state().trace,null);assert.match(h.status.at(-1),/Verified records unavailable/);
});
test('slow response from a previous profile cannot override the latest company',async()=>{
 let resolve;const h=profileHarness(()=>new Promise(r=>resolve=r));const pending=h.load();
 vm.runInContext("resetVerifiedProfile();activeCompany={slug:'other',name:'Other'}",h.ctx);
 resolve(response(200,valid));await pending;assert.equal(h.state().remoteProfile,null);
});
test('trace export is disabled while verified evidence is absent',()=>{
 assert.match(money,/\$\('trace-export'\)\.disabled=!data/);
 assert.match(money,/if\(!data\)\{notify\('No verified research loaded'\);return\}/);
});
